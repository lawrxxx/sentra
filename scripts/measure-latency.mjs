#!/usr/bin/env node
// Measures Sentra's end-to-end protection path on the live testnets, one real signal at a time.
//
//   Unichain Sepolia   MockRiskProtocol.raiseSignal          -> RiskSignal event      (origin)
//   Reactive Lasna     SentraMonitor.react (system contract) -> SignalObserved +
//                      SYSTEM.requestCallbackV_1_0           -> CallbackRequest      (detection + callback request)
//   Base Sepolia       callback proxy -> SentraVault.onRiskSignal -> ProtectionExecuted (vault action)
//
// Every number it reports comes from block timestamps of real transactions it found on chain, plus the
// wall-clock time at which this script first saw each step (which includes RPC polling delay).
// Nothing is estimated. A run that times out is recorded as failed, with the last step it reached.
//
// Usage:
//   PRIVATE_KEY=0x... node scripts/measure-latency.mjs [--runs 5] [--kind 2] [--protocol harbor-lend]
//   node scripts/measure-latency.mjs --trace <unichain tx hash>      (no key needed: trace an existing signal)
//
// Options: --runs N, --kind 0|1|2, --protocol <slug>, --timeout <seconds per run>, --gap <seconds between runs>,
//          --out <file.json> (default deployments/latency/<timestamp>.json; also rewrites docs/EVIDENCE.md)
//
// The key needs Unichain Sepolia ETH (signals) and Base Sepolia ETH (setup). It must be a guardian on the
// protocol (the deployer is) or public demo mode must be on, in which case runs are spaced by its cooldown.

import { createRequire } from "node:module";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(ROOT, "web", "package.json"));
const { createPublicClient, createWalletClient, http, parseAbi, parseAbiItem, keccak256, toHex, decodeEventLog, maxUint256 } =
  require("viem");
const { privateKeyToAccount } = require("viem/accounts");

// ------------------------------------------------------------------ config

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const RUNS = Number(opt("runs", "5"));
const KIND = Number(opt("kind", "2"));
const PROTOCOL_SLUG = opt("protocol", "harbor-lend");
const TIMEOUT_S = Number(opt("timeout", "180"));
const GAP_S = Number(opt("gap", "5"));
const TRACE = opt("trace");

// DEPLOYMENT lets the script run against a local stack without touching the committed testnet record.
const dep = JSON.parse(readFileSync(process.env.DEPLOYMENT || join(ROOT, "deployments", "testnet.json"), "utf8"));
const RPC = {
  origin: process.env.UNICHAIN_SEPOLIA_RPC || "https://sepolia.unichain.org",
  reactive: process.env.REACTIVE_LASNA_RPC || "https://lasna-rpc.rnk.dev/",
  dest: process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org",
};
const A = {
  protocol: dep.unichainSepolia.mockRiskProtocol,
  monitor: dep.reactiveLasna.sentraMonitor,
  vault: dep.baseSepolia.sentraVault,
  token: dep.baseSepolia.tUSD,
  proxy: dep.baseSepolia.callbackProxy,
  system: "0x8888888888888888888888888888888888888888",
};
const EXPLORER = {
  origin: (h) => `https://sepolia.uniscan.xyz/tx/${h}`,
  reactive: (h) => `https://lasna.reactscan.net/tx/${h}`,
  dest: (h) => `https://sepolia.basescan.org/tx/${h}`,
};
const KIND_NAMES = ["emergency mode", "withdrawals paused", "exploit reported"];
const PROTOCOL_ID = keccak256(toHex(PROTOCOL_SLUG));

const chain = (id, name, rpc) => ({ id, name, nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [rpc] } } });
const chains = {
  origin: chain(1301, "Unichain Sepolia", RPC.origin),
  reactive: chain(5318007, "Reactive Lasna", RPC.reactive),
  dest: chain(84532, "Base Sepolia", RPC.dest),
};
const pc = Object.fromEntries(Object.entries(chains).map(([k, c]) => [k, createPublicClient({ chain: c, transport: http(c.rpcUrls.default.http[0]) })]));

