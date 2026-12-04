import { getAddress, isAddress, type Address } from "viem";
import deployment from "./deployment.json";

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

// Addresses come from NEXT_PUBLIC_* variables when set, otherwise from deployment.json,
// which scripts/deploy.sh (and the Deploy contracts workflow) writes and commits.
// NEXT_PUBLIC_* values must be referenced literally so Next.js can inline them.
export const env = {
  protocol: address(process.env.NEXT_PUBLIC_PROTOCOL_ADDRESS || deployment.protocol),
  protocolDeployBlock: int(process.env.NEXT_PUBLIC_PROTOCOL_DEPLOY_BLOCK || deployment.protocolDeployBlock, 0n),
  monitor: address(process.env.NEXT_PUBLIC_MONITOR_ADDRESS || deployment.monitor),
  vault: address(process.env.NEXT_PUBLIC_VAULT_ADDRESS || deployment.vault),
  vaultDeployBlock: int(process.env.NEXT_PUBLIC_VAULT_DEPLOY_BLOCK || deployment.vaultDeployBlock, 0n),
  tUSD: address(process.env.NEXT_PUBLIC_TUSD_ADDRESS || deployment.tUSD),
  tETH: address(process.env.NEXT_PUBLIC_TETH_ADDRESS || deployment.tETH),
  logBlockRange: int(process.env.NEXT_PUBLIC_LOG_BLOCK_RANGE, 9000n),
  logLookback: int(process.env.NEXT_PUBLIC_LOG_LOOKBACK_BLOCKS, 400_000n),
  devMockAccount:
    process.env.NODE_ENV !== "production" ? address(process.env.NEXT_PUBLIC_DEV_MOCK_ACCOUNT) : undefined,
};

/** True when every contract Sentra needs has a configured address. */
export const isConfigured = Boolean(env.protocol && env.monitor && env.vault && env.tUSD && env.tETH);
