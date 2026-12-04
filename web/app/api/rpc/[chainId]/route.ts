import { NextResponse } from "next/server";
import { publicRpc, type SupportedChainId } from "@/config/chains";

// Read-only JSON-RPC proxy. It keeps provider API keys on the server and avoids
// browser CORS limits on testnet endpoints. Wallet transactions never pass through it:
// they are signed and sent by the user's wallet.

// Upstreams in order of preference. sepolia.base.org limits eth_getLogs to 200 blocks and 25 requests a second,
// which the activity history can't work within, so reads default to a public endpoint that allows wider ranges and
// fall back to the official one if it is unreachable.
const upstream: Record<string, string[]> = {
  "1301": [process.env.RPC_UNICHAIN_SEPOLIA || publicRpc[1301 as SupportedChainId]],
  "5318007": [process.env.RPC_REACTIVE_LASNA || publicRpc[5318007 as SupportedChainId]],
  "84532": process.env.RPC_BASE_SEPOLIA
    ? [process.env.RPC_BASE_SEPOLIA]
    : ["https://base-sepolia-rpc.publicnode.com", publicRpc[84532 as SupportedChainId]],
};

const READ_METHODS = new Set([
  "eth_chainId",
  "eth_blockNumber",
  "eth_call",
  "eth_getLogs",
  "eth_getBalance",
  "eth_getBlockByNumber",
  "eth_getTransactionReceipt",
  "eth_getTransactionByHash",
  "eth_getCode",
  "eth_estimateGas",
  "eth_gasPrice",
  "eth_maxPriorityFeePerGas",
  "eth_feeHistory",
  "eth_getTransactionCount",
  "net_version",
]);

// Only for local development against an unlocked local node (see .env.example).
const LOCAL_SIGNING =
  process.env.NODE_ENV !== "production" && process.env.DEV_ALLOW_LOCAL_SIGNING === "1";
const LOCAL_METHODS = new Set(["eth_sendTransaction", "eth_accounts"]);

type RpcRequest = { jsonrpc?: string; id?: unknown; method?: string; params?: unknown };

function allowed(req: RpcRequest) {
  if (typeof req?.method !== "string") return false;
  return READ_METHODS.has(req.method) || (LOCAL_SIGNING && LOCAL_METHODS.has(req.method));
}

export async function POST(request: Request, ctx: { params: Promise<{ chainId: string }> }) {
  const { chainId } = await ctx.params;
  const urls = upstream[chainId];
  if (!urls) return NextResponse.json({ error: "Unsupported network" }, { status: 404 });

  let body: RpcRequest | RpcRequest[];
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const list = Array.isArray(body) ? body : [body];
  if (list.length === 0 || list.length > 100) {
    return NextResponse.json({ error: "Batch size must be between 1 and 100" }, { status: 400 });
  }
  const blocked = list.find((r) => !allowed(r));
  if (blocked) {
    return NextResponse.json(
      { jsonrpc: "2.0", id: blocked?.id ?? null, error: { code: -32601, message: "Method not allowed" } },
      { status: 403 },
    );
  }

  for (const url of urls) {
    try {
      // Public testnet RPCs rate-limit bursts (HTTP 429). Every visitor's reads come through this one route, so
      // back off and retry here rather than surfacing a transient limit as an error in the app.
      let res: Response;
      for (let attempt = 0; ; attempt++) {
        res = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          cache: "no-store",
        });
        if ((res.status !== 429 && res.status !== 503) || attempt === 3) break;
        await res.body?.cancel();
        await new Promise((r) => setTimeout(r, 300 * 2 ** attempt + Math.random() * 200));
      }
      if (res.status >= 500 && url !== urls[urls.length - 1]) continue;
      const text = await res.text();
      return new NextResponse(text, {
        status: res.status,
        headers: { "content-type": res.headers.get("content-type") ?? "application/json" },
      });
    } catch {
      // unreachable: try the next upstream
    }
  }
  return NextResponse.json({ error: "Network unreachable" }, { status: 502 });
}