// ------------------------------------------------------------------ abis

const protocolAbi = parseAbi([
  "function raiseSignal(bytes32 protocolId, uint8 kind, string note) returns (uint256)",
  "function guardians(address) view returns (bool)",
  "function owner() view returns (address)",
  "function listProtocol(bytes32 protocolId, string name)",
  "function getProtocol(bytes32) view returns ((string name, uint8 status, uint64 lastSignalAt, uint256 lastSequence, uint8 lastKind))",
  "function canRaise(address account, bytes32 protocolId) view returns (bool allowed, uint256 availableAt)",
  "event RiskSignal(bytes32 indexed protocolId, uint8 indexed kind, uint256 indexed sequence, uint256 timestamp, string note)",
]);
const monitorAbi = parseAbi([
  "function getDispatch(bytes32) view returns ((bytes32 protocolId, uint8 kind, uint64 sequence, uint64 originTimestamp, uint64 originBlock, uint64 handledAt, uint64 handledBlock, uint32 matchedRules, uint32 callbacks))",
  "function trackedRule(uint256) view returns (bool tracked, bytes32 protocolId, uint8 mask, uint64 at, uint64 atBlock)",
  "event SignalObserved(bytes32 indexed eventId, bytes32 indexed protocolId, uint256 indexed sequence, uint8 kind, uint256 matchedRules)",
  "event ProtectionRequested(bytes32 indexed eventId, uint256 indexed batch, uint256[] ruleIds, uint64 gasLimit)",
]);
const systemAbi = parseAbi([
  "function getCallbacks(uint256) view returns ((uint256 blockNumber, address sender, uint256 index, uint256 chainId, uint256 txHash, bytes err)[])",
  "function debt(address) view returns (uint256)",
  "function reserves(address) view returns (uint256)",
]);
const callbackRequestEvent = parseAbiItem(
  "event CallbackRequest(uint256 indexed chainId, address indexed sender, address indexed recipient, uint8 version, bytes configuration)",
);
const vaultAbi = parseAbi([
  "function computeEventId(bytes32 protocolId, uint8 kind, uint256 sequence) view returns (bytes32)",
  "function rulesOf(address) view returns (uint256[])",
  "function getRule(uint256) view returns ((address owner, address token, bytes32 protocolId, uint8 triggerMask, uint16 shareBps, uint8 destKind, uint8 status, address destination, uint128 maxAmount, uint64 createdAt, uint64 expiresAt, uint64 createdBlock, uint64 updatedAt, uint32 executionCount))",
  "function getExecution(bytes32, uint256) view returns ((uint8 status, uint8 reason, uint128 amount, uint64 executedAt, uint64 blockNumber, uint64 latency))",
  "function getEvent(bytes32) view returns ((bytes32 protocolId, uint8 kind, uint64 sequence, uint64 originTimestamp, uint64 firstReceivedAt, uint64 firstReceivedBlock, uint32 callbacks))",
  "function balanceOf(address, address) view returns (uint256 active, uint256 safe)",
  "function createRule(address token, bytes32 protocolId, uint8 triggerMask, uint16 shareBps, uint128 maxAmount, uint8 destKind, address destination, uint64 expiresAt) returns (uint256)",
  "function deposit(address token, uint256 amount)",
  "function unshield(address token, uint256 amount)",
  "event RuleActivated(uint256 indexed ruleId, bytes32 indexed protocolId, address indexed owner, uint8 triggerMask)",
  "event ProtectionCallbackReceived(bytes32 indexed eventId, bytes32 indexed protocolId, uint256 indexed sequence, uint256 rules, uint256 latency)",
  "event ProtectionExecuted(bytes32 indexed eventId, uint256 indexed ruleId, address indexed owner, address token, uint256 amount, uint8 destKind, address destination, uint256 latency)",
  "event ProtectionFailed(bytes32 indexed eventId, uint256 indexed ruleId, address indexed owner, uint8 reason)",
  "event ProtectionSkipped(bytes32 indexed eventId, uint256 indexed ruleId, address indexed owner, uint8 reason)",
]);
const tokenAbi = parseAbi([
  "function claim()",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address, address) view returns (uint256)",
  "function approve(address, uint256) returns (bool)",
  "function nextClaimAt(address) view returns (uint256)",
]);

