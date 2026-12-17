import { describe, expect, it } from "vitest";
import { annualLimitUsd, canCancel, ownershipFraction, resaleEligibleAt } from "@/lib/compliance";

const investor = (annualIncomeUsd: number, netWorthUsd: number, accredited = false) => ({
  accredited,
  annualIncomeUsd,
  netWorthUsd,
});

describe("annualLimitUsd (Reg CF investor limit)", () => {
  it("uses the $2,500 floor for low income and net worth", () => {
    expect(annualLimitUsd(investor(30_000, 10_000))).toBe(2_500);
  });

  it("uses 5% of the greater figure when either is under $124,000", () => {
    expect(annualLimitUsd(investor(68_000, 40_000))).toBe(3_400);
    expect(annualLimitUsd(investor(200_000, 50_000))).toBe(10_000);
  });

  it("uses 10% when both are at least $124,000, capped at $124,000", () => {
    expect(annualLimitUsd(investor(150_000, 300_000))).toBe(30_000);
    expect(annualLimitUsd(investor(2_000_000, 5_000_000))).toBe(124_000);
  });

  it("has no limit for accredited investors", () => {
    expect(annualLimitUsd(investor(0, 0, true))).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("offering timing", () => {
  const now = new Date("2026-06-01T00:00:00Z");

  it("allows cancellation only until 48 hours before close", () => {
    expect(canCancel(new Date("2026-06-03T00:00:01Z"), now)).toBe(true);
    expect(canCancel(new Date("2026-06-03T00:00:00Z"), now)).toBe(false);
    expect(canCancel(new Date("2026-06-02T00:00:00Z"), now)).toBe(false);
  });

  it("unlocks resale one year after issuance", () => {
    expect(resaleEligibleAt(now).toISOString()).toBe("2027-06-01T00:00:00.000Z");
  });
});

describe("ownershipFraction", () => {
  it("divides by the post-money valuation at the maximum raise", () => {
    const s = { preMoneyValuationUsd: 6_000_000, maxUsd: 500_000 };
    expect(ownershipFraction(1_000, s)).toBeCloseTo(1_000 / 6_500_000);
  });
});
