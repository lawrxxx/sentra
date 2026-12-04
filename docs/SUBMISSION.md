# Sentra · Every Second Counts submission

Everything below was read back from the chains and from GitHub on 4 December 2026. Nothing is estimated.

## Project

- **Name:** Sentra
- **Tagline:** Your money. Always guarded.
- **Track:** Every Second Counts
- **Repository (public):** https://github.com/lawrxxx/sentra
- **Live app (testnets):** https://sentra-web-zeta.vercel.app

**Description.** Sentra is consumer DeFi protection. A user deposits into a vault and writes one rule, such as "if
Harbor Lend goes into emergency mode, move half my tUSD to my safe balance". A reactive contract on Reactive Network
watches the protocol on another chain. When the warning appears, it requests a callback, and the vault checks the
callback really came from Sentra and moves the funds. No server or bot sits in the loop.

## Deployed contracts

All five were deployed by `0xC7a99fC36944771C479B31755DB9496b865F1Fe6`. Each deployment receipt succeeded and created
exactly this address, and code is live at each one.

Source code: `SentraVault`, both `SentraTestToken` deployments and `MockRiskProtocol` are verified on Blockscout
(partial match, solc 0.8.30, optimizer 200 runs, via-IR, Cancun), so the explorer links below show readable source.
`SentraMonitor` is not verified yet.

