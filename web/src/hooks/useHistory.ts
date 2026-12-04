"use client";

import { useQuery } from "@tanstack/react-query";
import { getAbiItem, type AbiEvent, type Address, type Hex } from "viem";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { env, isConfigured } from "@/config/env";
import { vaultClient } from "@/lib/clients";
import { getLogsChunked } from "@/lib/logs";

export type VaultTx = {
  kind: "deposit" | "withdraw" | "shield" | "unshield" | "protected" | "recovered";
  token?: Address;
  amount: bigint;
  fromSafe?: boolean;
  hash: Hex;
  blockNumber: bigint;
  timestamp?: number;
  eventId?: Hex;
  ruleId?: bigint;
};

const ev = (name: string) => getAbiItem({ abi: sentraVaultAbi, name } as never) as AbiEvent;

/** Vault transaction history for an account, from event logs (no database). */
/** Blocks per log request for the vault history. Public Base Sepolia RPCs that cap ranges are handled by splitting. */
const HISTORY_STEP = 50_000n;

/** How far each account's history has been scanned in this tab, so refreshes only read new blocks. */
const scanned = new Map<string, { to: bigint; txs: VaultTx[] }>();
const blockTimes = new Map<bigint, number>();

export function useVaultHistory(account?: Address) {
  return useQuery({
    queryKey: ["vault-history", account],
    enabled: isConfigured && Boolean(account),
    refetchInterval: 15_000,
    queryFn: async (): Promise<VaultTx[]> => {
      const client = vaultClient();
      const latest = await client.getBlockNumber();
      // Scan from the vault's deploy block once, then only the blocks added since the last scan.
      const key = account!.toLowerCase();
      const seen = scanned.get(key);
      const fromBlock = seen ? seen.to + 1n : env.vaultDeployBlock;
      const base = { client, address: env.vault!, fromBlock, toBlock: latest, step: HISTORY_STEP };
      const [dep, wd, sh, un, ex, rec] = await Promise.all([
        getLogsChunked({ ...base, event: ev("Deposited"), args: { owner: account } }),
        getLogsChunked({ ...base, event: ev("Withdrawn"), args: { owner: account } }),
        getLogsChunked({ ...base, event: ev("Shielded"), args: { owner: account } }),
        getLogsChunked({ ...base, event: ev("Unshielded"), args: { owner: account } }),
        getLogsChunked({ ...base, event: ev("ProtectionExecuted"), args: { owner: account } }),
        getLogsChunked({ ...base, event: ev("ProtectionRecovered"), args: { owner: account } }),
      ]);
      type L = { args: Record<string, unknown>; transactionHash: Hex; blockNumber: bigint };
      const map = (logs: unknown[], kind: VaultTx["kind"]) =>
        (logs as L[]).map((l) => ({
          kind,
          token: l.args.token as Address | undefined,
          amount: l.args.amount as bigint,
          fromSafe: l.args.fromSafe as boolean | undefined,
          eventId: l.args.eventId as Hex | undefined,
          ruleId: l.args.ruleId as bigint | undefined,
          hash: l.transactionHash,
          blockNumber: l.blockNumber,
        }));
      const fresh: VaultTx[] = [
        ...map(dep, "deposit"),
        ...map(wd, "withdraw"),
        ...map(sh, "shield"),
        ...map(un, "unshield"),
        ...map(ex, "protected"),
        ...map(rec, "recovered"),
      ];
      const all = [...fresh, ...(seen?.txs ?? [])].sort((a, b) => Number(b.blockNumber - a.blockNumber));
      scanned.set(key, { to: latest, txs: all });
      const top = all.slice(0, 60);
      const missing = [...new Set(top.map((t) => t.blockNumber))].filter((n) => !blockTimes.has(n));
      const stamps = await Promise.all(missing.map((n) => client.getBlock({ blockNumber: n }).then((b) => Number(b.timestamp))));
      missing.forEach((n, i) => blockTimes.set(n, stamps[i]));
      return top.map((t) => ({ ...t, timestamp: blockTimes.get(t.blockNumber) }));
    },
  });
}
