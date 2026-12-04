# Deployment

Sentra deploys to three public testnets and one Vercel project. Everything here can be done from a laptop with
Foundry and Node 20+.

| Network | Chain id | RPC | Explorer | Gas token |
| --- | --- | --- | --- | --- |
| Unichain Sepolia | 1301 | https://sepolia.unichain.org | https://sepolia.uniscan.xyz | ETH |
| Reactive Lasna | 5318007 | https://lasna-rpc.rnk.dev/ | https://lasna.reactscan.net | lREACT |
| Base Sepolia | 84532 | https://sepolia.base.org | https://sepolia.basescan.org | ETH |

Reactive values (from https://dev.reactive.network, Omni tables):

- System contract (Lasna and mainnet): `0x8888888888888888888888888888888888888888`
- Base Sepolia callback proxy (Omni): `0x476F44b11F5C942c58f4c8E3d0300E5710743585`
- Unichain Sepolia and Base Sepolia are both supported origins; Base Sepolia is a supported destination.

Re-check these on the Reactive docs before deploying; they are configured in `contracts/.env`.

## 1. Fund a deployer key

Use a fresh testnet-only key. It needs:

- **Unichain Sepolia ETH**: deployment plus a few protocol setup transactions.
- **Base Sepolia ETH**: deployment plus `VAULT_FUNDING` (default 0.02 ETH), which pays the callback proxy for
  protection actions. Callbacks are billed to the vault in Base Sepolia ETH.
- **Lasna lREACT**: `MONITOR_FUNDING` (default 2 lREACT) for reactive transactions, plus gas. Get it by sending
  Sepolia or Base Sepolia ETH to the Reactive faucet (1 ETH → 100 lREACT, max 5 ETH per transaction):

  ```bash
  cast send 0x2afaFD298b23b62760711756088F75B7409f5967 "request(address)" $YOUR_ADDRESS \
    --value 0.05ether --rpc-url https://sepolia.base.org --private-key $PRIVATE_KEY
  ```

## 2. Deploy contracts

```bash
git submodule update --init --recursive
cp contracts/.env.example contracts/.env   # set PRIVATE_KEY, optionally private RPC URLs
./scripts/deploy.sh
```

The script checks each RPC's chain id, then:

1. deploys `MockRiskProtocol` on Unichain Sepolia, lists Harbor Lend, Meridian Swap and Northwind Staking, and
   turns on public demo signals with a cooldown (`PUBLIC_DEMO_COOLDOWN`, default 120 s);
2. deploys `SentraMonitor` on Lasna with funding (it subscribes to `RiskSignal` in its constructor);
3. deploys tUSD, tETH and `SentraVault` (callback proxy + monitor address) on Base Sepolia and enables both tokens;
4. calls `setVault` on the monitor, which subscribes it to the vault's `RuleActivated` / `RuleDeactivated`.

It writes `deployments/testnet.json` (commit it) and `web/.env.deployment`.

### Without a local setup: GitHub Actions

1. In the repository, open Settings → Secrets and variables → Actions and add a secret named `PRIVATE_KEY`
   (the throwaway deployer key, funded on all three networks).
2. Open Actions → Deploy contracts → Run workflow.
3. When it finishes, it commits `deployments/testnet.json` and `web/src/config/deployment.json` to the branch.
   The web app reads its contract addresses from that file, so Vercel picks them up on its next automatic
   deploy; no Vercel environment variables are needed. (`NEXT_PUBLIC_*` variables, if set, take precedence.)

The workflow writes the key to `contracts/.env` only for the run and deletes it afterwards. It never prints it.

Optionally verify sources. Blockscout needs no API key (the live contracts were verified this way):

```bash
cd contracts
forge verify-contract $VAULT src/SentraVault.sol:SentraVault --chain-id 84532 \
  --verifier blockscout --verifier-url https://base-sepolia.blockscout.com/api/ --guess-constructor-args
forge verify-contract $PROTOCOL src/MockRiskProtocol.sol:MockRiskProtocol --chain-id 1301 \
  --verifier blockscout --verifier-url https://unichain-sepolia.blockscout.com/api/
forge verify-contract $MONITOR src/SentraMonitor.sol:SentraMonitor --chain-id 5318007 \
  --verifier sourcify --verifier-url https://sourcify.rnk.dev/
```

## 3. Deploy the web app to Vercel

1. Import the repository in Vercel and set **Root Directory** to `web`. Framework: Next.js (detected).
2. Add the variables from `web/.env.deployment` (all `NEXT_PUBLIC_*`).
3. Optional but recommended: set `RPC_UNICHAIN_SEPOLIA`, `RPC_REACTIVE_LASNA`, `RPC_BASE_SEPOLIA` to provider URLs. Without
   `RPC_BASE_SEPOLIA`, reads use publicnode, then `sepolia.base.org`, which limits `eth_getLogs` to 200 blocks. They are only
   used server-side by `/api/rpc/[chainId]`. With a provider that allows wide log ranges, raise
   `NEXT_PUBLIC_LOG_BLOCK_RANGE`.
4. Never set `NEXT_PUBLIC_DEV_MOCK_ACCOUNT` or `DEV_ALLOW_LOCAL_SIGNING` in Vercel (they are ignored in production
   builds anyway).

## 4. Verify the full flow on testnet

With a wallet holding a little Base Sepolia and Unichain Sepolia ETH:

1. **Test tools** → claim tUSD. **Vault** → allow and deposit.
2. **Protect your funds** → tUSD → Harbor Lend → emergency mode → all → safe balance → confirm.
3. The confirmation screen shows *pending*, then *active* once the monitor's `RuleTracked` lands on Lasna. This
   proves the vault → Reactive subscription works.
4. **Test tools** → Harbor Lend → *Raise risk signal* (Unichain Sepolia transaction).
5. **Activity** shows the incident moving through: risk detected → protection action submitted (Lasna) →
   received (Base Sepolia) → funds moved. The incident page links the transaction on each explorer and shows the
   measured latency (origin block timestamp → vault block timestamp).
6. Failure states: set `maxCallbackDelay` low or drain the vault's callback balance to see *failed* /
   *did not arrive in time* and the recovery actions.

### Measure it with real transactions

`scripts/measure-latency.mjs` raises real signals and follows each through all three chains. It records the
transaction hashes, block numbers, block timestamps, gas and the wall-clock time at which each step became visible.
It writes `deployments/latency/<time>.json` and rewrites `docs/EVIDENCE.md`. Failed attempts are recorded too.

- **GitHub Actions**: Actions → *Measure latency* → Run workflow (runs, kind 0/1/2, protocol slug). It uses the
  `PRIVATE_KEY` secret and commits the results.
- **Locally**: `PRIVATE_KEY=0x... node scripts/measure-latency.mjs --runs 5 --kind 2 --protocol harbor-lend` (needs
  `npm ci` in `web` for viem). With `--trace <unichain tx hash>` it traces an existing signal without a key.

The key must be a guardian on the protocol (the deployer is), or public demo mode must be on, in which case runs wait
out the cooldown. The script makes its own setup: a 100% safe-balance rule, test tokens, and moving safe funds back
to main between runs. Each signal reaction costs the monitor about 0.022 lREACT, so check its balance first.

### Troubleshooting

- **Rule stays pending**: the monitor isn't receiving vault events. Check `setVault` succeeded, and that the monitor
  has lREACT and no debt (`cast call 0x8888…8888 "debt(address)" $MONITOR --rpc-url $LASNA`). Top up with
  `cast send 0x8888…8888 "depositTo(address)" $MONITOR --value 1ether`.
- **Signal detected but nothing submitted**: same checks on the monitor; look for `SignalObserved` on Reactscan.
- **Submitted but never received**: the vault may be in debt to the callback proxy. Check
  `cast call $PROXY "debt(address)" $VAULT` on Base Sepolia, then fund with
  `cast send $PROXY "depositTo(address)" $VAULT --value 0.02ether`. The owner can then call
  `redispatch(eventId)` on the monitor; the vault ignores anything it already handled.
- **`CallbackFailure` on the proxy**: raise the monitor's callback gas with `setCallbackGasLimit`.

## Local end-to-end (no testnet)

`scripts/local-relay.mjs` stands in for Reactive Network between three local `anvil` nodes so the whole app can be
exercised offline. It is development tooling only.

```bash
anvil --port 8541 --chain-id 1301 &  anvil --port 8542 --chain-id 5318007 &  anvil --port 8543 --chain-id 84532 &
cd contracts && forge build
cast rpc --rpc-url http://127.0.0.1:8542 anvil_setCode 0x8888888888888888888888888888888888888888 \
  $(jq -r .deployedBytecode.object out/ReactiveMocks.sol/MockSystemContract.json)
cast rpc --rpc-url http://127.0.0.1:8543 anvil_setCode 0x476F44b11F5C942c58f4c8E3d0300E5710743585 \
  $(jq -r .deployedBytecode.object out/ReactiveMocks.sol/MockCallbackProxy.json)
# contracts/.env: anvil key 0 and the three local RPC URLs
../scripts/deploy.sh && node ../scripts/local-relay.mjs
```

Then in `web/.env.local` use the values from `web/.env.deployment`, point `RPC_*` at the local nodes and set
`NEXT_PUBLIC_DEV_MOCK_ACCOUNT` to an unlocked anvil account with `DEV_ALLOW_LOCAL_SIGNING=1`.
