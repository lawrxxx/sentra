import { createConfig, http } from "wagmi";
import { injected, mock } from "wagmi/connectors";
import { chains, originChain, reactiveChain, vaultChain } from "@/config/chains";
import { env } from "@/config/env";
import { rpcUrl } from "@/lib/clients";

export function makeWagmiConfig() {
  // In local development with a mock account, route the mock wallet through the app's RPC proxy
  // (which points at local nodes). Real wallets keep the public RPC URLs, which they need to add networks.
  const devChains = env.devMockAccount
    ? (chains.map((c) => ({ ...c, rpcUrls: { default: { http: [rpcUrl(c.id)] } } })) as unknown as typeof chains)
    : chains;

  return createConfig({
    chains: devChains,
    ssr: true,
    multiInjectedProviderDiscovery: true,
    connectors: env.devMockAccount
      ? [mock({ accounts: [env.devMockAccount], features: { defaultConnected: false, reconnect: true } })]
      : [injected()],
    transports: {
      [vaultChain.id]: http(rpcUrl(vaultChain.id)),
      [originChain.id]: http(rpcUrl(originChain.id)),
      [reactiveChain.id]: http(rpcUrl(reactiveChain.id)),
    },
  });
}

declare module "wagmi" {
  interface Register {
    config: ReturnType<typeof makeWagmiConfig>;
  }
}
