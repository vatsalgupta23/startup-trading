"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentUser, SESSION_COOKIE } from "@/lib/session";
import { annualLimitUsd, canCancel, REG_CF } from "@/lib/compliance";
import { parseDollars, usd } from "@/lib/money";
import { investedLast12MonthsUsd, raisedUsd } from "@/lib/queries";

export type FormState = { error?: string; ok?: string };

export async function signIn(formData: FormData) {
  const id = String(formData.get("userId") ?? "");
  const user = await db.user.findUnique({ where: { id } });
  if (!user) return;
  (await cookies()).set(SESSION_COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/" });
  redirect(user.role === "ADMIN" ? "/admin" : user.role === "FOUNDER" ? "/raise" : "/startups");
}

export async function signOut() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/");
}

export async function invest(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { error: "Sign in to invest." };
  if (user.role !== "INVESTOR") return { error: "Only investor accounts can invest." };

  const startupId = String(formData.get("startupId") ?? "");
  const amount = parseDollars(formData.get("amount"));
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter a whole-dollar amount." };
  if (formData.get("riskAck") !== "on") {
    return { error: "Please confirm you understand the risks before investing." };
  }

  const startup = await db.startup.findUnique({ where: { id: startupId } });
  if (!startup || startup.status !== "LIVE") return { error: "This offering is not open." };
  if (!canCancel(startup.closesAt)) {
    return { error: "This offering closes within 48 hours and no longer accepts commitments." };
  }
  if (amount < startup.minInvestmentUsd) {
    return { error: `Minimum investment is ${usd(startup.minInvestmentUsd)}.` };
  }

  const { raised } = await raisedUsd(startupId);
  const remaining = startup.maxUsd - raised;
  if (amount > remaining) {
    return { error: `Only ${usd(Math.max(0, remaining))} of allocation is left in this round.` };
  }

  const limit = annualLimitUsd(user);
  const used = await investedLast12MonthsUsd(user.id);
  if (used + amount > limit) {
    return {
      error: `Reg CF limits you to ${usd(limit)} across all offerings in 12 months. You have ${usd(
        Math.max(0, limit - used),
      )} left.`,
    };
  }

  // TODO(partner): hand off to the registered funding portal / broker-dealer and escrow agent here.
  await db.investment.create({ data: { userId: user.id, startupId, amountUsd: amount } });
  revalidatePath(`/startups/${startup.slug}`);
  revalidatePath("/portfolio");
  return { ok: `Committed ${usd(amount)} to ${startup.name}. Funds are held in escrow until close.` };
}

export async function cancelInvestment(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const inv = await db.investment.findUnique({
    where: { id: String(formData.get("investmentId") ?? "") },
    include: { startup: true },
  });
  if (!inv || inv.userId !== user.id || inv.status !== "COMMITTED") return;
  if (!canCancel(inv.startup.closesAt)) return;
  await db.investment.update({ where: { id: inv.id }, data: { status: "CANCELLED" } });
  revalidatePath("/portfolio");
  revalidatePath(`/startups/${inv.startup.slug}`);
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function submitStartup(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { error: "Sign in as a founder to submit a raise." };
  if (user.role !== "FOUNDER") return { error: "Only founder accounts can submit a raise." };

  const text = (k: string) => String(formData.get(k) ?? "").trim();
  const name = text("name");
  const fields = {
    tagline: text("tagline"),
    description: text("description"),
    industry: text("industry"),
    location: text("location"),
  };
  const targetUsd = parseDollars(formData.get("targetUsd"));
  const maxUsd = parseDollars(formData.get("maxUsd"));
  const minInvestmentUsd = parseDollars(formData.get("minInvestmentUsd"));
  const preMoneyValuationUsd = parseDollars(formData.get("preMoneyValuationUsd"));
  const closeDays = parseDollars(formData.get("closeDays"));

  if (!name || Object.values(fields).some((v) => !v)) return { error: "Fill in every field." };
  if ([targetUsd, maxUsd, minInvestmentUsd, preMoneyValuationUsd, closeDays].some((n) => !(n > 0))) {
    return { error: "Amounts and duration must be positive whole numbers." };
  }
  if (maxUsd < targetUsd) return { error: "Maximum raise must be at least the target." };
  if (maxUsd > REG_CF.issuerMaxPer12MonthsUsd) {
    return { error: `Reg CF caps a raise at ${usd(REG_CF.issuerMaxPer12MonthsUsd)} per 12 months.` };
  }
  if (closeDays < 21) return { error: "Reg CF offerings must stay open at least 21 days." };

  let slug = slugify(name) || "startup";
  if (await db.startup.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;

  await db.startup.create({
    data: {
      ...fields,
      name,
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
  const decision = String(formData.get("decision"));
  if (decision !== "LIVE" && decision !== "REJECTED") return;
  await db.startup.update({
    where: { id: String(formData.get("startupId") ?? "") },
    data: { status: decision },
  });
  revalidatePath("/admin");
  revalidatePath("/startups");
  revalidatePath("/");
}

export async function joinWaitlist(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = formData.get("role") === "FOUNDER" ? "FOUNDER" : "INVESTOR";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email." };
  await db.waitlistEntry.upsert({ where: { email }, update: { role }, create: { email, role } });
  return { ok: "You're on the list. We'll email you when we launch." };
}
