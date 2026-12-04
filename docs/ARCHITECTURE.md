# Architecture

## Product model

- **Vault balances.** Per user and token: *active* (exposed to watched protocols, covered by rules) and *safe*
  (set aside). Both always withdrawable by the owner.
- **Rule.** `token, protocolId, triggerMask, shareBps, maxAmount, destination, expiresAt`. Reads as one sentence:
  *If {protocol} {trigger}, Sentra will attempt to move {share} of your active {token} to {destination}.*
- **Signal kinds.** 0 emergency mode, 1 withdrawals paused, 2 suspected exploit (bit positions in `triggerMask`).
- **Event id.** `keccak256(abi.encode(originChainId, originContract, protocolId, kind, sequence))`, computed
  identically by monitor and vault.

## Lifecycle and where each state lives

| Stage shown in the app | Source of truth |
| --- | --- |
| Rule created | `SentraVault.getRule(id)` (+ `RuleActivated` log at `createdBlock`) |
| Rule activated | `SentraMonitor.trackedRule(id)` (+ `RuleTracked` log at `trackedBlock`) |
| Risk event detected | `MockRiskProtocol.getSignal(seq)` (+ `RiskSignal` log at its block) |
| Reactive execution submitted | `SentraMonitor.getDispatch(eventId)` (+ `SignalObserved` / `ProtectionRequested` logs) |
| Callback received | `SentraVault.getEvent(eventId)` (+ `ProtectionCallbackReceived` log) |
| Withdrawal completed / failed / skipped / recovered | `SentraVault.getExecution(eventId, ruleId)` (+ matching log) |
| Did not arrive in time | derived: no execution and `now > origin timestamp + maxCallbackDelay` |
| Recovery available | execution `Failed` → `recover()`; missed → `shield()` |

All records store block numbers, so the app fetches each transaction hash with a single-block `eth_getLogs` rather
than scanning history.

## Why the monitor mirrors rules

Reactive contracts can't read Base Sepolia state. The monitor subscribes to the vault's rule events (Base Sepolia
is a supported origin) and keeps its own index of armed rules per protocol, so it can decide on Lasna which rules a
signal affects and request only the callbacks that matter. The vault remains authoritative: it re-checks every
rule when the callback arrives, so mirror lag can only cause a skip, never an unauthorised move.

## Frontend modules

```
web/app/                     routes (marketing + /app/*) and /api/rpc proxy
web/src/config/              chains, env, contract addresses (single source)
web/src/abi/                 generated from contracts/out by scripts/export-abis.mjs
web/src/wallet/              wagmi config, providers, connect / network panel
web/src/hooks/useSentra.ts   protocols, signals, balances, rules, incidents
web/src/hooks/useHistory.ts  vault transaction history from logs
web/src/hooks/useTx.ts       truthful transaction phases (switch → confirm → pending → success/error)
web/src/lib/language.ts      all user-facing wording for on-chain values
web/src/components/          ui primitives, marketing, app components
```

## Design system

- Direction: a warm, light consumer finance app. Plain everyday language; technical detail only where it helps,
  tucked into "details" sections.
- Typeface: Bricolage Grotesque, 400 and 700 only, self-hosted via Fontsource.
- Four sizes: `text-s` 15px, `text-m` 18px, `text-l` fluid 24 to 32px, `text-xl` fluid display.
- Two colour families, three shades each: warm neutrals ivory `#fcf8f1` / stone `#67635a` / charcoal `#22231f`, and
  greens mint `#e6efe0` / fern `#a5cf9d` / forest `#1d4632`. Fern is a surface colour, never text. Tailwind's default
  palette and sizes are disabled in `globals.css`.
- Soft rounded corners (12px and 22px), no pills, no motion, no gradients, no shadows, no borders or dividers.
- Hierarchy from spacing, scale and blocks of colour. Status always pairs colour with an icon.
- Phones get a bottom tab bar; larger screens a top navigation.