// ------------------------------------------------------------------ helpers

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => Date.now();
const iso = (ms) => new Date(ms).toISOString();
const log = (...m) => console.log(`[${new Date().toISOString().slice(11, 23)}]`, ...m);

async function retry(f, tries = 5) {
  let err;
  for (let i = 0; i < tries; i++) {
    try {
      return await f();
    } catch (e) {
      err = e;
      await sleep(1000 * (i + 1));
    }
  }
  throw err;
}

/** Polls f() every `every` ms until it returns a truthy value or the deadline passes. */
async function until(f, deadline, every = 250) {
  while (now() < deadline) {
    try {
      const v = await f();
      if (v) return v;
    } catch {
      /* transient RPC error: keep polling */
    }
    await sleep(every);
  }
  return undefined;
}

const blockTime = async (client, n) => Number((await retry(() => client.getBlock({ blockNumber: BigInt(n) }))).timestamp);

// ------------------------------------------------------------------ setup (needs a key)

let account, wallet;
if (!TRACE) {
  const pk = process.env.PRIVATE_KEY;
  if (!pk) {
    console.error("Set PRIVATE_KEY (throwaway testnet key), or use --trace <unichain tx hash>.");
    process.exit(1);
  }
  account = privateKeyToAccount(pk.startsWith("0x") ? pk : `0x${pk}`);
  wallet = Object.fromEntries(Object.entries(chains).map(([k, c]) => [k, createWalletClient({ account, chain: c, transport: http(c.rpcUrls.default.http[0]) })]));
}

async function send(where, request) {
  const hash = await wallet[where].writeContract(request);
  const receipt = await retry(() => pc[where].waitForTransactionReceipt({ hash, timeout: 120_000 }));
  if (receipt.status !== "success") throw new Error(`${request.functionName} reverted: ${hash}`);
  return receipt;
}

const PROTOCOL_NAMES = { "harbor-lend": "Harbor Lend", "meridian-swap": "Meridian Swap", "northwind-staking": "Northwind Staking" };

/** The deploy script lists three demo protocols. If one is missing (a dropped transaction) and this key owns the
 *  protocol contract, list it now; otherwise stop with a clear message. */
async function ensureListed() {
  const p = await pc.origin.readContract({ address: A.protocol, abi: protocolAbi, functionName: "getProtocol", args: [PROTOCOL_ID] });
  if (p.status !== 0) return;
  const owner = await pc.origin.readContract({ address: A.protocol, abi: protocolAbi, functionName: "owner" });
  if (owner.toLowerCase() !== account.address.toLowerCase() || !PROTOCOL_NAMES[PROTOCOL_SLUG]) {
    throw new Error(`Protocol "${PROTOCOL_SLUG}" is not listed on ${A.protocol}, and this key cannot list it.`);
  }
  log(`Protocol "${PROTOCOL_SLUG}" is not listed on the origin contract; listing it`);
  await send("origin", { address: A.protocol, abi: protocolAbi, functionName: "listProtocol", args: [PROTOCOL_ID, PROTOCOL_NAMES[PROTOCOL_SLUG]] });
}

