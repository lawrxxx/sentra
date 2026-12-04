import type { AbiEvent, Address, Log, PublicClient } from "viem";
import { env } from "@/config/env";

type Args = {
  client: PublicClient;
  address: Address;
  event: AbiEvent;
  args?: Record<string, unknown>;
  fromBlock: bigint;
  toBlock?: bigint;
};

/**
 * eth_getLogs in fixed-size windows, newest first, so public RPC range limits are respected.
 * History older than NEXT_PUBLIC_LOG_LOOKBACK_BLOCKS is not scanned.
 */
export async function getLogsChunked({ client, address, event, args, fromBlock, toBlock }: Args): Promise<Log[]> {
  const latest = toBlock ?? (await client.getBlockNumber());
  const floor = latest > env.logLookback ? latest - env.logLookback : 0n;
  const start = fromBlock > floor ? fromBlock : floor;
  const step = env.logBlockRange;
  const windows: [bigint, bigint][] = [];
  for (let hi = latest; hi >= start; hi -= step) {
    const lo = hi - step + 1n > start ? hi - step + 1n : start;
    windows.push([lo, hi]);
    if (lo === start) break;
  }
  const results: Log[] = [];
  const concurrency = 4;
  for (let i = 0; i < windows.length; i += concurrency) {
    const slice = windows.slice(i, i + concurrency);
    const parts = await Promise.all(
      slice.map(([lo, hi]) =>
        client.getLogs({ address, event, args: args as never, fromBlock: lo, toBlock: hi } as never) as Promise<Log[]>,
      ),
    );
    parts.forEach((p) => results.push(...p));
  }
  return results.sort((a, b) =>
    a.blockNumber === b.blockNumber ? Number(b.logIndex! - a.logIndex!) : Number(b.blockNumber! - a.blockNumber!),
  );
}

/** Logs from a single known block: used to find the transaction behind an on-chain record. */
export async function getLogsAtBlock({ client, address, event, args, block }: Omit<Args, "fromBlock" | "toBlock"> & { block: bigint }) {
  return (await client.getLogs({ address, event, args: args as never, fromBlock: block, toBlock: block } as never)) as Log[];
}
