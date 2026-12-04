import type { AbiEvent, Address, Log, PublicClient } from "viem";
import { env } from "@/config/env";

type Args = {
  client: PublicClient;
  address: Address;
  event: AbiEvent;
  args?: Record<string, unknown>;
  fromBlock: bigint;
  toBlock?: bigint;
  /** Blocks per request. Defaults to NEXT_PUBLIC_LOG_BLOCK_RANGE. */
  step?: bigint;
};

/**
 * eth_getLogs in fixed-size windows, newest first, so public RPC range limits are respected.
 * With a known starting block (such as a contract's deploy block) everything from there is scanned. Only when the
 * start is unknown (0) is the scan capped at NEXT_PUBLIC_LOG_LOOKBACK_BLOCKS. A block count is not a duration: on
 * Base Sepolia (0.2 s blocks) 400,000 blocks is about 22 hours, so it must never stand in for "recent history".
 */
export async function getLogsChunked({ client, address, event, args, fromBlock, toBlock, step: stepArg }: Args): Promise<Log[]> {
  const latest = toBlock ?? (await client.getBlockNumber());
  const floor = fromBlock > 0n ? 0n : latest > env.logLookback ? latest - env.logLookback : 0n;
  const start = fromBlock > floor ? fromBlock : floor;
  if (start > latest) return [];
  const step = stepArg ?? env.logBlockRange;
  const windows: [bigint, bigint][] = [];
  for (let hi = latest; hi >= start; hi -= step) {
    const lo = hi - step + 1n > start ? hi - step + 1n : start;
    windows.push([lo, hi]);
    if (lo === start) break;
  }
  const results: Log[] = [];
  const concurrency = 4;
  const fetchWindow = async (lo: bigint, hi: bigint): Promise<Log[]> => {
    try {
      return (await client.getLogs({ address, event, args: args as never, fromBlock: lo, toBlock: hi } as never)) as Log[];
    } catch (e) {
      // Some RPCs cap the block range and say by how much ("limited to a 200 range", "greater than 1000 max").
      // Split the window to fit, within reason, instead of failing the whole history.
      const limit = rangeLimit(e);
      if (!limit || limit >= hi - lo + 1n || (hi - lo + 1n) / limit > MAX_SPLIT) throw e;
      const parts: Log[] = [];
      for (let a = lo; a <= hi; a += limit) {
        const b = a + limit - 1n > hi ? hi : a + limit - 1n;
        parts.push(...((await client.getLogs({ address, event, args: args as never, fromBlock: a, toBlock: b } as never)) as Log[]));
      }
      return parts;
    }
  };
  for (let i = 0; i < windows.length; i += concurrency) {
    const slice = windows.slice(i, i + concurrency);
    const parts = await Promise.all(slice.map(([lo, hi]) => fetchWindow(lo, hi)));
    parts.forEach((p) => results.push(...p));
  }
  return results.sort((a, b) =>
    a.blockNumber === b.blockNumber ? Number(b.logIndex! - a.logIndex!) : Number(b.blockNumber! - a.blockNumber!),
  );
}

const MAX_SPLIT = 50n;

function rangeLimit(e: unknown): bigint | undefined {
  const text = String((e as { details?: string; message?: string })?.details ?? "") + " " + String((e as Error)?.message ?? e);
  const m = text.match(/limited to an? (\d+)|greater than (\d+) max|ranges over (\d+)|max(?:imum)? (?:block )?range (?:of |is )?(\d+)/i);
  const n = m && (m[1] ?? m[2] ?? m[3] ?? m[4]);
  return n ? BigInt(n) : undefined;
}

/** Logs from a single known block: used to find the transaction behind an on-chain record. */
export async function getLogsAtBlock({ client, address, event, args, block }: Omit<Args, "fromBlock" | "toBlock"> & { block: bigint }) {
  return (await client.getLogs({ address, event, args: args as never, fromBlock: block, toBlock: block } as never)) as Log[];
}