/** Finds (or creates) an active rule of this account that watches PROTOCOL_ID for KIND and moves 100% to the safe balance. */
async function ensureRule() {
  const ids = await pc.dest.readContract({ address: A.vault, abi: vaultAbi, functionName: "rulesOf", args: [account.address] });
  for (const id of ids) {
    const r = await pc.dest.readContract({ address: A.vault, abi: vaultAbi, functionName: "getRule", args: [id] });
    if (r.status === 1 && r.protocolId === PROTOCOL_ID && (r.triggerMask & (1 << KIND)) && r.destKind === 0 && r.token.toLowerCase() === A.token.toLowerCase()) {
      log(`Using rule ${id} (${r.shareBps / 100}% of tUSD to safe balance)`);
      return id;
    }
  }
  log("Creating a rule: if the protocol raises any signal, move 100% of tUSD to the safe balance");
  const rc = await send("dest", { address: A.vault, abi: vaultAbi, functionName: "createRule", args: [A.token, PROTOCOL_ID, 7, 10_000, 0n, 0, "0x0000000000000000000000000000000000000000", 0n] });
  const ev = rc.logs.map((l) => { try { return decodeEventLog({ abi: vaultAbi, ...l }); } catch { return null; } }).find((e) => e?.eventName === "RuleActivated");
  return ev.args.ruleId;
}

async function waitTracked(ruleId) {
  const t = await until(async () => (await pc.reactive.readContract({ address: A.monitor, abi: monitorAbi, functionName: "trackedRule", args: [ruleId] }))[0], now() + 120_000, 1000);
  if (!t) throw new Error(`The monitor has not started watching rule ${ruleId} after 120s. Check its lREACT balance and debt.`);
  log(`Monitor on Lasna is watching rule ${ruleId}`);
}

/** Makes sure there is something to protect: moves safe funds back to main, or claims and deposits test tokens. */
async function ensureExposure() {
  const [active, safe] = await pc.dest.readContract({ address: A.vault, abi: vaultAbi, functionName: "balanceOf", args: [account.address, A.token] });
  if (active > 0n) return active;
  if (safe > 0n) {
    await send("dest", { address: A.vault, abi: vaultAbi, functionName: "unshield", args: [A.token, safe] });
    return safe;
  }
  let bal = await pc.dest.readContract({ address: A.token, abi: tokenAbi, functionName: "balanceOf", args: [account.address] });
  if (bal === 0n) {
    await send("dest", { address: A.token, abi: tokenAbi, functionName: "claim" });
    bal = await pc.dest.readContract({ address: A.token, abi: tokenAbi, functionName: "balanceOf", args: [account.address] });
  }
  const allowance = await pc.dest.readContract({ address: A.token, abi: tokenAbi, functionName: "allowance", args: [account.address, A.vault] });
  if (allowance < bal) await send("dest", { address: A.token, abi: tokenAbi, functionName: "approve", args: [A.vault, maxUint256] });
  await send("dest", { address: A.vault, abi: vaultAbi, functionName: "deposit", args: [A.token, bal] });
  return bal;
}

// ------------------------------------------------------------------ tracing one signal

/**
 * Follows one origin signal across the three chains. `seen` holds wall-clock times (ms) at which this script
 * first observed each step. Returns a record with every hash, block, timestamp and the derived latencies.
 */
