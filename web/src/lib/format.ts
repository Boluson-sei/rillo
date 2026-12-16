import { USDC } from "./config";

const UNIT = 10n ** BigInt(USDC.decimals);

/** 7-decimal USDC units → "1,234.50" (always 2+ decimals, trims beyond cents unless needed). */
export function usdc(units: bigint | number | string, opts: { exact?: boolean } = {}): string {
  const v = BigInt(units);
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const whole = abs / UNIT;
  const frac = (abs % UNIT).toString().padStart(USDC.decimals, "0");
  let f = opts.exact ? frac.replace(/0+$/, "") : frac.slice(0, 2);
  if (f.length < 2) f = f.padEnd(2, "0");
  return `${neg ? "-" : ""}${whole.toLocaleString("en-US")}.${f}`;
}

/** "12.5" → 125000000n. Throws on bad input. */
export function toUnits(amount: string): bigint {
  const s = amount.trim();
  if (!/^\d+(\.\d{0,7})?$/.test(s)) throw new Error("Enter an amount like 25 or 12.50");
  const [w, f = ""] = s.split(".");
  return BigInt(w) * UNIT + BigInt(f.padEnd(USDC.decimals, "0"));
}

export function short(addr: string, n = 4): string {
  if (!addr || addr.length <= n * 2 + 1) return addr;
  return `${addr.slice(0, n)}…${addr.slice(-n)}`;
}

export function ago(unixSeconds: number): string {
  const d = Date.now() / 1000 - unixSeconds;
  if (d < 60) return "just now";
  if (d < 3600) return `${Math.floor(d / 60)} min ago`;
  if (d < 86400) return `${Math.floor(d / 3600)} h ago`;
  return new Date(unixSeconds * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export const KIND_LABEL: Record<number, string> = {
  0: "Product",
  1: "Tip jar",
  2: "Invoice",
};
