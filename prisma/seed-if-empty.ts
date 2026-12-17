// Runs during the Vercel build, after migrations. Fills an EMPTY database with the demo data
// when the demo is switched on (ENABLE_DEMO_LOGIN=true). It never deletes or overwrites rows,
// so it is safe to run on every deploy.
import { Prisma, PrismaClient } from "@prisma/client";
import { createDemoData } from "./demo-data";

const db = new PrismaClient();

async function main() {
  if (process.env.ENABLE_DEMO_LOGIN !== "true") {
    console.log("Demo data: skipped (ENABLE_DEMO_LOGIN is not true).");
    return;
  }
  if ((await db.user.count()) > 0) {
    console.log("Demo data: skipped (database already has users).");
    return;
  }
  try {
    const emails = await db.$transaction((tx) => createDemoData(tx), { timeout: 30_000 });
    console.log(`Demo data: added ${emails.length} demo users.`);
  } catch (e) {
    // Another deploy seeded at the same moment: the unique email constraint rolled this one back.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      console.log("Demo data: skipped (seeded concurrently by another deploy).");
      return;
    }
    throw e;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