async function trace({ originHash, ruleId, sentAt }) {
  const rec = { ok: false, stage: "origin", ruleId: ruleId?.toString(), seen: {}, tx: {}, block: {}, time: {}, explorer: {} };
  const deadline = now() + TIMEOUT_S * 1000;

  // 1. origin event
  const oRc = await retry(() => pc.origin.waitForTransactionReceipt({ hash: originHash, timeout: 120_000 }));
  rec.seen.originReceipt = now();
  const sig = oRc.logs.map((l) => { try { return decodeEventLog({ abi: protocolAbi, ...l }); } catch { return null; } }).find((e) => e?.eventName === "RiskSignal");
  if (!sig) throw new Error(`No RiskSignal in ${originHash}`);
  rec.signal = { protocolId: sig.args.protocolId, kind: Number(sig.args.kind), kindName: KIND_NAMES[Number(sig.args.kind)], sequence: sig.args.sequence.toString(), note: sig.args.note };
  rec.tx.origin = originHash;
  rec.block.origin = Number(oRc.blockNumber);
  rec.time.origin = Number(sig.args.timestamp);
  rec.explorer.origin = EXPLORER.origin(originHash);
  const eventId = await pc.dest.readContract({ address: A.vault, abi: vaultAbi, functionName: "computeEventId", args: [sig.args.protocolId, sig.args.kind, sig.args.sequence] });
  rec.eventId = eventId;

  // 2-4. reactive transaction on Lasna: detection (react) and callback request happen in the same transaction
  const d = await until(async () => {
    const x = await pc.reactive.readContract({ address: A.monitor, abi: monitorAbi, functionName: "getDispatch", args: [eventId] });
    return x.handledAt > 0n ? x : undefined;
  }, deadline);
  if (!d) return rec;
  rec.seen.reactive = now();
  rec.stage = "reactive";
  rec.block.reactive = Number(d.handledBlock);
  rec.time.reactive = Number(d.handledAt);
  rec.matchedRules = d.matchedRules;
  rec.callbackRequests = d.callbacks;
  const obs = await retry(() => pc.reactive.getLogs({ address: A.monitor, event: monitorAbi.find((x) => x.name === "SignalObserved"), args: { eventId }, fromBlock: d.handledBlock, toBlock: d.handledBlock }));
  if (obs[0]) {
    const rHash = obs[0].transactionHash;
    rec.tx.reactive = rHash;
    rec.explorer.reactive = EXPLORER.reactive(rHash);
    const rRc = await retry(() => pc.reactive.getTransactionReceipt({ hash: rHash }));
    rec.reactiveGasUsed = Number(rRc.gasUsed);
    rec.reactiveFrom = rRc.from;
    rec.callbackRequestLogs = rRc.logs.filter((l) => l.address.toLowerCase() === A.system && l.topics[0] === keccak256(toHex("CallbackRequest(uint256,address,address,uint8,bytes)"))).length;
  }

  // 5-6. callback execution and vault action on Base Sepolia
  if (ruleId === undefined) {
    const ev = await until(async () => {
      const x = await pc.dest.readContract({ address: A.vault, abi: vaultAbi, functionName: "getEvent", args: [eventId] });
      return x.firstReceivedAt > 0n ? x : undefined;
    }, deadline);
    if (!ev) return rec;
    rec.seen.dest = now();
    rec.stage = "dest";
    rec.block.dest = Number(ev.firstReceivedBlock);
    rec.time.dest = Number(ev.firstReceivedAt);
  } else {
    const ex = await until(async () => {
      const x = await pc.dest.readContract({ address: A.vault, abi: vaultAbi, functionName: "getExecution", args: [eventId, ruleId] });
      return x.status !== 0 ? x : undefined;
    }, deadline);
    if (!ex) return rec;
    rec.seen.dest = now();
    rec.stage = "dest";
    rec.execution = { status: ["none", "completed", "failed", "skipped", "recovered"][ex.status], reason: ex.reason, amount: ex.amount.toString(), onChainLatency: Number(ex.latency) };
    rec.block.dest = Number(ex.blockNumber);
    rec.time.dest = Number(ex.executedAt);
  }
  const rcv = await retry(() => pc.dest.getLogs({ address: A.vault, event: vaultAbi.find((x) => x.name === "ProtectionCallbackReceived"), args: { eventId }, fromBlock: BigInt(rec.block.dest), toBlock: BigInt(rec.block.dest) }));
  if (rcv[0]) {
    rec.tx.dest = rcv[0].transactionHash;
    rec.explorer.dest = EXPLORER.dest(rcv[0].transactionHash);
    const dRc = await retry(() => pc.dest.getTransactionReceipt({ hash: rcv[0].transactionHash }));
    rec.destGasUsed = Number(dRc.gasUsed);
    rec.destTo = dRc.to;
    rec.destFrom = dRc.from;
  }
  // The system contract on Lasna records the destination transaction of each callback once validators deliver
  // it: an independent link from the reactive transaction to the vault transaction.
  if (rec.tx.reactive) {
    const cbs = await until(async () => {
      const list = await pc.reactive.readContract({ address: A.system, abi: systemAbi, functionName: "getCallbacks", args: [BigInt(rec.tx.reactive)] });
      return list.length ? list : undefined;
    }, now() + 10_000, 1000);
    if (cbs) rec.systemCallbackRecords = cbs.map((c) => ({ index: Number(c.index), chainId: Number(c.chainId), destTx: toHex(c.txHash, { size: 32 }), err: c.err }));
  }
  if (rec.systemCallbackRecords?.length && rec.tx.dest) {
    rec.systemRecordMatchesDestTx = rec.systemCallbackRecords.some((c) => c.destTx.toLowerCase() === rec.tx.dest.toLowerCase());
  }
  rec.ok = rec.execution ? rec.execution.status === "completed" : true;

  // latencies from block timestamps (seconds); script-observed from wall clock (ms)
  rec.latency = {
    eventToDetection: rec.time.reactive - rec.time.origin,
    detectionToCallbackRequest: 0, // same Lasna transaction: react() records the signal and requests the callback
    callbackToVaultAction: rec.time.dest - rec.time.reactive,
    total: rec.time.dest - rec.time.origin,
  };
  if (sentAt) {
    rec.observed = {
      sentAt: iso(sentAt),
      originConfirmedMs: rec.seen.originReceipt - sentAt,
      reactiveSeenMs: rec.seen.reactive - sentAt,
      vaultSeenMs: rec.seen.dest - sentAt,
    };
  }
  return rec;
}

