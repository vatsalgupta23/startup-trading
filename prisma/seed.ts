import { PrismaClient } from "@prisma/client";
import { createDemoData } from "./demo-data";

const db = new PrismaClient();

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

  const emails = await createDemoData(db);
  console.log(`Seeded users: ${emails.join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
