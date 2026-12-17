import Link from "next/link";
import { StartupCard } from "@/components/StartupCard";
import { WaitlistForm } from "@/components/WaitlistForm";
import { liveStartups } from "@/lib/queries";

export const dynamic = "force-dynamic";

const steps = [
  {
    title: "Startups apply",
    body: "Founders submit their raise. We review every company before it goes live.",
  },
  {
    title: "Invest from $100",
    body: "Buy fractional units of a crowdfunding SPV. The SPV is one line on the startup's cap table.",
  },
  {
    title: "Resell after a year",
    body: "Reg CF shares unlock after 12 months and can be listed on the resale market.",
  },
];

export default async function Home() {
  const featured = (await liveStartups()).slice(0, 3);
  return (
    <div className="space-y-16">
      <section className="pt-6 max-w-3xl">
        <span className="tag mb-4">Regulation Crowdfunding · US investors</span>
        <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-tight mt-3">
          Own a small piece of the startups you believe in.
        </h1>
        <p className="mt-4 text-lg text-muted">
          Back early companies with as little as $100, track what you own, and resell your stake once it unlocks.
        </p>
        <div className="mt-6 flex gap-3">
          <Link href="/startups" className="btn">Browse live raises</Link>
          <Link href="/raise" className="btn-ghost">Raise for your startup</Link>
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between mb-4">
          <h2 className="text-xl font-semibold">Live now</h2>
          <Link href="/startups" className="text-sm text-accent">See all →</Link>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {featured.map((s) => (
            <StartupCard key={s.id} {...s} />
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {steps.map((s, i) => (
          <div key={s.title} className="card">
            <div className="text-accent font-mono text-sm">0{i + 1}</div>
            <h3 className="font-semibold mt-1">{s.title}</h3>
            <p className="text-sm text-muted mt-1">{s.body}</p>
          </div>
        ))}
      </section>

      <section className="card max-w-2xl">
        <h2 className="text-xl font-semibold">Get early access</h2>
        <p className="text-sm text-muted mt-1 mb-4">We&apos;re onboarding investors and founders in waves.</p>
        <WaitlistForm />
      </section>
    </div>
  );
}
