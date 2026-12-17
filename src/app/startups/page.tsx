import Link from "next/link";
import { StartupCard } from "@/components/StartupCard";
import { liveStartups } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function StartupsPage({
  searchParams,
}: {
  searchParams: Promise<{ industry?: string }>;
}) {
  const { industry } = await searchParams;
  const all = await liveStartups();
  const industries = [...new Set(all.map((s) => s.industry))].sort();
  const shown = industry ? all.filter((s) => s.industry === industry) : all;

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight">Live raises</h1>
      <p className="text-muted mt-1 mb-6">Every company here passed platform review. Commitments close on each raise&apos;s deadline.</p>
      <div className="flex flex-wrap gap-2 mb-6 text-sm">
        <Link href="/startups" className={!industry ? "btn" : "btn-ghost"}>All</Link>
        {industries.map((i) => (
          <Link key={i} href={`/startups?industry=${encodeURIComponent(i)}`} className={industry === i ? "btn" : "btn-ghost"}>
            {i}
          </Link>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="text-muted">No live raises in this category yet.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((s) => (
            <StartupCard key={s.id} {...s} />
          ))}
        </div>
      )}
    </div>
  );
}
