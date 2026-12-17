"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { clearSession, currentUser, setSession } from "@/lib/session";
import { annualLimitUsd, canCancel, REG_CF } from "@/lib/compliance";
import { usd } from "@/lib/money";
import { allow } from "@/lib/rate-limit";
import * as v from "@/lib/validation";

export type FormState = { error?: string; ok?: string };

const MINUTE = 60_000;
const TOO_MANY: FormState = { error: "Too many attempts. Please wait a minute and try again." };

class UserFacingError extends Error {}

/**
 * Postgres aborts one of two conflicting serializable transactions (Prisma error P2034).
 * That's the protection working; retry a few times so the user doesn't see a spurious error.
 */
async function withSerializationRetry<T>(run: () => Promise<T>, attempts = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await run();
    } catch (e) {
      const conflict = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034";
      if (!conflict || i >= attempts) throw e;
      await new Promise((r) => setTimeout(r, 20 * i + Math.random() * 30));
    }
  }
}

export async function signIn(formData: FormData) {
  if (!env.demoLoginEnabled) redirect("/login");
  if (!(await allow("signin", 10, MINUTE))) redirect("/login");
  const id = v.id(formData, "userId");
  const user = id ? await db.user.findUnique({ where: { id } }) : null;
  if (!user) redirect("/login");
  await setSession(user.id);
  redirect(user.role === "ADMIN" ? "/admin" : user.role === "FOUNDER" ? "/raise" : "/startups");
}

export async function signOut() {
  await clearSession();
  redirect("/");
}

export async function invest(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { error: "Sign in to invest." };
  if (user.role !== "INVESTOR") return { error: "Only investor accounts can invest." };
  if (!(await allow("invest", 10, MINUTE, user.id))) return TOO_MANY;

  const startupId = v.id(formData, "startupId");
  const amount = v.dollars(formData, "amount", REG_CF.issuerMaxPer12MonthsUsd);
  if (!startupId) return { error: "This offering is not open." };
  if (amount === null) return { error: "Enter a whole-dollar amount." };
  if (formData.get("riskAck") !== "on") {
    return { error: "Please confirm you understand the risks before investing." };
  }

  try {
    // Re-check every limit inside a serializable transaction so two simultaneous commitments
    // can't both squeeze past the round maximum or the investor's annual limit.
    const startup = await withSerializationRetry(() => db.$transaction(
      async (tx) => {
        const startup = await tx.startup.findUnique({ where: { id: startupId } });
        if (!startup || startup.status !== "LIVE") throw new UserFacingError("This offering is not open.");
        if (!canCancel(startup.closesAt)) {
          throw new UserFacingError("This offering closes within 48 hours and no longer accepts commitments.");
        }
        if (amount < startup.minInvestmentUsd) {
          throw new UserFacingError(`Minimum investment is ${usd(startup.minInvestmentUsd)}.`);
        }

        const raised = await tx.investment.aggregate({
          where: { startupId, status: { not: "CANCELLED" } },
          _sum: { amountUsd: true },
        });
        const remaining = startup.maxUsd - (raised._sum.amountUsd ?? 0);
        if (amount > remaining) {
          throw new UserFacingError(`Only ${usd(Math.max(0, remaining))} of allocation is left in this round.`);
        }

        const limit = annualLimitUsd(user);
        const used = await tx.investment.aggregate({
          where: {
            userId: user.id,
            status: { not: "CANCELLED" },
            createdAt: { gte: new Date(Date.now() - 365 * 86400_000) },
          },
          _sum: { amountUsd: true },
        });
        const usedUsd = used._sum.amountUsd ?? 0;
        if (usedUsd + amount > limit) {
          throw new UserFacingError(
            `Reg CF limits you to ${usd(limit)} across all offerings in 12 months. You have ${usd(
              Math.max(0, limit - usedUsd),
            )} left.`,
          );
        }

        // TODO(partner): hand off to the registered funding portal / broker-dealer and escrow agent here.
        await tx.investment.create({ data: { userId: user.id, startupId, amountUsd: amount } });
        return startup;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 10_000 },
    ));

    revalidatePath(`/startups/${startup.slug}`);
    revalidatePath("/portfolio");
    return { ok: `Committed ${usd(amount)} to ${startup.name}. Funds are held in escrow until close.` };
  } catch (e) {
    if (e instanceof UserFacingError) return { error: e.message };
    console.error("invest failed", e);
    return { error: "Something went wrong. Please try again." };
  }
}

