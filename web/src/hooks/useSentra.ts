"use client";

import { useQuery } from "@tanstack/react-query";
import { erc20Abi, type Address, type Hex } from "viem";
import { mockRiskProtocolAbi } from "@/abi/MockRiskProtocol";
import { sentraMonitorAbi } from "@/abi/SentraMonitor";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { sentraTestTokenAbi } from "@/abi/SentraTestToken";
import { env, isConfigured } from "@/config/env";
import { tokens, type Token } from "@/config/contracts";
import { originClient, reactiveClient, vaultClient } from "@/lib/clients";

const REFRESH = 8_000;

// ------------------------------------------------------------------ types

export type ProtocolInfo = {
  id: Hex;
  name: string;
  status: number; // 0 unlisted, 1 normal, 2 at risk
  lastSignalAt: number;
  lastSequence: bigint;
  lastKind: number;
};

export type Signal = {
  sequence: bigint;
  protocolId: Hex;
  kind: number;
  timestamp: number;
  blockNumber: bigint;
  raisedBy: Address;
};

export type Rule = {
  id: bigint;
  owner: Address;
  token: Address;
  protocolId: Hex;
  triggerMask: number;
  shareBps: number;
  destKind: number;
  status: number; // 1 active, 2 inactive
  destination: Address;
  maxAmount: bigint;
  createdAt: number;
  expiresAt: number;
  createdBlock: bigint;
  updatedAt: number;
  executionCount: number;
  protectedAmount: bigint;
  /** Whether the reactive monitor has confirmed it is watching this rule. undefined = could not reach Lasna. */
  tracked?: boolean;
  trackedAt?: number;
  trackedBlock?: bigint;
};

export type TokenBalance = {
  token: Token;
  active: bigint;
  safe: bigint;
  wallet: bigint;
  allowance: bigint;
  nextClaimAt: number;
};

export type Execution = {
  status: number; // ExecStatus
  reason: number;
  amount: bigint;
  executedAt: number;
  blockNumber: bigint;
  latency: number;
};

export type VaultEvent = {
  protocolId: Hex;
  kind: number;
  sequence: bigint;
  originTimestamp: number;
  firstReceivedAt: number;
  firstReceivedBlock: bigint;
  callbacks: number;
};

export type Dispatch = {
  protocolId: Hex;
  kind: number;
  sequence: bigint;
  originTimestamp: number;
  originBlock: bigint;
  handledAt: number;
  handledBlock: bigint;
  matchedRules: number;
  callbacks: number;
};

export type Stage = "detected" | "submitted" | "received" | "completed" | "failed" | "recovered" | "skipped" | "missed";

export type Incident = {
  eventId: Hex;
  signal: Signal;
  rule: Rule;
  execution?: Execution;
  vaultEvent?: VaultEvent;
  /** undefined when Reactive Lasna could not be reached. */
  dispatch?: Dispatch | null;
  stage: Stage;
};

// ------------------------------------------------------------------ reads

const enabled = isConfigured;

export function useProtocols() {
  return useQuery({
    queryKey: ["protocols"],
    enabled,
    refetchInterval: REFRESH,
    queryFn: async (): Promise<ProtocolInfo[]> => {
      const c = originClient();
      const ids = (await c.readContract({
        address: env.protocol!,
        abi: mockRiskProtocolAbi,
        functionName: "protocolIds",
      })) as Hex[];
      const infos = await Promise.all(
        ids.map((id) =>
          c.readContract({ address: env.protocol!, abi: mockRiskProtocolAbi, functionName: "getProtocol", args: [id] }),
        ),
      );
      return ids.map((id, i) => ({
        id,
        name: infos[i].name,
        status: Number(infos[i].status),
        lastSignalAt: Number(infos[i].lastSignalAt),
        lastSequence: infos[i].lastSequence,
        lastKind: Number(infos[i].lastKind),
      }));
    },
  });
}

export function useSignals(limit = 40) {
  return useQuery({
    queryKey: ["signals", limit],
    enabled,
    refetchInterval: REFRESH,
    queryFn: async (): Promise<Signal[]> => {
      const c = originClient();
      const latest = (await c.readContract({
        address: env.protocol!,
        abi: mockRiskProtocolAbi,
        functionName: "sequence",
      })) as bigint;
      const seqs: bigint[] = [];
      for (let s = latest; s > 0n && seqs.length < limit; s--) seqs.push(s);
      const raw = await Promise.all(
        seqs.map((s) =>
          c.readContract({ address: env.protocol!, abi: mockRiskProtocolAbi, functionName: "getSignal", args: [s] }),
        ),
      );
      return raw.map((r, i) => ({
        sequence: seqs[i],
        protocolId: r.protocolId,
        kind: Number(r.kind),
        timestamp: Number(r.timestamp),
        blockNumber: BigInt(r.blockNumber),
        raisedBy: r.raisedBy,
      }));
    },
  });
}

