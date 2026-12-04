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

- Direction: a calm, warm consumer finance app. Plain everyday language; technical detail only where it helps,
  tucked into "details" sections.
- Type: Newsreader (regular) for page titles, section headings and headline money; Onest (400 and 700) for
  everything else. Both self-hosted via Fontsource. Four sizes: `text-s` 14px, `text-m` 16px, `text-l` 22px,
  `text-xl` fluid 36 to 56px.
- Colour has a job. Neutrals carry the page: paper `#f6f3ed`, card `#fffdf9`, sand `#e9e4da`, muted `#5d605a`,
  ink `#1d211f`. Green means protected or "the thing to do next": leaf `#dfeadf`, forest `#1f4a37`. Clay means
  something needs the person: blush `#f5e3da`, clay `#a4401f`. Tailwind's default palette and sizes are disabled
  in `globals.css`.
- Small radii (8px and 12px), no pills, no motion, no gradients, no shadows, no borders or dividers. Surfaces are
  separated by paper and card tones; status always pairs colour with an icon.
- Shared pieces: `ProtectionFlow` (watching, trigger, what moves, destination) wherever a protection appears;
  `Timeline` for Home, Money history, Activity and rule history; `MoneyForm` for every money action;
  `WalletGate` plus one wallet dialog, so a disconnected page keeps its own content and shows one compact
  connect prompt.
- Desktop: a left sidebar (four places, Try Sentra, wallet) and two-column pages with the action on the right.
  Phones: a slim header (Try Sentra and wallet) and a four-tab bottom bar.
