import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { usd } from "@/lib/money";
import { reviewStartup } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await currentUser();
  if (user?.role !== "ADMIN") redirect("/login");

  const [pending, waitlist] = await Promise.all([
    db.startup.findMany({
      where: { status: "PENDING_REVIEW" },
      include: { founder: { select: { name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.waitlistEntry.groupBy({ by: ["role"], _count: true }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Review queue</h1>
        <p className="text-muted mt-1">
          The intermediary must have a reasonable basis to believe each issuer complies with Reg CF. Approve only after
          due diligence.
        </p>
      </div>

      <div className="flex gap-3 text-sm">
        {waitlist.map((w) => (
          <span key={w.role} className="card !p-3">
            Waitlist {w.role.toLowerCase()}s: <b>{w._count}</b>
          </span>
        ))}
      </div>

      <div className="space-y-3">
        {pending.length === 0 && <p className="text-muted">Nothing waiting for review.</p>}
        {pending.map((s) => (
          <div key={s.id} className="card flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1 min-w-0">
              <Link href={`/startups/${s.slug}`} className="font-semibold hover:text-accent">{s.name}</Link>
              <p className="text-sm text-muted">{s.tagline}</p>
              <p className="text-xs text-muted mt-1">
                {s.founder.name} · {s.industry} · target {usd(s.targetUsd, { compact: true })} · max{" "}
                {usd(s.maxUsd, { compact: true })} · valuation {usd(s.preMoneyValuationUsd, { compact: true })}
              </p>
            </div>
            <form action={reviewStartup} className="flex gap-2">
              <input type="hidden" name="startupId" value={s.id} />
              <button name="decision" value="REJECTED" className="btn-ghost">Reject</button>
              <button name="decision" value="LIVE" className="btn">Approve &amp; publish</button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}
