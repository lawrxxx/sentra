import { createPublicClient, http, type PublicClient } from "viem";
import { chains, originChain, reactiveChain, vaultChain, type SupportedChainId } from "@/config/chains";

export function rpcUrl(chainId: number) {
  const origin = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
  return `${origin}/api/rpc/${chainId}`;
}

const cache = new Map<number, PublicClient>();

/** Read-only client for one of Sentra's networks, routed through the app's RPC proxy. */
export function client(chainId: SupportedChainId): PublicClient {
  let c = cache.get(chainId);
  if (!c) {
    const chain = chains.find((x) => x.id === chainId)!;
    c = createPublicClient({ chain, transport: http(rpcUrl(chainId), { batch: { batchSize: 20, wait: 16 }, retryCount: 4, retryDelay: 500 }) }) as PublicClient;
    cache.set(chainId, c);
  }
  return c;
}

export const vaultClient = () => client(vaultChain.id);
export const originClient = () => client(originChain.id);
export const reactiveClient = () => client(reactiveChain.id);
