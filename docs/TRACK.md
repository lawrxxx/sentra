# Sentra and *Every Second Counts*

Sentra turns a protocol's emergency signal on one chain into a protective move of the user's funds on another
chain, with no server or bot in between. This document covers why that is time-sensitive, how the reactive path
works, what we checked, what we measured on the live testnets, and what is still missing.

Measured evidence: [`docs/EVIDENCE.md`](EVIDENCE.md) (generated from real transactions) and the raw records in
[`deployments/latency/`](../deployments/latency/).

## Headline

Across **15 live runs** on Unichain Sepolia → Reactive Lasna → Base Sepolia (5 "exploit reported", 10 "emergency
mode"), every run completed:

| Hop | Block timestamps (min / median / max) |
| --- | --- |
| Origin event → Sentra's reactive contract runs on Lasna | −1 / 0 / 0 s |
| Detection → callback requested | same Lasna transaction |
| Callback requested → vault moves the funds on Base Sepolia | 1 / 2 / 2 s |
| **Origin event → funds in the user's safe balance** | **1 / 1 / 2 s** (12 runs at 1 s, 3 at 2 s) |

The vault's own on-chain record (`Execution.latency`, Base block time − origin timestamp) agrees in every run.
From the script's point of view, polling public RPCs from GitHub Actions, the vault action became visible
**2.6 / 3.6 / 6.7 s** (min / median / max) after the signal transaction was sent. That figure includes sending the origin
transaction, its confirmation and RPC lag, so it is an upper bound rather than the protocol's latency.

An earlier batch of 5 attempts failed before any signal was raised: the test protocol "Harbor Lend" had never been
listed on chain, because a listing transaction was dropped during deployment. Those failures are kept in the
evidence. The deploy script now verifies every listing.

**How precise this is.** Unichain Sepolia and Reactive Lasna block timestamps count whole seconds (their blocks are
~1 s and ~1.09 s apart). Base Sepolia produces a block every 0.2 s and its RPC also returns a millisecond block
timestamp (`timestampMs`), so the vault end of each run is known to 0.1 s. Measured that way (origin block second →
Base block millisecond), the 16 runs including the one started from the website took 1.0 / 1.6 / 2.0 s
(min / median / max). Each chain keeps its own clock: in 7 of 15 runs, Lasna's block was stamped one second *before* Unichain's. So the origin
end is accurate to about ±1 s. We do not claim sub-second figures, and we did not substitute block time for
end-to-end time.

## The scenario

**A lending protocol's guardian flags an active exploit (or switches the protocol into emergency mode). Sentra moves
the user's exposed funds to their safe balance before they have even seen the alert.**

| Candidate | Feasible on testnet | Time-sensitive | Easy to grasp | On-chain evidence | Verdict |
| --- | --- | --- | --- | --- | --- |
| Exploit reported by a guardian | Yes (guardian signal) | Most: funds are being drained right now | Yes | Signal, reaction, callback, vault action | **Primary** |
| Protocol enters emergency mode | Yes | High: the window before withdrawals freeze | Yes | Same | Also measured |
| Withdrawals paused | Yes | Low: once paused, the exit is already shut | Yes | Same | Supported, not the demo |
| Risk parameter crosses a threshold | Would need a price/LTV feed on testnet | Medium | Harder to explain | Possible | Left out |

**Why it is time-sensitive.** When a protocol is being exploited or heads into emergency, two clocks run:
liquidity leaves (the attacker, then everyone who noticed), and the protocol's guardians move to pause it. An exit
that is first in line gets out; one that arrives after the pool is drained or frozen does not. A person reacting to
an alert is limited by when they see it and how fast they can sign. Sentra's exit is predefined and starts in the
same second the warning lands on chain.

**What Sentra does not claim.** It cannot stop an exploit, cannot get funds out of a protocol that has already
paused, and cannot recover funds that have already been taken. It reacts to a signal a protocol publishes, and in
these tests it reacted within about two seconds.

## The reactive path, hop by hop

Example: live run 1 of the "exploit reported" batch, event ID `0x63ff106a…ea93`.

| # | What happens | Where | Evidence (run 1) | Block time |
| - | --- | --- | --- | --- |
| 1 | A guardian calls `MockRiskProtocol.raiseSignal`, which emits `RiskSignal(protocolId, kind, sequence, timestamp, note)` | Unichain Sepolia | [`0xd3a4deb4…`](https://sepolia.uniscan.xyz/tx/0xd3a4deb4dc6b7752fe82fe1ebed5c6d14e7e25f2bac8447926728ea1093f985b) | 1796386258 |
| 2 | Reactive Network matches the log against `SentraMonitor`'s subscription (chain 1301, protocol address, `RiskSignal` topic0) and the system contract calls `react()` | Reactive Lasna | [`0x2c01c255…`](https://lasna.reactscan.net/tx/0x2c01c2553fac26a84d18e54d6ebfec334bbc882345829f7de551898b133775fa) | 1796386258 |
| 3 | `react()` checks chain, contract, topic and `opCode`, refuses duplicates by event ID, finds the armed rules for the protocol and kind, and records the dispatch (`SignalObserved`) | same transaction | same | same |
| 4 | It calls `SYSTEM.requestCallbackV_1_0({chainId: 84532, recipient: vault, gasLimit: 2,000,000, payload: onRiskSignal(address(0), …)})`; the system contract emits `CallbackRequest` | same transaction | same | same |
| 5 | The Reactive signer (`0xf9f61c1d…`) sends the callback to the official Base Sepolia callback proxy (`0x476F44b1…`), which overwrites the first argument with the monitor's address and calls `SentraVault.onRiskSignal` | Base Sepolia | [`0xa575e645…`](https://sepolia.basescan.org/tx/0xa575e64555457a5bbe24cb2f9889958ec29de25fbd493e512434ce1bd9ac62f2) | 1796386259 |
| 6 | The vault checks `msg.sender` is the proxy and the injected sender is the monitor, recomputes the event ID, checks the deadline, re-checks the rule, then moves 1,000 tUSD from main to safe (`ProtectionExecuted`) | same transaction | same | same |

Detection and the callback request happen in the same Lasna transaction, so that hop is zero by construction.
The reactive and vault transactions are linked by the event ID that both log. We also queried the system contract's
documented `getCallbacks(txHash)` record. It returned an empty list for every run, even minutes later, so we don't
rely on it. Reactscan does show the link: its page for the website run's Lasna transaction
([`0x1b927ec2…b6be`](https://lasna.reactscan.net/tx/0x1b927ec2edd2af4372dbdc2d5dd1aaf180f00c6eb335b9e4cc20f66a7d75b6be))
lists the callback as confirmed, with Base destination transaction `0xc4a1dffb…eb25` and Unichain origin transaction
`0x4806b661…109d`.

### Against a slower event-response system

This comparison is **reasoned from documented properties, not measured**. We did not build or time a slower system.

| | Sentra on Reactive Omni (measured) | Legacy Reactive (~7 s blocks, per the Reactive docs) | Off-chain bot watching and sending |
| --- | --- | --- | --- |
| Who watches | Reactive Network validators | Same | A server someone keeps running |
| When the reaction can land | Next ~1 s block, final immediately (CometBFT) | Next ~7 s block | When the bot polls, then a fresh transaction on the destination chain |
| Waiting for safety | None on Reactive: instant finality, no reorgs | Waits for its own finality | The bot picks a confirmation depth |
| Origin → reaction, as measured | 0 s (±1) in 15 / 15 runs | Not measured | Not measured |
| Single point of failure | Funding of the two contracts | Same | The bot's uptime, keys and RPC |

In our runs, the reactive hop (Unichain block → Lasna block) never added a whole second. Most of the remaining
time is the callback's delivery: from the Lasna block to the Base block took 1.6–2.6 s (Lasna second → Base
millisecond), even though Base Sepolia makes a block every 0.2 s. So that hop is not bounded by Base's block time; it is
Reactive Network relaying the callback and Base including it. Sentra does not control that relay.

On the reactive hop itself, a reaction waits on average half a block interval for the next block: about 0.5 s with
~1 s blocks, about 3.5 s with ~7 s blocks. That makes Omni's hop about 3 s faster on average, and up to about 6 s in
the worst case. This is inferred from the documented block times, not measured.

## Technical audit

Checked against the contracts, the live deployment and the current Reactive docs
(dev.reactive.network: Getting Started, Reactive Contracts, Callback Contracts, Economy, Origins & Destinations).

### Works, and verified

| Area | Finding | How it was verified |
| --- | --- | --- |
| Omni interface | `AbstractReactive` (system contract `0x8888…8888`, `onlySystem`), `SYSTEM.subscribe`, `requestCallbackV_1_0` with `CallbackConfiguration_V_1_0`, no `vm` / RVM code | Docs diff against `reactive-lib-omni`; live reactions on Lasna |
| Subscriptions | `RiskSignal` on chain 1301 / protocol address; `RuleActivated` and `RuleDeactivated` on chain 84532 / vault | 15 live signal reactions; rule mirroring observed live |
| Decoding | Topics and `opCode == 4` (three indexed + topic0) checked before decoding `(uint256, string)` from data | Unit tests + live dispatch records match origin values |
| Duplicates | Monitor ignores a repeated event ID; vault records one execution per `(eventId, ruleId)` | Tests `test_monitorProcessesEachSignalOnce`, `test_vaultReplayOfSameCallbackDoesNothing` |
| Stale / invalid | Vault refuses event IDs it can't recompute, timestamps too far ahead, callbacks later than `maxCallbackDelay` (fails safely, recoverable), rules created after the event, expired rules | Tests |
| Callback auth | `onlyServiceProvider` (msg.sender == Base Sepolia proxy `0x476F44b1…`, matches the docs) **and** `onlyCallbackSender(rvmSender)` (== monitor) | Docs; every live vault tx came from the Reactive signer through that proxy |
| Payload | First argument reserved as `address(0)` for injection; recipient and chain id correct | Live callbacks executed |
| Unauthorised moves | Protective action can only move a rule owner's own active funds to their safe balance, wallet, or an address they set; nobody else can create or change their rules | Tests `test_nobodyElseCanMoveUserFunds`, `test_onlyOwnerManagesRules` |
| Balances | Amount = share of active balance, capped by the rule limit and a vault-wide cap; never more than the active balance | Tests |
| Failed callbacks | A failed transfer or late callback leaves funds in place and marks the execution `Failed`; the user can `recover()`; `shield()` is always open; owner `redispatch()` is safe because the vault dedupes | Tests |
| Concurrency | Each `(eventId, ruleId)` is executed at most once, and storage is updated before the token transfer under `nonReentrant` | Tests |
| Gas | `react()` worst case (64 rules, 8 callback requests) ≈ 270k own gas; live fixed overhead ≈ 64k and ≈ 9k per request → ≈ 410k of the 900k reactive cap. An 8-rule callback ≈ 1.09M of the 2M limit after the proxy's 130k overhead | `test_worstCaseFitsReactiveAndCallbackGasLimits` + live gas |
| Funding | Monitor and vault both expose `coverDebt()`; neither was in debt | Live reads of `debt()` / `reserves()` |

### Incorrect (fixed)

- **"Harbor Lend" was never listed on the live protocol.** One `listProtocol` transaction in the deployment was
  dropped by a lagging public RPC without an error. Every signal for it reverted with `UnknownProtocol`. Fixed:
  `deploy.sh` now reads each listing back from the chain and retries, and the measurement script lists a missing
  demo protocol when its key owns the contract (it did, in the second batch).

- **The Activity page could not load against the default Base Sepolia RPC.** `sepolia.base.org` limits
  `eth_getLogs` to 200 blocks and 25 requests a second. The money history scans 9,000-block windows, so it failed,
  and that took the whole timeline down with it. Fixed: the read proxy now defaults to
  `base-sepolia-rpc.publicnode.com` (tested with 50,000-block ranges), falls back to the official RPC, and retries
  429s with backoff. The log scanner splits windows to fit a range limit an RPC reports. The timeline still shows
  protection events, which come from contract state, if money history is unavailable. Setting `RPC_BASE_SEPOLIA`
  on Vercel to a keyed provider is still the robust option.

### Incomplete (and now added)

- There was no way to prove end-to-end latency with real transactions. Added `scripts/measure-latency.mjs` and the
  *Measure latency* workflow, which raise real signals, trace each hop, and commit every attempt.
- Nothing checked the 900k reactive gas cap. Added the worst-case gas test, calibrated with live gas figures.
- The app showed timestamps per step but not how long the protection took. The incident page now has a *How fast
  it was* card: warning raised, Sentra noticed (+n s), your vault acted (+n s), and the total, from block clocks.

### Weaknesses a judge could raise

1. **The safe balance is inside the same vault.** On testnet, "main" and "safe" are two balances in `SentraVault`,
   and no funds are deposited in an external protocol. The protective action is therefore a ledger move that proves
   the trigger path and its timing, not an actual withdrawal from a lending pool. A production version needs an
   adapter per protocol so the callback withdraws the position. This is the biggest gap between the demo and a
   product.
2. **The protocol is a mock, and the signal comes from a guardian.** Real integrations would subscribe to the
   protocol's own `Paused` or emergency events, or to a security oracle's on-chain alerts. The subscription and
   callback code would not change; only the origin address and topic.
3. **Speed is not a guarantee.** If the protocol pauses before the signal, or the pool is already drained, a fast
   reaction does not help. Sentra's claim is about reaction time, not outcomes.
4. **Rule mirroring can drift.** The monitor learns about rules from the vault's events. If it is ever in debt it
   stops receiving events, misses rule changes, and there is no on-chain resync. The vault still re-checks every
   rule, so drift can cause a missed protection, not a wrong one.
5. **Funding runway.** 15 signal reactions plus rule tracking cost the monitor about 0.38 lREACT (≈ 0.022 each). It holds
   about 1.6 lREACT, enough for roughly 70 more reactions. Public demo signals and new rules both spend it. Top it up
   before judging (`depositTo` on the system contract, see DEPLOYMENT.md). The vault spent about 0.00003 ETH on 15
   callbacks.
6. **Partial shares compound.** Two different signals for one protocol (say, emergency then exploit) each move the
   rule's share of what is still exposed. 50% then 50% leaves 25%. With 100% rules, which the demo uses, the second
   signal is skipped as "nothing to protect".
7. **Origin finality.** Reactive acted within the same second as the Unichain Sepolia block, so it does not wait for
   L1 finality. A reorged-away signal could still trigger a move. Because the move goes to the user's own safe
   balance and can be reversed with `unshield`, the cost of a false positive is low.

## Demo, under three minutes

Before the demo: top up the monitor if needed, open the app with the deployer wallet (or any wallet with a 100%
rule on Harbor Lend and some tUSD in Sentra), and keep Reactscan and Basescan tabs ready.

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | Home: money in Sentra, main vs safe, "What Sentra is watching: Harbor Lend" | "1,000 tUSD is exposed to Harbor Lend. The exit is already defined: if anything goes wrong, all of it moves to my safe balance." |
| 0:25 | Protect → the rule: Watching Harbor Lend / If it reports an exploit / Sentra moves all tUSD / To your safe balance; status *Active* | "Active means the reactive contract on Reactive Network has confirmed it is watching this rule." |
| 0:45 | Try Sentra → "Cause a problem": exploit reported on Harbor Lend, confirm in the wallet | "This is a real transaction on Unichain Sepolia: the protocol is now flagging an exploit." |
| 1:00 | Activity: Problem detected → Protection triggered → Funds moved, within a few seconds | "Nobody is running a server. Reactive Network saw the event, our contract asked for a callback, and the vault on Base acted." |
| 1:30 | Incident page: *How fast it was*: 1–2 seconds total, then the step list with a link on each step | "These come from block clocks on three chains, about a second each." Click through to Uniscan → Reactscan → Basescan. |
| 2:15 | Money: main 0, safe 1,000 tUSD | "The money moved, and only to where I said. I can move it back anytime." |
| 2:35 | `docs/EVIDENCE.md` | "15 out of 15 live runs, 1–2 s from origin event to vault action, with every transaction hash. Failed attempts are listed too." |

To refresh the numbers before judging: Actions → *Measure latency* → Run workflow (runs, kind, protocol). It uses the
`PRIVATE_KEY` secret, commits the results, and Vercel redeploys on its own. Or locally:

```bash
PRIVATE_KEY=0x... node scripts/measure-latency.mjs --runs 5 --kind 2 --protocol harbor-lend
```
