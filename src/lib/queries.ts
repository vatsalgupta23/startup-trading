import "server-only";
import { db } from "./db";

/** Sum of an investor's active Reg CF commitments over the last 12 months. */
export async function investedLast12MonthsUsd(userId: string) {
  const since = new Date(Date.now() - 365 * 86400_000);
  const agg = await db.investment.aggregate({
    where: { userId, status: { not: "CANCELLED" }, createdAt: { gte: since } },
    _sum: { amountUsd: true },
  });
  return agg._sum.amountUsd ?? 0;
}

/** Live offerings with the amount raised so far. */
export async function liveStartups() {
  const startups = await db.startup.findMany({
    where: { status: "LIVE" },
    orderBy: { closesAt: "asc" },
    include: { investments: { where: { status: { not: "CANCELLED" } }, select: { amountUsd: true, userId: true } } },
  });
  return startups.map(({ investments, ...s }) => ({
    ...s,
    raised: investments.reduce((sum, i) => sum + i.amountUsd, 0),
    investorCount: new Set(investments.map((i) => i.userId)).size,
  }));
}
