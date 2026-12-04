import { CONTRACT_ERRORS } from "./language";
import { formatUnits } from "viem";

export function formatAmount(value: bigint | undefined, decimals: number, precision = 2) {
  if (value === undefined) return "0";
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
  if (!seconds) return "";
  const d = new Date(Number(seconds) * 1000);
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** A friendly day label: "Today", "Yesterday" or a date. */
export function formatDay(seconds: number | bigint | undefined) {
  if (!seconds) return "";
  const d = new Date(Number(seconds) * 1000);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

export function formatTime(seconds: number | bigint | undefined) {
  if (!seconds) return "";
  return new Date(Number(seconds) * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function formatDuration(seconds: number | bigint) {
  const s = Number(seconds);
  if (s < 60) return `${s} second${s === 1 ? "" : "s"}`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  if (m < 60) return rest ? `${m} min ${rest} sec` : `${m} min`;
  const h = Math.floor(m / 60);
  const hours = `${h} hour${h === 1 ? "" : "s"}`;
  return m % 60 ? `${hours} ${m % 60} min` : hours;
}

export function timeAgo(seconds: number | bigint | undefined, now = Date.now() / 1000) {
  if (!seconds) return "";
  const diff = Math.max(0, Math.round(now - Number(seconds)));
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
  const days = Math.floor(diff / 86400);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function percent(bps: number) {
  return bps === 10_000 ? "all" : `${(bps / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
}

/** Turn a wallet or contract error into one plain sentence. */
export function errorMessage(error: unknown): string {
  if (!error) return "";
  const e = error as { shortMessage?: string; message?: string; name?: string; cause?: unknown };
  const text = e.shortMessage ?? e.message ?? String(error);
  if (/user (rejected|denied)|rejected the request/i.test(text)) return "You cancelled this in your wallet. Nothing changed.";
  if (/insufficient funds/i.test(text)) return "You don't have enough test ETH to pay the network fee.";
  if (/failed to fetch|HTTP request failed|timed out|timeout/i.test(text)) return "We couldn't reach the network. Check your connection and try again.";
  const name = text.match(/Error: (\w+)\(/)?.[1] ?? text.match(/reverted with the following reason:\s*(.+)/i)?.[1];
  if (name && CONTRACT_ERRORS[name]) return CONTRACT_ERRORS[name];
  if (name) return "This couldn't go through. Nothing changed. Please try again.";
  return text.split("\n")[0];
}
