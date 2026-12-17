// Reg CF rules encoded for the MVP.
// These figures are the SEC's inflation-adjusted thresholds as last known; confirm them with
// securities counsel before launch, since the SEC adjusts them periodically.

export const REG_CF = {
  issuerMaxPer12MonthsUsd: 5_000_000,
  limitThresholdUsd: 124_000,
  limitFloorUsd: 2_500,
  lowerLimitRate: 0.05,
  upperLimitRate: 0.1,
  limitCapUsd: 124_000,
  // Investors may cancel a commitment until 48 hours before the offering deadline.
  cancelCutoffHours: 48,
  // Reg CF securities generally cannot be resold for one year after issuance.
  resaleLockupDays: 365,
};

/** Maximum an investor may put into all Reg CF offerings over a rolling 12 months. */
export function annualLimitUsd(user: {
  accredited: boolean;
  annualIncomeUsd: number;
  netWorthUsd: number;
}): number {
  if (user.accredited) return Number.POSITIVE_INFINITY;
  const base = Math.max(user.annualIncomeUsd, user.netWorthUsd);
  const bothAbove =
    user.annualIncomeUsd >= REG_CF.limitThresholdUsd &&
    user.netWorthUsd >= REG_CF.limitThresholdUsd;
  if (!bothAbove) {
    return Math.max(REG_CF.limitFloorUsd, Math.floor(base * REG_CF.lowerLimitRate));
  }
  return Math.min(REG_CF.limitCapUsd, Math.floor(base * REG_CF.upperLimitRate));
}

export function canCancel(closesAt: Date, now = new Date()): boolean {
  return closesAt.getTime() - now.getTime() > REG_CF.cancelCutoffHours * 3600_000;
}

export function resaleEligibleAt(issuedAt: Date): Date {
  return new Date(issuedAt.getTime() + REG_CF.resaleLockupDays * 86400_000);
}

/** Post-money valuation if the round fills to its maximum; used to express ownership. */
export function postMoneyUsd(s: { preMoneyValuationUsd: number; maxUsd: number }): number {
  return s.preMoneyValuationUsd + s.maxUsd;
}

export function ownershipFraction(
  amountUsd: number,
  s: { preMoneyValuationUsd: number; maxUsd: number },
): number {
  return amountUsd / postMoneyUsd(s);
}
