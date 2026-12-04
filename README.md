# sentra

**your money. always guarded.**

Sentra is consumer DeFi protection. You write one rule — *"if Harbor Lend enters emergency mode, move all of my
tUSD to my safe balance"* — and Sentra carries it out on-chain when that event happens, without a server, a bot,
or you being awake.

Define your exit before you need it.

---

## Every Second Counts: measured

15 out of 15 live runs: a guardian's "exploit reported" or "emergency mode" signal on Unichain Sepolia was picked up by
Sentra's reactive contract on Reactive Lasna in the same second, by block clocks. The vault on Base Sepolia moved the
user's funds to their safe balance **1.0–2.0 s after the origin event** (median 1.6 s; Unichain block second → Base
block millisecond, so ±1 s at the origin end). A 16th run, started from the live website, took 1.6 s.
Every hash is in [docs/EVIDENCE.md](docs/EVIDENCE.md), and a verified submission summary (contracts, one full loop,
latency method) is in [docs/SUBMISSION.md](docs/SUBMISSION.md). The scenario, the audit, the comparison and the remaining
gaps are in [docs/TRACK.md](docs/TRACK.md).

**Live app:** https://sentra-web-zeta.vercel.app (testnets only; test tokens have no value)

## Deployed contracts

| Contract | Network | Address |
| --- | --- | --- |
| MockRiskProtocol (origin) | Unichain Sepolia (1301) | [`0x288278947B20913BB14206553144D092A839D715`](https://unichain-sepolia.blockscout.com/address/0x288278947B20913BB14206553144D092A839D715) |
| SentraMonitor (reactive) | Reactive Lasna (5318007) | [`0x0Dad8d02b0adE468b882793ab05DE7C5C07DafEc`](https://lasna.reactscan.net/address/0x0Dad8d02b0adE468b882793ab05DE7C5C07DafEc) |
| SentraVault (destination) | Base Sepolia (84532) | [`0x5c1a3191Df47f1FE633ae2A53b6D0b63a54Bb4D9`](https://base-sepolia.blockscout.com/address/0x5c1a3191Df47f1FE633ae2A53b6D0b63a54Bb4D9) |
| tUSD / tETH (test tokens) | Base Sepolia (84532) | [`0x8d4E…1b8D`](https://base-sepolia.blockscout.com/address/0x8d4E312Afe2c1dd059794478AF68F80eD5901b8D) / [`0x918a…559F`](https://base-sepolia.blockscout.com/address/0x918a831e38982D07a8B8A387bFf1e269d84a559F) |

### One full run, hop by hop

| Step | Network | Transaction | Block time |
| --- | --- | --- | --- |
| Risk signal raised | Unichain Sepolia | [`0xd3a4deb4…3f985b`](https://unichain-sepolia.blockscout.com/tx/0xd3a4deb4dc6b7752fe82fe1ebed5c6d14e7e25f2bac8447926728ea1093f985b) | t |
| Monitor reacts, requests callback | Reactive Lasna | [`0x2c01c255…3775fa`](https://lasna.reactscan.net/tx/0x2c01c2553fac26a84d18e54d6ebfec334bbc882345829f7de551898b133775fa) | t |
| Vault verifies and moves funds | Base Sepolia | [`0xa575e645…ac62f2`](https://base-sepolia.blockscout.com/tx/0xa575e64555457a5bbe24cb2f9889958ec29de25fbd493e512434ce1bd9ac62f2) | t + 1 s |

## How it works

```
Unichain Sepolia (1301)          Reactive Lasna (5318007)              Base Sepolia (84532)
┌────────────────────┐   event   ┌─────────────────────────┐ callback  ┌──────────────────────┐
│ MockRiskProtocol   │ ────────▶ │ SentraMonitor           │ ────────▶ │ SentraVault          │
│ RiskSignal(...)    │           │ - checks origin         │  via the  │ - checks proxy +     │
└────────────────────┘           │ - dedupes events        │  Reactive │   monitor address    │
                                 │ - matches armed rules   │  callback │ - checks event id    │
          RuleActivated/         │ - requests callback     │  proxy    │ - replay protection  │
          RuleDeactivated  ◀──── │   (Omni requestCallback)│           │ - limits, deadline   │
          (mirrored rule list)   └─────────────────────────┘           │ - moves funds        │
                                                                       └──────────────────────┘
```

1. A user deposits test tokens into **SentraVault** (Base Sepolia) and creates a rule.
2. The vault emits `RuleActivated`. **SentraMonitor** (Reactive Lasna) is subscribed to it and mirrors which rules
   are armed for which protocol. The app shows a rule as *pending* until the monitor confirms it, then *active*.
3. A protocol on Unichain Sepolia raises `RiskSignal`. Reactive Network delivers it to the monitor's `react()`.
4. The monitor validates the origin chain, contract, topic and log shape, refuses duplicates, matches armed rules
   and calls `SYSTEM.requestCallbackV_1_0(...)` — batches of up to 8 rules per callback.
5. Reactive Network delivers the callback to the vault through the official Base Sepolia callback proxy. The vault
   requires `msg.sender == callback proxy` **and** that the injected sender is the monitor, recomputes the event id,
   rejects callbacks older than its deadline, re-checks each rule, applies limits and moves funds.
6. Every step is recorded on-chain and the app reconstructs the full lifecycle from contract state and logs.

Reactive Network is essential here: the risk happens on one chain and the funds live on another. Without it, a
server would have to watch the first chain and act on the second.

Built against the **Reactive Omni** interface (`reactive-lib-omni`, system contract
`0x8888888888888888888888888888888888888888`, `requestCallbackV_1_0`, `onlySystem`, `onlyCallbackSender`),
verified against the Reactive documentation sources.

## Repository

```
contracts/   Foundry project: MockRiskProtocol, SentraMonitor, SentraVault, SentraTestToken + tests
web/         Next.js app: landing, how it works, security, and the authenticated app
scripts/     deploy.sh (all three networks), export-abis.mjs, local-relay.mjs (local dev only)
deployments/ testnet.json written by deploy.sh
docs/        ARCHITECTURE.md, DEPLOYMENT.md, TRACK.md, EVIDENCE.md, SUBMISSION.md
```

## Contracts

| Contract | Network | Role |
| --- | --- | --- |
| `MockRiskProtocol` | Unichain Sepolia | Stand-in for real protocols. Lists protocols, emits `RiskSignal(protocolId, kind, sequence, timestamp, note)`. Guardian-only, with an optional rate-limited public demo mode. Holds no funds. |
| `SentraMonitor` | Reactive Lasna | Reactive contract. Subscribes to risk signals and to the vault's rule events, dedupes, matches, requests callbacks. |
| `SentraVault` | Base Sepolia | Callback contract. Holds funds (active / safe balances), stores rules, authenticates callbacks, executes protective actions, records every outcome. |
| `SentraTestToken` | Base Sepolia | tUSD (6 decimals) and tETH (18) test tokens with an hourly faucet. No value. |

Deployed testnet addresses: see [`deployments/`](deployments/) (Unichain Sepolia, Reactive Lasna, Base Sepolia).

### Execution integrity

| Requirement | Where |
| --- | --- |
| Callback authentication | `onlyServiceProvider` (callback proxy) + `onlyCallbackSender(rvmSender)` (monitor) on `SentraVault.onRiskSignal` |
| Reactive entry authentication | `onlySystem` on `SentraMonitor.react` |
| Origin validation | Monitor checks chain id, contract, topic0 and `opCode` before decoding |
| Duplicate event protection | Monitor keeps a dispatch record per event id and ignores repeats |
| Event id validation | Vault recomputes `keccak256(originChainId, originContract, protocolId, kind, sequence)` and rejects mismatches |
| Replay protection | Vault records an execution per `(eventId, ruleId)`; repeats emit `DuplicateIgnored` and do nothing |
| Withdrawal limits | Per-rule share (bps) and max amount, plus an owner-set per-token cap per action |
| Timestamp deadlines | Vault refuses actions arriving later than `maxCallbackDelay` (default 1 h) after the **origin block timestamp**; rule expiry is a timestamp; no block-count timers |
| Rules can't fire retroactively | Rules created after the origin event are skipped |
| Pending tracking | Rule pending/active from the monitor's mirror; incident stages detected → submitted → received → outcome |
| Failure handling & recovery | Failed transfers and late actions leave funds in the active balance; `recover()` moves the covered amount to safe; `shield()` is always available; owner `redispatch()` is safe because the vault dedupes |
| Latency | Every execution stores `block.timestamp − origin timestamp`; the app shows it per incident |
| User control | Withdraw, shield and unshield are always open to the owner; protection can only move funds to the owner's safe balance, wallet, or an address the owner set |

### Tests

The Solidity dependencies (`reactive-lib-omni`, `forge-std`, `openzeppelin-contracts`) are git submodules, so clone
with them:

```bash
git clone --recursive https://github.com/lawrxxx/sentra.git
cd sentra/contracts
forge test
```

32 tests cover the full event → monitor → callback → vault flow (with a mock system contract and callback proxy that
inject the sender like Reactive Network does), authentication of both entry points, forged event ids, look-alike
origins, duplicate signals, replayed callbacks, redispatch, share / rule / vault limits, deadlines, expiry,
retroactive rules, mirror lag, transfer failure and recovery, batching, the worst-case gas against Reactive's
900k reactive transaction cap and the callback gas limit, and the origin protocol's access control.

## Web app

Next.js 16 (App Router), TypeScript, Tailwind CSS 4, wagmi 3, viem 2, lucide icons.

- **No database.** Rules, balances, authorisations and execution state live in contracts; history comes from
  contract state plus event logs read at exact block numbers; only UI state lives in the browser.
- **Reads** go through `/api/rpc/[chainId]`, a read-only JSON-RPC proxy with a method allowlist, so provider keys
  stay server-side and testnet RPC CORS limits don't matter. **Writes** are signed by the user's wallet.
- **Honest states.** A detected event is never shown as a completed withdrawal; success is only shown after a
  successful receipt; if contract addresses aren't configured the whole app shows a *demonstration state* banner.

Screens: landing, how it works, security & transparency, overview dashboard, vault (deposit / withdraw / move to
safe / history), 6-step protection setup, rules list and detail (edit, turn off, history), activity, incident
detail with per-network transaction links and recovery, and test tools (faucet, simulate a risk signal).

```bash
cd web
cp .env.example .env.local   # fill in addresses from web/.env.deployment
npm install
npm run dev
```

## Deploying

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): fund one testnet key on three networks, run `scripts/deploy.sh`,
copy the printed env into Vercel (root directory `web`), and verify the flow end to end.

## Limitations

- Testnet only, not audited. Protocols are mocks; real integrations would replace `MockRiskProtocol` with
  subscriptions to real protocols' own pause / emergency events.
- Sentra reacts to signals a protocol publishes. It cannot prevent exploits or guarantee recovery.
- The vault transaction list is read from event logs, scanned from the vault's deploy block in 50,000-block windows
  and then only for new blocks on each refresh. Rule and incident history read contract state. A very long history
  would use a log-friendly RPC provider or a static indexer output, not a database.
- Contract sources are verified on Blockscout for Base Sepolia and Unichain Sepolia (partial match: the
  metadata hash differs). `SentraMonitor` on Lasna is not yet verified.
- The monitor tracks at most 64 armed rules per protocol (enforced in both contracts).
- On testnet, "main" and "safe" are two balances inside the vault: the protective action proves the trigger path and
  its timing, but no funds sit in an external protocol. Production would need a per-protocol adapter that withdraws
  the user's position.
- The monitor learns about rules from the vault's events. If it runs out of lREACT it stops receiving events, and
  there is no on-chain resync. Keep it funded; each signal reaction costs about 0.022 lREACT on Lasna.

## Licence

MIT. See [LICENSE](LICENSE). The libraries under `contracts/lib` are git submodules under their own licences.
