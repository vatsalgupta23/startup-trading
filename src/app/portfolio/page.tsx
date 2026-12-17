import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { investedLast12MonthsUsd } from "@/lib/queries";
import { annualLimitUsd, canCancel, ownershipFraction, resaleEligibleAt } from "@/lib/compliance";
import { pct, shortDate, usd } from "@/lib/money";
import { cancelInvestment } from "../actions";

export const dynamic = "force-dynamic";

export default async function PortfolioPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "INVESTOR") redirect("/");

  const [investments, used] = await Promise.all([
    db.investment.findMany({
      where: { userId: user.id },
      include: { startup: true },
      orderBy: { createdAt: "desc" },
    }),
    investedLast12MonthsUsd(user.id),
  ]);
  const active = investments.filter((i) => i.status !== "CANCELLED");
  const total = active.reduce((s, i) => s + i.amountUsd, 0);
  const limit = annualLimitUsd(user);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Your portfolio</h1>
        <p className="text-muted mt-1">Values are shown at cost. Startup shares are not priced daily.</p>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="card">
          <div className="text-sm text-muted">Total invested</div>
          <div className="text-2xl font-semibold mt-1">{usd(total)}</div>
        </div>
        <div className="card">
          <div className="text-sm text-muted">Companies</div>
          <div className="text-2xl font-semibold mt-1">{new Set(active.map((i) => i.startupId)).size}</div>
        </div>
        <div className="card">
          <div className="text-sm text-muted">Reg CF room (12 months)</div>
          <div className="text-2xl font-semibold mt-1">
            {Number.isFinite(limit) ? usd(Math.max(0, limit - used)) : "Unlimited"}
          </div>
          <div className="text-xs text-muted mt-1">
            {Number.isFinite(limit) ? `${usd(used)} of ${usd(limit)} used` : "Accredited investor"}
          </div>
        </div>
      </section>

      <section className="card !p-0 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr className="border-b border-line">
              <th className="p-3 font-medium">Company</th>
              <th className="p-3 font-medium text-right">Invested</th>
              <th className="p-3 font-medium text-right">Ownership</th>
              <th className="p-3 font-medium">Status</th>
              <th className="p-3 font-medium">Resellable from</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {investments.map((inv) => {
              const cancellable = inv.status === "COMMITTED" && canCancel(inv.startup.closesAt);
              return (
                <tr key={inv.id} className={`border-b border-line last:border-0 ${inv.status === "CANCELLED" ? "opacity-50" : ""}`}>
                  <td className="p-3">
                    <Link href={`/startups/${inv.startup.slug}`} className="font-medium hover:text-accent">
                      {inv.startup.name}
                    </Link>
                    <div className="text-xs text-muted">via {inv.startup.spvName}</div>
                  </td>
                  <td className="p-3 text-right">{usd(inv.amountUsd)}</td>
                  <td className="p-3 text-right font-mono">{pct(ownershipFraction(inv.amountUsd, inv.startup))}</td>
                  <td className="p-3">
                    <span className="tag">{inv.status.toLowerCase()}</span>
                  </td>
                  <td className="p-3 text-muted">
                    {inv.status === "CANCELLED" ? "—" : shortDate(resaleEligibleAt(inv.startup.closesAt))}
                  </td>
                  <td className="p-3 text-right">
                    {cancellable && (
                      <form action={cancelInvestment}>
                        <input type="hidden" name="investmentId" value={inv.id} />
                        <button className="btn-ghost text-xs">Cancel</button>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
            {investments.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-muted">
                  No investments yet. <Link href="/startups" className="text-accent">Browse live raises</Link>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