| Contract | Role | Network (chain id) | Address | Deployment tx |
| --- | --- | --- | --- | --- |
| MockRiskProtocol | Origin: emits `RiskSignal` | Unichain Sepolia (1301) | [`0x288278947B20913BB14206553144D092A839D715`](https://unichain-sepolia.blockscout.com/address/0x288278947B20913BB14206553144D092A839D715) | [`0x856dabfa…6141`](https://unichain-sepolia.blockscout.com/tx/0x856dabfa1b33a68d23275fbb702107aef0b7c471c232b72c24c9fcf4367a6141) |
| SentraMonitor | Reactive contract | Reactive Lasna (5318007) | [`0x0Dad8d02b0adE468b882793ab05DE7C5C07DafEc`](https://lasna.reactscan.net/address/0x0Dad8d02b0adE468b882793ab05DE7C5C07DafEc) | [`0x9773c2eb…c748`](https://lasna.reactscan.net/tx/0x9773c2eb7c6b6a3dd37e5661114c6d603ec338805e77e3b86feaa1530b86c748) |
| SentraVault | Destination: callback contract | Base Sepolia (84532) | [`0x5c1a3191Df47f1FE633ae2A53b6D0b63a54Bb4D9`](https://base-sepolia.blockscout.com/address/0x5c1a3191Df47f1FE633ae2A53b6D0b63a54Bb4D9) | [`0x271f3e70…3405`](https://base-sepolia.blockscout.com/tx/0x271f3e7091e46c2faf775389c0ef1e4f8ec701b5715bf80c99cfc256ea613405) |
| SentraTestToken (tUSD) | Test token | Base Sepolia (84532) | [`0x8d4E312Afe2c1dd059794478AF68F80eD5901b8D`](https://base-sepolia.blockscout.com/address/0x8d4E312Afe2c1dd059794478AF68F80eD5901b8D) | [`0x9a030d9f…fa8c`](https://base-sepolia.blockscout.com/tx/0x9a030d9f2b97a07b07cd683d83f893cd9e6e811cadecea3dd9e6070716eefa8c) |
| SentraTestToken (tETH) | Test token | Base Sepolia (84532) | [`0x918a831e38982D07a8B8A387bFf1e269d84a559F`](https://base-sepolia.blockscout.com/address/0x918a831e38982D07a8B8A387bFf1e269d84a559F) | [`0x0e1c22c8…2093`](https://base-sepolia.blockscout.com/tx/0x0e1c22c88b752fb1806e71f1ca36d3f415474f63ebb44545162e636c12e82093) |

Wiring, read from the contracts: the monitor watches chain 1301 / `0x2882…D715` and calls back chain 84532 / `0x5c1a…B4D9`
(`setVault` tx [`0x3158da2e…9d47`](https://lasna.reactscan.net/tx/0x3158da2e926fec14d7442d217720ddfa594455dd179b5a77192d1a310fab9d47)).
The vault accepts callbacks only through Reactive's Base Sepolia callback proxy
`0x476F44b11F5C942c58f4c8E3d0300E5710743585`, and only when the callback names the monitor as its sender.

## One complete execution loop

Started from the live website on 4 December 2026. Rule 3: if Harbor Lend goes into emergency mode, move 50% of tUSD
to the safe balance. All three transactions succeeded and carry the same event id
`0x3a0ac6cf8072123f6bbee899b8d453f638a785bf50c446c4761b2eed6181b652`.

| # | Stage | Network | Transaction | Block time | What it proves |
| --- | --- | --- | --- | --- | --- |
| 1 | Origin event | Unichain Sepolia | [`0x4806b661f8c483b618a7f1e054f940483ea799846d5c33e0eca666fbea79109d`](https://unichain-sepolia.blockscout.com/tx/0x4806b661f8c483b618a7f1e054f940483ea799846d5c33e0eca666fbea79109d) | 1796390822 | `RiskSignal`: Harbor Lend, kind 0 (emergency mode), sequence 16. Sent by the user to MockRiskProtocol. |
| 2–4 | Reactive detection, execution and callback request | Reactive Lasna | [`0x1b927ec2edd2af4372dbdc2d5dd1aaf180f00c6eb335b9e4cc20f66a7d75b6be`](https://lasna.reactscan.net/tx/0x1b927ec2edd2af4372dbdc2d5dd1aaf180f00c6eb335b9e4cc20f66a7d75b6be) | 1796390821 | Reactive Network ran `SentraMonitor.react()` (sent by `0x038e…6b82` to the system contract `0x8888…8888`). Logs: `SignalObserved` (1 matching rule), the system contract's `CallbackRequest` (chain 84532, reactive contract = monitor, recipient = vault, gas 2,000,000), `ProtectionRequested` (rule 3). |
| 5–7 | Callback received, authenticated and executed | Base Sepolia | [`0xc4a1dffb138acec0216bc727f72a91057390587f2b060548fe121a480406eb25`](https://base-sepolia.blockscout.com/tx/0xc4a1dffb138acec0216bc727f72a91057390587f2b060548fe121a480406eb25) | 1796390823.6 | Sent by Reactive's callback signer `0xf9f6…14b0` to the callback proxy, which called the vault. The vault's guards (`onlyServiceProvider`, `onlyCallbackSender(monitor)`) passed. Logs: `ProtectionCallbackReceived`, then `ProtectionExecuted`: rule 3, 200 tUSD moved to the safe balance. |

Stages 2, 3 and 4 happen inside one Lasna transaction: the reactive execution is the transaction, and the callback
request is a log the system contract emits during it. Stages 5, 6 and 7 are likewise one Base transaction.

The same loop ran 15 more times from the measurement script (all succeeded, none failed or skipped). Every hash is in
[docs/EVIDENCE.md](EVIDENCE.md), and the raw records are in [deployments/latency/](../deployments/latency/).

## Latency

| Measure | Result (16 runs) |
| --- | --- |
| Origin event → vault action (Unichain block second → Base block millisecond) | min 1.0 s, median 1.6 s, max 2.0 s |
| Website run above | 1.6 s |
| Origin → reactive execution (Unichain block → Lasna block) | 0 s in every run, to whole-second resolution |

**Method.** Both ends are block timestamps read from the chains: the Unichain Sepolia block holding the `RiskSignal`
transaction, and the Base Sepolia block holding the vault's `ProtectionExecuted` transaction, which Base reports in
milliseconds (`timestampMs`). No Reactive block time is used in place of the end-to-end figure.

**Limits.** Unichain and Lasna timestamps are whole seconds, so the origin end is accurate to about ±1 s. Each chain
keeps its own clock: in 8 of the 16 runs Lasna's block was stamped a second before Unichain's. All runs were on public testnets,
with one matching rule each, a few seconds apart.

## Limitations

- **The monitor's source is not verified on Reactscan.** The four Base Sepolia and Unichain Sepolia contracts are
  verified on Blockscout as partial matches: the compiled code matches, the embedded metadata hash does not (the
  deployment build's metadata differs from today's build). `SentraMonitor` on Lasna is not yet verified, because its
  verifier could not be reached from the environment used for this audit.
- **The origin protocol is a mock.** `MockRiskProtocol` stands in for a real protocol's emergency events, and
  "safe balance" is a second balance inside the same vault.
- **The public "Try it" path is unexercised on testnet.** Signals raised by wallets without the guardian role, which
  have a 120-second cooldown, have not been sent on testnet. Every run above was raised by the guardian wallet.
- **Callback record comes from Reactscan, not the system contract.** Reactscan's page for the Lasna transaction
  lists the callback (Requested → Relayed → Sent → Included → Confirmed) with destination transaction
  `0xc4a1…eb25` and origin transaction `0x4806…109d`. The system contract's `getCallbacks` lookup still returned no
  entries. The two transactions also share the event id, and the vault checks the sender.
- **Testnet only, not audited.** Protection can lower risk, but can't guarantee recovery.
