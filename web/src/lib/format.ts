import { formatUnits } from "viem";

export function formatAmount(value: bigint | undefined, decimals: number, precision = 2) {
  if (value === undefined) return "—";
  const n = Number(formatUnits(value, decimals));
  return n.toLocaleString("en-US", { minimumFractionDigits: precision, maximumFractionDigits: precision });
}

export function shortAddress(address?: string) {
  if (!address) return "";
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function shortHash(hash?: string) {
  if (!hash) return "";
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

export function formatDate(seconds: number | bigint | undefined) {
  if (!seconds) return "—";
  const d = new Date(Number(seconds) * 1000);
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function formatDuration(seconds: number | bigint) {
  const s = Number(seconds);
  if (s < 60) return `${s} second${s === 1 ? "" : "s"}`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  if (m < 60) return rest ? `${m} min ${rest} s` : `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min`;
}

export function timeAgo(seconds: number | bigint | undefined, now = Date.now() / 1000) {
  if (!seconds) return "";
  const diff = Math.max(0, Math.round(now - Number(seconds)));
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  return `${Math.floor(diff / 86400)} d ago`;
}

export function percent(bps: number) {
  return bps === 10_000 ? "all" : `${(bps / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
}

/** Turn a viem / wallet error into one plain sentence. */
export function errorMessage(error: unknown): string {
  if (!error) return "";
  const e = error as { shortMessage?: string; message?: string; name?: string; cause?: unknown };
  const text = e.shortMessage ?? e.message ?? String(error);
  if (/user (rejected|denied)/i.test(text)) return "You cancelled the request in your wallet.";
  if (/insufficient funds/i.test(text)) return "Your wallet does not have enough test ETH to pay the network fee.";
  const custom = text.match(/reverted with the following reason:\s*(.+)/i) ?? text.match(/Error: (\w+)\(/);
  if (custom) return `The contract refused this: ${custom[1]}.`;
  return text.split("\n")[0];
}
