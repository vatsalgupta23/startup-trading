// Money is stored as whole US dollars (Int) for the MVP.
export function usd(dollars: number, opts: { compact?: boolean } = {}): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: opts.compact ? "compact" : "standard",
    minimumFractionDigits: 0,
    maximumFractionDigits: opts.compact ? 1 : 0,
  }).format(dollars);
}

export function pct(fraction: number): string {
  // Fractional ownership is often tiny, so show enough precision to be non-zero.
  const p = fraction * 100;
  const digits = p >= 1 ? 2 : p >= 0.01 ? 4 : 6;
  return `${p.toFixed(digits)}%`;
}

export function parseDollars(input: FormDataEntryValue | null): number {
  const n = Number(String(input ?? "").replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && Number.isInteger(n) ? n : NaN;
}

export function shortDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