export function useBalances(account?: Address) {
  return useQuery({
    queryKey: ["balances", account],
    enabled: enabled && Boolean(account),
    refetchInterval: REFRESH,
    queryFn: async (): Promise<TokenBalance[]> => {
      const c = vaultClient();
      return Promise.all(
        tokens.map(async (token) => {
          const [vault, wallet, allowance, nextClaimAt] = await Promise.all([
            c.readContract({ address: env.vault!, abi: sentraVaultAbi, functionName: "balanceOf", args: [account!, token.address] }),
            c.readContract({ address: token.address, abi: erc20Abi, functionName: "balanceOf", args: [account!] }),
            c.readContract({ address: token.address, abi: erc20Abi, functionName: "allowance", args: [account!, env.vault!] }),
            c.readContract({ address: token.address, abi: sentraTestTokenAbi, functionName: "nextClaimAt", args: [account!] }),
          ]);
          return { token, active: vault[0], safe: vault[1], wallet, allowance, nextClaimAt: Number(nextClaimAt) };
        }),
      );
    },
  });
}

export function useVaultSettings() {
  return useQuery({
    queryKey: ["vault-settings"],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const c = vaultClient();
      const [maxCallbackDelay, callbackProxy, monitor, vaultEth] = await Promise.all([
        c.readContract({ address: env.vault!, abi: sentraVaultAbi, functionName: "maxCallbackDelay" }),
        c.readContract({ address: env.vault!, abi: sentraVaultAbi, functionName: "callbackProxy" }),
        c.readContract({ address: env.vault!, abi: sentraVaultAbi, functionName: "monitor" }),
        c.getBalance({ address: env.vault! }),
      ]);
      return { maxCallbackDelay: Number(maxCallbackDelay), callbackProxy, monitor, vaultEth };
    },
  });
}

async function readTracked(ids: bigint[]) {
  try {
    const c = reactiveClient();
    return await Promise.all(
      ids.map((id) =>
        c.readContract({ address: env.monitor!, abi: sentraMonitorAbi, functionName: "trackedRule", args: [id] }),
      ),
    );
  } catch {
    return undefined;
  }
}

export function useRules(account?: Address) {
  return useQuery({
    queryKey: ["rules", account],
    enabled: enabled && Boolean(account),
    refetchInterval: REFRESH,
    queryFn: async (): Promise<Rule[]> => {
      const c = vaultClient();
      const ids = (await c.readContract({
        address: env.vault!,
        abi: sentraVaultAbi,
        functionName: "rulesOf",
        args: [account!],
      })) as bigint[];
      const [raw, amounts, tracked] = await Promise.all([
        Promise.all(ids.map((id) => c.readContract({ address: env.vault!, abi: sentraVaultAbi, functionName: "getRule", args: [id] }))),
        Promise.all(ids.map((id) => c.readContract({ address: env.vault!, abi: sentraVaultAbi, functionName: "protectedAmount", args: [id] }))),
        readTracked(ids),
      ]);
      return ids
        .map((id, i) => toRule(id, raw[i], amounts[i], tracked?.[i]))
        .sort((a, b) => Number(b.id - a.id));
    },
  });
}

export function useRule(ruleId?: bigint) {
  return useQuery({
    queryKey: ["rule", ruleId?.toString()],
    enabled: enabled && ruleId !== undefined,
    refetchInterval: REFRESH,
    queryFn: async (): Promise<Rule | null> => {
      const c = vaultClient();
      try {
        const [raw, amount, tracked] = await Promise.all([
          c.readContract({ address: env.vault!, abi: sentraVaultAbi, functionName: "getRule", args: [ruleId!] }),
          c.readContract({ address: env.vault!, abi: sentraVaultAbi, functionName: "protectedAmount", args: [ruleId!] }),
          readTracked([ruleId!]),
        ]);
        return toRule(ruleId!, raw, amount, tracked?.[0]);
      } catch {
        return null;
      }
    },
  });
}

type RawRule = {
  owner: Address;
  token: Address;
  protocolId: Hex;
  triggerMask: number;
  shareBps: number;
  destKind: number;
  status: number;
  destination: Address;
  maxAmount: bigint;
  createdAt: bigint;
  expiresAt: bigint;
  createdBlock: bigint;
  updatedAt: bigint;
  executionCount: number;
};

function toRule(
  id: bigint,
  r: RawRule,
  protectedAmount: bigint,
  tracked?: readonly [boolean, Hex, number, bigint, bigint],
): Rule {
  return {
    id,
    owner: r.owner,
    token: r.token,
    protocolId: r.protocolId,
    triggerMask: Number(r.triggerMask),
    shareBps: Number(r.shareBps),
    destKind: Number(r.destKind),
    status: Number(r.status),
    destination: r.destination,
    maxAmount: r.maxAmount,
    createdAt: Number(r.createdAt),
    expiresAt: Number(r.expiresAt),
    createdBlock: r.createdBlock,
    updatedAt: Number(r.updatedAt),
    executionCount: Number(r.executionCount),
    protectedAmount,
    tracked: tracked ? tracked[0] : undefined,
    trackedAt: tracked && tracked[0] ? Number(tracked[3]) : undefined,
    trackedBlock: tracked && tracked[0] ? tracked[4] : undefined,
  };
}

