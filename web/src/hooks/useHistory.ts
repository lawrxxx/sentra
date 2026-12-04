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
export function useVaultHistory(account?: Address) {
  return useQuery({
    queryKey: ["vault-history", account],
    enabled: isConfigured && Boolean(account),
    refetchInterval: 15_000,
    queryFn: async (): Promise<VaultTx[]> => {
      const client = vaultClient();
      const latest = await client.getBlockNumber();
      const base = { client, address: env.vault!, fromBlock: env.vaultDeployBlock, toBlock: latest };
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
      const all: VaultTx[] = [
        ...map(dep, "deposit"),
        ...map(wd, "withdraw"),
        ...map(sh, "shield"),
        ...map(un, "unshield"),
        ...map(ex, "protected"),
        ...map(rec, "recovered"),
      ].sort((a, b) => Number(b.blockNumber - a.blockNumber));
      const top = all.slice(0, 60);
      const blocks = [...new Set(top.map((t) => t.blockNumber))];
      const stamps = await Promise.all(blocks.map((n) => client.getBlock({ blockNumber: n }).then((b) => Number(b.timestamp))));
      const at = new Map(blocks.map((n, i) => [n, stamps[i]]));
      return top.map((t) => ({ ...t, timestamp: at.get(t.blockNumber) }));
    },
  });
}
