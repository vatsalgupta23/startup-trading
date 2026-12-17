import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { annualLimitUsd } from "@/lib/compliance";
import { usd } from "@/lib/money";
import { signIn } from "../actions";

export const dynamic = "force-dynamic";

// Demo sign-in: pick a seeded account. Replace with real auth + KYC before any launch.
export default async function LoginPage() {
  if (!env.demoLoginEnabled) {
    return (
      <div className="max-w-xl">
        <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-muted mt-2">Sign-in isn&apos;t available yet. Join the waitlist on the home page for early access.</p>
      </div>
    );
  }
  const users = await db.user.findMany({ orderBy: { createdAt: "asc" } });
  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
      <p className="text-muted mt-1 mb-6">Prototype mode: choose a demo account to see the site from their side.</p>
      <div className="space-y-3">
        {users.map((u) => {
          const limit = annualLimitUsd(u);
          return (
            <form key={u.id} action={signIn} className="card flex items-center gap-4">
              <input type="hidden" name="userId" value={u.id} />
              <div className="flex-1">
                <div className="font-medium">{u.name}</div>
                <div className="text-xs text-muted">
                  {u.role.toLowerCase()}
                  {u.role === "INVESTOR" &&
                    ` · Reg CF limit ${Number.isFinite(limit) ? `${usd(limit)}/yr` : "none (accredited)"}`}
                </div>
              </div>
              <button className="btn">Continue</button>
            </form>
          );
        })}
      </div>
    </div>
  );
}