// ------------------------------------------------------------------ report

function stats(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))];
  return { n: s.length, min: s[0], median: q(0.5), max: s[s.length - 1], mean: Number((s.reduce((a, b) => a + b, 0) / s.length).toFixed(2)) };
}

function summarize(results) {
  const ok = results.filter((r) => r.ok && r.latency);
  return {
    attempted: results.length,
    completed: ok.length,
    failed: results.length - ok.length,
    blockTimestampSeconds: {
      eventToDetection: stats(ok.map((r) => r.latency.eventToDetection)),
      callbackToVaultAction: stats(ok.map((r) => r.latency.callbackToVaultAction)),
      total: stats(ok.map((r) => r.latency.total)),
    },
    observedByScriptMs: {
      vaultSeen: stats(ok.filter((r) => r.observed).map((r) => r.observed.vaultSeenMs)),
    },
  };
}

function history() {
  const dir = join(ROOT, "deployments", "latency");
  let files = [];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  } catch {
    return [];
  }
  return files.map((f) => {
    const r = JSON.parse(readFileSync(join(dir, f), "utf8"));
    return { file: `deployments/latency/${f}`, attempted: r.summary.attempted, completed: r.summary.completed, total: r.summary.blockTimestampSeconds.total };
  });
}

function markdown(report) {
  const s = report.summary;
  const fmt = (x) => (x ? `${x.min} / ${x.median} / ${x.max}` : "n/a");
  const short = (h) => (h ? `${h.slice(0, 10)}…` : "—");
  const lines = [
    "# Sentra: live end-to-end evidence",
    "",
    "Generated by `scripts/measure-latency.mjs` from real transactions on Unichain Sepolia, Reactive Lasna and Base Sepolia.",
    "Do not edit by hand: re-run the script (or the *Measure latency* workflow) to refresh it.",
    "",
    `- Run started: ${report.startedAt}`,
    `- Scenario: guardian raises **${KIND_NAMES[report.config.kind]}** for \`${report.config.protocol}\`; the rule moves 100% of the user's main tUSD balance to their safe balance`,
    `- Contracts: protocol \`${A.protocol}\` (1301), monitor \`${A.monitor}\` (5318007), vault \`${A.vault}\` (84532)`,
    `- Attempts: ${s.attempted}, completed: ${s.completed}, failed: ${s.failed}`,
    "",
    "## Latency (block timestamps, seconds: min / median / max)",
    "",
    "| Hop | Measured |",
    "| --- | --- |",
    `| Origin event → reactive detection (Unichain block → Lasna block) | ${fmt(s.blockTimestampSeconds.eventToDetection)} |`,
    "| Detection → callback request | same Lasna transaction (0) |",
    `| Callback request → vault action (Lasna block → Base block) | ${fmt(s.blockTimestampSeconds.callbackToVaultAction)} |`,
    `| **Total: origin event → funds in safe balance** | **${fmt(s.blockTimestampSeconds.total)}** |`,
    "",
    "Unichain and Lasna block timestamps have one-second resolution (Base Sepolia makes 0.2 s blocks) and the three chains keep their own clocks, so",
    "each hop is accurate to roughly ±1–2 s and a hop can read as 0, or even −1 when Lasna's clock is slightly behind Unichain's.",
    "The vault also records its own on-chain latency",
    "(`Execution.latency` = Base block time − origin timestamp), shown per run below.",
    "",
    s.observedByScriptMs.vaultSeen
      ? `Wall clock, as seen by the script polling public RPCs every 250 ms (includes RPC lag): signal sent → vault action visible, min / median / max ${fmt(s.observedByScriptMs.vaultSeen)} ms.`
      : "",
    "",
    "## Runs",
    "",
    "| # | Result | Sequence | Origin tx | Reactive tx | Vault tx | Event→detect | Detect→vault | Total | Vault-recorded | Lasna gas |",
    "| - | - | - | - | - | - | - | - | - | - | - |",
    ...report.runs.map((r, i) =>
      [
        "",
        i + 1,
        r.ok ? "completed" : `failed at ${r.stage}${r.error ? `: ${r.error}` : ""}`,
        r.signal?.sequence ?? "—",
        r.tx?.origin ? `[${short(r.tx.origin)}](${r.explorer.origin})` : "—",
        r.tx?.reactive ? `[${short(r.tx.reactive)}](${r.explorer.reactive})` : "—",
        r.tx?.dest ? `[${short(r.tx.dest)}](${r.explorer.dest})` : "—",
        r.latency ? `${r.latency.eventToDetection}s` : "—",
        r.latency ? `${r.latency.callbackToVaultAction}s` : "—",
        r.latency ? `**${r.latency.total}s**` : "—",
        r.execution ? `${r.execution.onChainLatency}s` : "—",
        r.reactiveGasUsed ?? "—",
        "",
      ].join(" | ").trim(),
    ),
    "",
    "Every vault transaction was sent by the Reactive signer to the official callback proxy, which called the vault; the",
    "vault accepted it only because the proxy was the caller and the injected sender was Sentra's monitor. The reactive",
    "and vault transactions are linked by the event ID they both log. The system contract's `getCallbacks(txHash)` record",
    "is also queried; it is listed in the JSON when Lasna returns one.",
    "",
    "Full hashes, blocks, timestamps, gas and senders are in",
    `\`${report.file}\`.`,
    "",
    "## Every recorded measurement",
    "",
    "Each run of the script is kept, including ones where every attempt failed.",
    "",
    "| File | Attempts | Completed | Total latency (min / median / max s) |",
    "| - | - | - | - |",
    ...history().map((h) => `| \`${h.file}\` | ${h.attempted} | ${h.completed} | ${h.total ? `${h.total.min} / ${h.total.median} / ${h.total.max}` : "n/a"} |`),
    "",
  ];
  return lines.join("\n");
}

