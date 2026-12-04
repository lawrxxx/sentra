// LOCAL DEVELOPMENT ONLY.
// Plays the part of Reactive Network between three local nodes so the full flow can be exercised offline:
//   - delivers MockRiskProtocol RiskSignal logs (chain 1301) and SentraVault rule logs (chain 84532)
//     to SentraMonitor.react() on the local "Lasna" node, as the system contract;
//   - delivers callback requests recorded by the mock system contract to the vault through a mock proxy.
// The real network does this itself; nothing here is used on testnet.
//
// Usage: node scripts/local-relay.mjs   (reads deployments/testnet.json, or LOCAL_DEPLOYMENT, and contracts/out)
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "web/package.json"));
const { createPublicClient, createWalletClient, http, parseAbiItem } = require("viem");

const ORIGIN = process.env.LOCAL_ORIGIN_RPC ?? "http://127.0.0.1:8541";
const LASNA = process.env.LOCAL_LASNA_RPC ?? "http://127.0.0.1:8542";
const BASE = process.env.LOCAL_BASE_RPC ?? "http://127.0.0.1:8543";
const SYSTEM = "0x8888888888888888888888888888888888888888";
const PROXY = "0x476F44b11F5C942c58f4c8E3d0300E5710743585";
const RELAYER = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"; // anvil account 2
const DELAY_MS = Number(process.env.RELAY_DELAY_MS ?? 1500);

// LOCAL_DEPLOYMENT points at a deployment file for the local chains, so the committed testnet record stays untouched.
const dep = JSON.parse(readFileSync(process.env.LOCAL_DEPLOYMENT ?? join(root, "deployments/testnet.json"), "utf8"));
const abi = (n, f = n) => JSON.parse(readFileSync(join(root, `contracts/out/${f}.sol/${n}.json`), "utf8")).abi;
const monitorAbi = abi("SentraMonitor");
const systemAbi = abi("MockSystemContract", "ReactiveMocks");
const proxyAbi = abi("MockCallbackProxy", "ReactiveMocks");

const chain = (id, url) => ({ id, name: `local-${id}`, nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [url] } } });
const origin = createPublicClient({ chain: chain(1301, ORIGIN), transport: http(ORIGIN) });
const lasna = createPublicClient({ chain: chain(5318007, LASNA), transport: http(LASNA) });
const base = createPublicClient({ chain: chain(84532, BASE), transport: http(BASE) });
const lasnaSystem = createWalletClient({ chain: chain(5318007, LASNA), transport: http(LASNA), account: SYSTEM });
const baseRelayer = createWalletClient({ chain: chain(84532, BASE), transport: http(BASE), account: RELAYER });

await lasna.request({ method: "anvil_impersonateAccount", params: [SYSTEM] });
await lasna.request({ method: "anvil_setBalance", params: [SYSTEM, "0x56BC75E2D63100000"] });

const monitor = dep.reactiveLasna.sentraMonitor;
const watch = [
  { client: origin, chainId: 1301n, address: dep.unichainSepolia.mockRiskProtocol, from: 0n },
  { client: base, chainId: 84532n, address: dep.baseSepolia.sentraVault, from: 0n },
];
let delivered = Number(await lasna.readContract({ address: SYSTEM, abi: systemAbi, functionName: "requestCount" }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

console.log("local relay running");
for (;;) {
  for (const w of watch) {
    const latest = await w.client.getBlockNumber();
    if (latest < w.from) continue;
    const logs = await w.client.getLogs({ address: w.address, fromBlock: w.from, toBlock: latest });
    w.from = latest + 1n;
    for (const l of logs) {
      const topics = [...l.topics, ...Array(4).fill("0x0")].slice(0, 4).map((t) => BigInt(t));
      const record = {
        chainId: w.chainId, contractAddress: l.address, topic0: topics[0], topic1: topics[1], topic2: topics[2], topic3: topics[3],
        data: l.data, blockNumber: l.blockNumber, opCode: BigInt(l.topics.length), blockHash: BigInt(l.blockHash), txHash: BigInt(l.transactionHash), logIndex: BigInt(l.logIndex),
      };
      await sleep(DELAY_MS);
      const hash = await lasnaSystem.writeContract({ address: monitor, abi: monitorAbi, functionName: "react", args: [record], gas: 3_000_000n });
      await lasna.waitForTransactionReceipt({ hash });
      console.log(`react <- ${w.chainId}:${l.topics[0].slice(0, 10)} ${hash}`);
    }
  }
  const count = Number(await lasna.readContract({ address: SYSTEM, abi: systemAbi, functionName: "requestCount" }));
  for (; delivered < count; delivered++) {
    const q = await lasna.readContract({ address: SYSTEM, abi: systemAbi, functionName: "getRequest", args: [BigInt(delivered)] });
    await sleep(DELAY_MS);
    const hash = await baseRelayer.writeContract({ address: PROXY, abi: proxyAbi, functionName: "deliver", args: [q.sender, q.recipient, q.gasLimit, q.payload], gas: BigInt(q.gasLimit) + 500_000n });
    const r = await base.waitForTransactionReceipt({ hash });
    console.log(`callback -> vault ${hash} ${r.status}`);
  }
  await sleep(1000);
}
