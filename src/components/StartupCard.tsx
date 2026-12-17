import Link from "next/link";
import { usd } from "@/lib/money";
import { ProgressBar } from "./ProgressBar";

type Props = {
  slug: string;
  name: string;
  tagline: string;
  industry: string;
  location: string;
  raised: number;
  targetUsd: number;
  maxUsd: number;
  investorCount: number;
  closesAt: Date;
  preMoneyValuationUsd: number;
};

export function StartupCard(s: Props) {
  const daysLeft = Math.max(0, Math.ceil((s.closesAt.getTime() - Date.now()) / 86400_000));
  return (
    <Link href={`/startups/${s.slug}`} className="card block hover:border-accent transition-colors">
      <div className="flex items-center gap-2 mb-2">
        <span className="tag">{s.industry}</span>
        <span className="text-xs text-muted">{s.location}</span>
      </div>
      <h3 className="font-semibold text-lg">{s.name}</h3>
      <p className="text-sm text-muted mb-4 min-h-10">{s.tagline}</p>
      <ProgressBar raised={s.raised} target={s.targetUsd} max={s.maxUsd} />
      <div className="mt-3 grid grid-cols-3 text-xs text-muted">
        <span>
          <b className="text-foreground">{s.investorCount}</b> investor{s.investorCount === 1 ? "" : "s"}
        </span>
        <span>
          <b className="text-foreground">{usd(s.preMoneyValuationUsd, { compact: true })}</b> valuation
        </span>
        <span className="text-right">
          <b className="text-foreground">{daysLeft}</b> day{daysLeft === 1 ? "" : "s"} left
        </span>
      </div>
    </Link>
  );
}
