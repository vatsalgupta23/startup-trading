import { usd } from "@/lib/money";

/** Raised vs. target (marker) vs. maximum (full bar width). */
export function ProgressBar({ raised, target, max }: { raised: number; target: number; max: number }) {
  const fill = Math.min(100, (raised / max) * 100);
  const marker = (target / max) * 100;
  return (
    <div>
      <div className="flex justify-between text-sm mb-1.5">
        <span>
          <b>{usd(raised)}</b> <span className="text-muted">raised</span>
        </span>
        <span className="text-muted">{Math.round((raised / target) * 100)}% of target</span>
      </div>
      <div className="relative h-2 rounded-full bg-line" aria-hidden>
        <div className="h-2 rounded-full bg-accent" style={{ width: `${fill}%` }} />
        <div className="absolute -top-1 h-4 w-0.5 bg-foreground/60" style={{ left: `${marker}%` }} />
      </div>
      <div className="flex justify-between text-xs text-muted mt-1">
        <span>Target {usd(target, { compact: true })}</span>
        <span>Max {usd(max, { compact: true })}</span>
      </div>
    </div>
  );
}
