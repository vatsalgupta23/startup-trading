import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { investedLast12MonthsUsd } from "@/lib/queries";
import { annualLimitUsd, canCancel, ownershipFraction, postMoneyUsd } from "@/lib/compliance";
import { pct, shortDate, usd } from "@/lib/money";
import { ProgressBar } from "@/components/ProgressBar";
import { InvestForm } from "@/components/InvestForm";

export const dynamic = "force-dynamic";

export default async function StartupPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [startup, user] = await Promise.all([
    db.startup.findUnique({
      where: { slug },
      include: {
        founder: { select: { name: true } },
        investments: {
          where: { status: { not: "CANCELLED" } },
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    currentUser(),
  ]);
  if (!startup) notFound();
  // Unreviewed listings are visible only to their founder and admins.
  if (startup.status !== "LIVE" && user?.role !== "ADMIN" && user?.id !== startup.founderId) notFound();

  const raised = startup.investments.reduce((sum, i) => sum + i.amountUsd, 0);
  const postMoney = postMoneyUsd(startup);
  const spvStake = ownershipFraction(raised, startup);

  // SPV holder register: one row per investor (an investor may commit more than once).
  const holders = new Map<string, { label: string; amount: number }>();
  startup.investments.forEach((inv) => {
    const h = holders.get(inv.userId) ?? {
      label: inv.userId === user?.id ? "You" : `Investor #${holders.size + 1}`,
      amount: 0,
    };
    h.amount += inv.amountUsd;
    holders.set(inv.userId, h);
  });

  let remainingLimit: number | null = null;
  if (user?.role === "INVESTOR") {
    const limit = annualLimitUsd(user);
    remainingLimit = Number.isFinite(limit) ? Math.max(0, limit - (await investedLast12MonthsUsd(user.id))) : null;
  }
  const open = startup.status === "LIVE" && canCancel(startup.closesAt);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-8 min-w-0">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="tag">{startup.industry}</span>
            <span className="text-sm text-muted">{startup.location}</span>
            {startup.status !== "LIVE" && <span className="tag">{startup.status.replace("_", " ")}</span>}
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">{startup.name}</h1>
          <p className="text-lg text-muted mt-1">{startup.tagline}</p>
        </div>

        <ProgressBar raised={raised} target={startup.targetUsd} max={startup.maxUsd} />

        <section>
          <h2 className="font-semibold mb-2">About</h2>
          <p className="text-muted leading-relaxed">{startup.description}</p>
          <p className="text-sm text-muted mt-2">Founder: {startup.founder.name}</p>
        </section>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            ["Pre-money valuation", usd(startup.preMoneyValuationUsd, { compact: true })],
            ["Post-money (at max)", usd(postMoney, { compact: true })],
            ["Security", "SPV units"],
            ["Closes", shortDate(startup.closesAt)],
          ].map(([k, v]) => (
            <div key={k} className="card !p-3">
              <div className="text-xs text-muted">{k}</div>
              <div className="font-semibold mt-0.5">{v}</div>
            </div>
          ))}
        </section>

        <section>
          <h2 className="font-semibold mb-1">Cap table entry</h2>
          <p className="text-sm text-muted mb-3">
            All crowd investors hold units of one SPV. On {startup.name}&apos;s cap table the SPV appears as a single
            shareholder; inside the SPV, each investor owns a fraction.
          </p>
          <div className="card !p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted">
                <tr className="border-b border-line">
                  <th className="p-3 font-medium">Holder</th>
                  <th className="p-3 font-medium text-right">Invested</th>
                  <th className="p-3 font-medium text-right">Share of SPV</th>
                  <th className="p-3 font-medium text-right">Share of company</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-line font-semibold bg-accent-soft/50">
                  <td className="p-3">{startup.spvName}</td>
                  <td className="p-3 text-right">{usd(raised)}</td>
                  <td className="p-3 text-right">100%</td>
                  <td className="p-3 text-right font-mono">{pct(spvStake)}</td>
                </tr>
                {[...holders.values()].map((h) => (
                  <tr key={h.label} className="border-b border-line last:border-0">
                    <td className="p-3 pl-7 text-muted">↳ {h.label}</td>
                    <td className="p-3 text-right">{usd(h.amount)}</td>
                    <td className="p-3 text-right font-mono">{pct(raised ? h.amount / raised : 0)}</td>
                    <td className="p-3 text-right font-mono">{pct(ownershipFraction(h.amount, startup))}</td>
                  </tr>
                ))}
                {holders.size === 0 && (
                  <tr>
                    <td className="p-3 text-muted" colSpan={4}>No commitments yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-6 h-fit card">
        <h2 className="font-semibold mb-4">Invest in {startup.name}</h2>
        {!open ? (
          <p className="text-sm text-muted">
            {startup.status === "LIVE"
              ? "This raise closes within 48 hours and is no longer accepting new commitments."
              : "This raise is not open for investment."}
          </p>
        ) : !user ? (
          <div className="space-y-3 text-sm">
            <p className="text-muted">Sign in as an investor to commit.</p>
            <Link href="/login" className="btn w-full">Sign in</Link>
          </div>
        ) : user.role !== "INVESTOR" ? (
          <p className="text-sm text-muted">Switch to an investor account to invest.</p>
        ) : (
          <InvestForm
            startupId={startup.id}
            minInvestmentUsd={startup.minInvestmentUsd}
            postMoneyUsd={postMoney}
            remainingLimitUsd={remainingLimit}
          />
        )}
      </aside>
    </div>
  );
}
