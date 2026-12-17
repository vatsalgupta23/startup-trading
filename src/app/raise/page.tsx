import Link from "next/link";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { usd } from "@/lib/money";
import { RaiseForm } from "@/components/RaiseForm";

export const dynamic = "force-dynamic";

export default async function RaisePage() {
  const user = await currentUser();
  const mine =
    user?.role === "FOUNDER"
      ? await db.startup.findMany({ where: { founderId: user.id }, orderBy: { createdAt: "desc" } })
      : [];

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Raise from your community</h1>
        <p className="text-muted mt-1">
          Raise up to $5M a year under Regulation Crowdfunding. Every listing is reviewed before it goes live.
        </p>
      </div>

      {!user ? (
        <div className="card text-sm space-y-3">
          <p>Sign in with a founder account to submit a raise.</p>
          <Link href="/login" className="btn">Sign in</Link>
        </div>
      ) : user.role !== "FOUNDER" ? (
        <p className="card text-sm">You&apos;re signed in as {user.role.toLowerCase()}. Switch to a founder account to submit.</p>
      ) : (
        <>
          <RaiseForm />
          <section>
            <h2 className="font-semibold mb-3">Your raises</h2>
            <ul className="space-y-2">
              {mine.map((s) => (
                <li key={s.id} className="card !p-3 flex items-center gap-3 text-sm">
                  <Link href={`/startups/${s.slug}`} className="font-medium flex-1 hover:text-accent">{s.name}</Link>
                  <span className="text-muted">{usd(s.targetUsd, { compact: true })} target</span>
                  <span className="tag">{s.status.replace("_", " ").toLowerCase()}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