export async function cancelInvestment(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!(await allow("cancel", 20, MINUTE, user.id))) return;
  const investmentId = v.id(formData, "investmentId");
  if (!investmentId) return;
  const inv = await db.investment.findUnique({ where: { id: investmentId }, include: { startup: true } });
  // Authorization: only the owner can cancel, and only while the window is open.
  if (!inv || inv.userId !== user.id || inv.status !== "COMMITTED") return;
  if (!canCancel(inv.startup.closesAt)) return;
  await db.investment.updateMany({
    where: { id: inv.id, userId: user.id, status: "COMMITTED" },
    data: { status: "CANCELLED" },
  });
  revalidatePath("/portfolio");
  revalidatePath(`/startups/${inv.startup.slug}`);
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

export async function submitStartup(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { error: "Sign in as a founder to submit a raise." };
  if (user.role !== "FOUNDER") return { error: "Only founder accounts can submit a raise." };
  if (!(await allow("submit", 5, 10 * MINUTE, user.id))) return TOO_MANY;

  const name = v.text(formData, "name");
  const tagline = v.text(formData, "tagline");
  const description = v.text(formData, "description");
  const industry = v.text(formData, "industry");
  const location = v.text(formData, "location");
  if (!name || !tagline || !description || !industry || !location) {
    return {
      error: `Fill in every field (name ≤ ${v.LIMITS.name}, pitch ≤ ${v.LIMITS.tagline}, description ≤ ${v.LIMITS.description} characters).`,
    };
  }

  const targetUsd = v.dollars(formData, "targetUsd");
  const maxUsd = v.dollars(formData, "maxUsd");
  const minInvestmentUsd = v.dollars(formData, "minInvestmentUsd");
  const preMoneyValuationUsd = v.dollars(formData, "preMoneyValuationUsd");
  const closeDays = v.dollars(formData, "closeDays", 365);
  if (!targetUsd || !maxUsd || !minInvestmentUsd || !preMoneyValuationUsd || !closeDays) {
    return { error: "Amounts must be whole numbers, and the raise can stay open at most 365 days." };
  }
  if (maxUsd < targetUsd) return { error: "Maximum raise must be at least the target." };
  if (minInvestmentUsd > targetUsd) return { error: "Minimum investment can't exceed the target." };
  if (maxUsd > REG_CF.issuerMaxPer12MonthsUsd) {
    return { error: `Reg CF caps a raise at ${usd(REG_CF.issuerMaxPer12MonthsUsd)} per 12 months.` };
  }
  if (closeDays < 21) return { error: "Reg CF offerings must stay open at least 21 days." };

  let slug = slugify(name) || "startup";
  if (await db.startup.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;

  await db.startup.create({
    data: {
      name,
      tagline,
      description,
      industry,
      location,
      slug,
      targetUsd,
      maxUsd,
      minInvestmentUsd,
      preMoneyValuationUsd,
      spvName: `${name} Crowd SPV, LLC`,
      closesAt: new Date(Date.now() + closeDays * 86400_000),
      founderId: user.id,
      status: "PENDING_REVIEW",
    },
  });
  revalidatePath("/raise");
  revalidatePath("/admin");
  return { ok: `${name} was submitted for review. You'll see it below with its status.` };
}

export async function reviewStartup(formData: FormData) {
  const user = await currentUser();
  if (user?.role !== "ADMIN") redirect("/login");
  const decision = formData.get("decision");
  const startupId = v.id(formData, "startupId");
  if ((decision !== "LIVE" && decision !== "REJECTED") || !startupId) return;
  // Only pending listings can be decided, so an approved raise can't be flipped by a replayed form.
  await db.startup.updateMany({ where: { id: startupId, status: "PENDING_REVIEW" }, data: { status: decision } });
  revalidatePath("/admin");
  revalidatePath("/startups");
  revalidatePath("/");
}

export async function joinWaitlist(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await allow("waitlist", 5, 10 * MINUTE))) return TOO_MANY;
  const email = v.email(formData);
  const role = formData.get("role") === "FOUNDER" ? "FOUNDER" : "INVESTOR";
  if (!email) return { error: "Enter a valid email." };
  await db.waitlistEntry.upsert({ where: { email }, update: { role }, create: { email, role } });
  // Same message whether or not the email was already listed, so the form can't be used to probe emails.
  return { ok: "You're on the list. We'll email you when we launch." };
}
