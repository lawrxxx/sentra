import { baseSepolia, reactiveTestnet, unichainSepolia } from "viem/chains";

/** Where risk events happen. */
export const originChain = unichainSepolia;
/** Where Sentra's reactive monitor runs. */
export const reactiveChain = reactiveTestnet;
/** Where protected funds live. */
export const vaultChain = baseSepolia;

export const chains = [vaultChain, originChain, reactiveChain] as const;
export type SupportedChainId = (typeof chains)[number]["id"];

type NetworkInfo = {
  id: SupportedChainId;
  name: string;
  /** Plain-language role shown to users. */
  role: string;
  explorerName: string;
  explorer: string;
  nativeSymbol: string;
};

export const networks: Record<SupportedChainId, NetworkInfo> = {
  [vaultChain.id]: {
    id: vaultChain.id,
    name: "Base Sepolia",
    role: "Where your funds are kept",
    explorerName: "Basescan",
    explorer: "https://sepolia.basescan.org",
    nativeSymbol: "ETH",
  },
  [originChain.id]: {
    id: originChain.id,
    name: "Unichain Sepolia",
    role: "Where risk is detected",
    explorerName: "Uniscan",
    explorer: "https://sepolia.uniscan.xyz",
    nativeSymbol: "ETH",
  },
  [reactiveChain.id]: {
    id: reactiveChain.id,
    name: "Reactive Lasna",
    role: "Where Sentra watches and decides",
    explorerName: "Reactscan",
    explorer: "https://lasna.reactscan.net",
    nativeSymbol: "lREACT",
  },
};

export function txUrl(chainId: SupportedChainId, hash: string) {
  return `${networks[chainId].explorer}/tx/${hash}`;
}

export function addressUrl(chainId: SupportedChainId, address: string) {
  return `${networks[chainId].explorer}/address/${address}`;
}

/** Public fallbacks, used by the server-side RPC proxy when no private endpoint is configured. */
export const publicRpc: Record<SupportedChainId, string> = {
  [vaultChain.id]: "https://sepolia.base.org",
  [originChain.id]: "https://sepolia.unichain.org",
  [reactiveChain.id]: "https://lasna-rpc.rnk.dev/",
};