// ------------------------------------------------------------------ incidents

/** Whether a signal applies to a rule (same rule logic the vault enforces). */
export function signalApplies(s: Signal, r: Rule) {
  if (s.protocolId.toLowerCase() !== r.protocolId.toLowerCase()) return false;
  if ((r.triggerMask & (1 << s.kind)) === 0) return false;
  if (r.createdAt > s.timestamp) return false;
  if (r.status !== 1 && r.updatedAt < s.timestamp) return false;
  return true;
}

export function computeEventId(protocolId: Hex, kind: number, sequence: bigint) {
  return vaultClient().readContract({
    address: env.vault!,
    abi: sentraVaultAbi,
    functionName: "computeEventId",
    args: [protocolId, kind, sequence],
  });
}

function stageOf(
  signal: Signal,
  execution: Execution | undefined,
  vaultEvent: VaultEvent | undefined,
  dispatch: Dispatch | null | undefined,
  maxDelay: number,
): Stage {
  const now = Date.now() / 1000;
  if (execution && execution.status !== 0) {
    return (["detected", "completed", "failed", "skipped", "recovered"] as const)[execution.status];
  }
  if (now - signal.timestamp > maxDelay + 60) return "missed";
  if (vaultEvent && vaultEvent.firstReceivedAt > 0) return "received";
  if (dispatch && dispatch.handledAt > 0) return "submitted";
  return "detected";
}

async function loadIncident(signal: Signal, rule: Rule, maxDelay: number): Promise<Incident> {
  const eventId = await computeEventId(signal.protocolId, signal.kind, signal.sequence);
  const v = vaultClient();
  const [ex, ev] = await Promise.all([
    v.readContract({ address: env.vault!, abi: sentraVaultAbi, functionName: "getExecution", args: [eventId, rule.id] }),
    v.readContract({ address: env.vault!, abi: sentraVaultAbi, functionName: "getEvent", args: [eventId] }),
  ]);
  let dispatch: Dispatch | null | undefined;
  try {
    const d = await reactiveClient().readContract({
      address: env.monitor!,
      abi: sentraMonitorAbi,
      functionName: "getDispatch",
      args: [eventId],
    });
    dispatch =
      Number(d.handledAt) > 0
        ? {
            protocolId: d.protocolId,
            kind: Number(d.kind),
            sequence: BigInt(d.sequence),
            originTimestamp: Number(d.originTimestamp),
            originBlock: BigInt(d.originBlock),
            handledAt: Number(d.handledAt),
            handledBlock: BigInt(d.handledBlock),
            matchedRules: Number(d.matchedRules),
            callbacks: Number(d.callbacks),
          }
        : null;
  } catch {
    dispatch = undefined;
  }
  const execution: Execution = {
    status: Number(ex.status),
    reason: Number(ex.reason),
    amount: ex.amount,
    executedAt: Number(ex.executedAt),
    blockNumber: BigInt(ex.blockNumber),
    latency: Number(ex.latency),
  };
  const vaultEvent: VaultEvent = {
    protocolId: ev.protocolId,
    kind: Number(ev.kind),
    sequence: BigInt(ev.sequence),
    originTimestamp: Number(ev.originTimestamp),
    firstReceivedAt: Number(ev.firstReceivedAt),
    firstReceivedBlock: BigInt(ev.firstReceivedBlock),
    callbacks: Number(ev.callbacks),
  };
  return {
    eventId,
    signal,
    rule,
    execution: execution.status ? execution : undefined,
    vaultEvent: vaultEvent.firstReceivedAt ? vaultEvent : undefined,
    dispatch,
    stage: stageOf(signal, execution, vaultEvent, dispatch, maxDelay),
  };
}

export function useIncidents(account?: Address) {
  const rules = useRules(account);
  const signals = useSignals();
  const settings = useVaultSettings();
  const query = useQuery({
    queryKey: [
      "incidents",
      account,
      rules.data?.map((r) => `${r.id}:${r.status}:${r.executionCount}`).join(","),
      signals.data?.[0]?.sequence.toString(),
    ],
    enabled: Boolean(rules.data && signals.data && settings.data),
    refetchInterval: REFRESH,
    queryFn: async (): Promise<Incident[]> => {
      const pairs: [Signal, Rule][] = [];
      for (const s of signals.data!) for (const r of rules.data!) if (signalApplies(s, r)) pairs.push([s, r]);
      const list = await Promise.all(pairs.map(([s, r]) => loadIncident(s, r, settings.data!.maxCallbackDelay)));
      return list.sort((a, b) => Number(b.signal.sequence - a.signal.sequence) || Number(a.rule.id - b.rule.id));
    },
  });
  return {
    ...query,
    isLoading: rules.isLoading || signals.isLoading || settings.isLoading || query.isLoading,
    error: rules.error ?? signals.error ?? settings.error ?? query.error,
    rules,
    signals,
  };
}
