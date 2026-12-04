import type { Address } from "viem";
import { env } from "./env";

export type Token = {
  symbol: string;
  name: string;
  decimals: number;
  address: Address;
  /** Display precision. */
  precision: number;
};

/** Testnet assets the vault supports. They have no monetary value. */
export const tokens: Token[] = [
  env.tUSD && { symbol: "tUSD", name: "Sentra Test Dollar", decimals: 6, address: env.tUSD, precision: 2 },
  env.tETH && { symbol: "tETH", name: "Sentra Test Ether", decimals: 18, address: env.tETH, precision: 4 },
].filter(Boolean) as Token[];

export function tokenByAddress(address?: string) {
  return tokens.find((t) => t.address.toLowerCase() === address?.toLowerCase());
}

/** Reactive Omni callback proxy on Base Sepolia (dev.reactive.network/origins-and-destinations). */
export const BASE_SEPOLIA_CALLBACK_PROXY = "0x476F44b11F5C942c58f4c8E3d0300E5710743585" as const;
/** Reactive Network system contract (same on mainnet and Lasna). */
export const REACTIVE_SYSTEM_CONTRACT = "0x8888888888888888888888888888888888888888" as const;
