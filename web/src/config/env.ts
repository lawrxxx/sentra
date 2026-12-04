import { getAddress, isAddress, type Address } from "viem";

function address(value: string | undefined): Address | undefined {
  return value && isAddress(value) ? getAddress(value) : undefined;
}

function int(value: string | undefined, fallback: bigint): bigint {
  if (!value) return fallback;
  try {
    return BigInt(value);
  } catch {
    return fallback;
  }
}

// NEXT_PUBLIC_* values must be referenced literally so Next.js can inline them.
export const env = {
  protocol: address(process.env.NEXT_PUBLIC_PROTOCOL_ADDRESS),
  protocolDeployBlock: int(process.env.NEXT_PUBLIC_PROTOCOL_DEPLOY_BLOCK, 0n),
  monitor: address(process.env.NEXT_PUBLIC_MONITOR_ADDRESS),
  vault: address(process.env.NEXT_PUBLIC_VAULT_ADDRESS),
  vaultDeployBlock: int(process.env.NEXT_PUBLIC_VAULT_DEPLOY_BLOCK, 0n),
  tUSD: address(process.env.NEXT_PUBLIC_TUSD_ADDRESS),
  tETH: address(process.env.NEXT_PUBLIC_TETH_ADDRESS),
  logBlockRange: int(process.env.NEXT_PUBLIC_LOG_BLOCK_RANGE, 9000n),
  logLookback: int(process.env.NEXT_PUBLIC_LOG_LOOKBACK_BLOCKS, 400_000n),
  devMockAccount:
    process.env.NODE_ENV !== "production" ? address(process.env.NEXT_PUBLIC_DEV_MOCK_ACCOUNT) : undefined,
};

/** True when every contract Sentra needs has a configured address. */
export const isConfigured = Boolean(env.protocol && env.monitor && env.vault && env.tUSD && env.tETH);
