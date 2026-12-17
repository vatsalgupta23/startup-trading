import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const days = (n: number) => new Date(Date.now() + n * 86400_000);

// The seed wipes every table. Only allow it against a local database unless explicitly confirmed,
// so a stray `npm run db:seed` with production credentials can't destroy real data.
function assertSafeTarget() {
  const url = process.env.NEON_DATABASE_URL ?? "";
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error("NEON_DATABASE_URL is missing or invalid.");
  }
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host);
  if (!local && process.env.SEED_CONFIRM_RESET !== host) {
    throw new Error(
      `Refusing to wipe and seed the remote database at "${host}". ` +
        `If you really mean it, set SEED_CONFIRM_RESET=${host} and run again.`,
    );
  }
}

async function main() {
  assertSafeTarget();
  await db.investment.deleteMany();
  await db.startup.deleteMany();
  await db.waitlistEntry.deleteMany();
  await db.user.deleteMany();

  const admin = await db.user.create({
    data: { name: "Platform Admin", email: "admin@example.test", role: "ADMIN" },
  });
  const maya = await db.user.create({
    data: { name: "Maya (founder)", email: "maya@example.test", role: "FOUNDER" },
  });
  const sam = await db.user.create({
    data: {
      name: "Sam (non-accredited investor)",
      email: "sam@example.test",
      annualIncomeUsd: 68_000,
      netWorthUsd: 40_000,
    },
  });
  const priya = await db.user.create({
    data: {
      name: "Priya (accredited investor)",
      email: "priya@example.test",
      accredited: true,
      annualIncomeUsd: 310_000,
      netWorthUsd: 1_400_000,
    },
  });

  const base = { founderId: maya.id, offeringType: "REG_CF" };
  const startups = await Promise.all([
    db.startup.create({
      data: {
        ...base,
        slug: "greenloop",
        name: "GreenLoop",
        tagline: "Reusable packaging as a service for local restaurants",
        description:
          "GreenLoop replaces single-use takeout containers with tracked, reusable ones. Restaurants pay per use; customers return containers to drop points across the city.",
        industry: "Climate",
        location: "Austin, TX",
        status: "LIVE",
        spvName: "GreenLoop Crowd SPV, LLC",
        targetUsd: 150_000,
        maxUsd: 500_000,
        preMoneyValuationUsd: 6_000_000,
        closesAt: days(24),
      },
    }),
    db.startup.create({
      data: {
        ...base,
        slug: "tutorly",
        name: "Tutorly",
        tagline: "AI study partner that adapts to how each student learns",
        description:
          "Tutorly pairs students with an adaptive study plan and live peer tutors. Already used by 40 schools in a paid pilot.",
        industry: "Education",
        location: "Chicago, IL",
        status: "LIVE",
        spvName: "Tutorly Crowd SPV, LLC",
        targetUsd: 250_000,
        maxUsd: 1_000_000,
        preMoneyValuationUsd: 12_000_000,
        closesAt: days(41),
      },
    }),
    db.startup.create({
      data: {
        ...base,
        slug: "brewhaus",
        name: "BrewHaus Collective",
        tagline: "Community-owned craft brewery and taproom",
        description:
          "A neighborhood brewery raising from its own customers to open a second taproom.",
        industry: "Food & Beverage",
        location: "Portland, OR",
        status: "LIVE",
        spvName: "BrewHaus Crowd SPV, LLC",
        targetUsd: 100_000,
        maxUsd: 300_000,
        preMoneyValuationUsd: 2_500_000,
        closesAt: days(1), // inside the 48h cancellation cutoff
      },
    }),
    db.startup.create({
      data: {
        ...base,
        slug: "medikit",
        name: "MediKit",
        tagline: "At-home lab tests with results in 24 hours",
        description: "Pending review: submitted by a founder and waiting for platform due diligence.",
        industry: "Health",
        location: "Denver, CO",
        status: "PENDING_REVIEW",
        spvName: "MediKit Crowd SPV, LLC",
        targetUsd: 200_000,
        maxUsd: 750_000,
        preMoneyValuationUsd: 8_000_000,
        closesAt: days(60),
      },
    }),
  ]);

  const [greenloop, tutorly, brewhaus] = startups;
  await db.investment.createMany({
    data: [
      { userId: sam.id, startupId: greenloop.id, amountUsd: 500 },
      { userId: priya.id, startupId: greenloop.id, amountUsd: 25_000 },
      { userId: priya.id, startupId: tutorly.id, amountUsd: 40_000 },
      { userId: sam.id, startupId: brewhaus.id, amountUsd: 250 },
      { userId: priya.id, startupId: brewhaus.id, amountUsd: 61_000 },
    ],
  });

  console.log(`Seeded users: ${[admin, maya, sam, priya].map((u) => u.email).join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