// ------------------------------------------------------------------ main

async function main() {
  const startedAt = new Date().toISOString();
  const runs = [];

  if (TRACE) {
    runs.push(await trace({ originHash: TRACE }));
  } else {
    log(`Account ${account.address}`);
    const [monDebt, vaultDebt] = await Promise.all([
      pc.reactive.readContract({ address: A.system, abi: systemAbi, functionName: "debt", args: [A.monitor] }),
      pc.dest.readContract({ address: A.proxy, abi: systemAbi, functionName: "debt", args: [A.vault] }),
    ]);
    log(`Monitor: ${(Number(await pc.reactive.getBalance({ address: A.monitor })) / 1e18).toFixed(4)} lREACT, debt ${monDebt}. Vault: ${(Number(await pc.dest.getBalance({ address: A.vault })) / 1e18).toFixed(5)} ETH, debt ${vaultDebt}`);
    if (monDebt > 0n || vaultDebt > 0n) log("WARNING: a contract in debt is not served by Reactive Network; runs will fail until it is topped up.");

    await ensureListed();
    const ruleId = await ensureRule();
    await waitTracked(ruleId);
    const guardian = await pc.origin.readContract({ address: A.protocol, abi: protocolAbi, functionName: "guardians", args: [account.address] });

    for (let i = 0; i < RUNS; i++) {
      let rec;
      try {
        const exposed = await ensureExposure();
        if (!guardian) {
          const [allowed, at] = await pc.origin.readContract({ address: A.protocol, abi: protocolAbi, functionName: "canRaise", args: [account.address, PROTOCOL_ID] });
          if (!allowed) {
            const wait = Math.max(0, Number(at) - Math.floor(now() / 1000)) + 2;
            log(`Public demo cooldown: waiting ${wait}s`);
            await sleep(wait * 1000);
          }
        }
        log(`Run ${i + 1}/${RUNS}: ${exposed} tUSD units exposed. Raising "${KIND_NAMES[KIND]}"`);
        const sentAt = now();
        const originHash = await wallet.origin.writeContract({ address: A.protocol, abi: protocolAbi, functionName: "raiseSignal", args: [PROTOCOL_ID, KIND, `Sentra latency run ${i + 1}`] });
        rec = await trace({ originHash, ruleId, sentAt });
      } catch (e) {
        rec = { ok: false, stage: "setup", error: String(e.shortMessage || e.message || e).replace(/\s+/g, " ").slice(0, 200) };
      }
      runs.push(rec);
      log(rec.ok ? `  completed: total ${rec.latency.total}s (detect ${rec.latency.eventToDetection}s, deliver ${rec.latency.callbackToVaultAction}s) seen after ${rec.observed?.vaultSeenMs} ms` : `  FAILED at ${rec.stage} ${rec.error ?? ""}`);
      if (i < RUNS - 1) await sleep(GAP_S * 1000);
    }
  }

  const out = opt("out", join("deployments", "latency", `${startedAt.replace(/[:.]/g, "-")}.json`));
  const file = relative(ROOT, isAbsolute(out) ? out : join(ROOT, out));
  const report = {
    startedAt,
    finishedAt: new Date().toISOString(),
    config: { runs: RUNS, kind: KIND, protocol: PROTOCOL_SLUG, timeoutSeconds: TIMEOUT_S, trace: TRACE ?? null, rpc: RPC },
    contracts: A,
    file: relative(ROOT, join(ROOT, file)),
    summary: null,
    runs,
  };
  report.summary = summarize(runs);
  mkdirSync(dirname(join(ROOT, file)), { recursive: true });
  writeFileSync(join(ROOT, file), JSON.stringify(report, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2) + "\n");
  if (!TRACE) writeFileSync(join(ROOT, "docs", "EVIDENCE.md"), markdown(report));
  console.log(JSON.stringify(report.summary, null, 2));
  console.log(`Wrote ${report.file}${TRACE ? "" : " and docs/EVIDENCE.md"}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
