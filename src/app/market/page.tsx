import { REG_CF } from "@/lib/compliance";

export default function MarketPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <span className="tag">Coming later</span>
        <h1 className="text-3xl font-semibold tracking-tight mt-3">Resale market</h1>
        <p className="text-muted mt-2">
          Investors will be able to list their SPV units for sale once they unlock. Buyers and sellers will be matched
          through a registered Alternative Trading System (ATS) partner, which is required for secondary trading.
        </p>
      </div>
      <div className="card space-y-3 text-sm">
        <h2 className="font-semibold text-base">How resale will work</h2>
        <ol className="list-decimal pl-5 space-y-2 text-muted">
          <li>Reg CF units are locked for {REG_CF.resaleLockupDays} days after the raise closes. Your portfolio shows each unlock date.</li>
          <li>After unlock, you set an asking price. The price reflects what buyers will pay, not an official valuation.</li>
          <li>Trades settle through the ATS partner and the transfer agent updates the SPV&apos;s holder register.</li>
          <li>The startup&apos;s own cap table doesn&apos;t change: the SPV stays the single holder.</li>
        </ol>
      </div>
    </div>
  );
}
