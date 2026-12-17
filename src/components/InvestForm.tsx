"use client";

import { useActionState, useState } from "react";
import { invest, type FormState } from "@/app/actions";
import { pct, usd } from "@/lib/money";
import { FormMessage } from "./FormMessage";

type Props = {
  startupId: string;
  minInvestmentUsd: number;
  postMoneyUsd: number;
  remainingLimitUsd: number | null; // null = no Reg CF limit (accredited)
};

export function InvestForm({ startupId, minInvestmentUsd, postMoneyUsd, remainingLimitUsd }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(invest, {});
  const [amount, setAmount] = useState(String(Math.max(minInvestmentUsd, 500)));
  const n = Number(amount) || 0;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="startupId" value={startupId} />
      <div>
        <label className="label" htmlFor="amount">Amount (USD)</label>
        <input
          id="amount"
          name="amount"
          inputMode="numeric"
          className="input text-lg font-medium"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
        />
        <div className="flex gap-2 mt-2">
          {[100, 500, 1000, 5000].filter((v) => v >= minInvestmentUsd).map((v) => (
            <button type="button" key={v} className="btn-ghost text-xs" onClick={() => setAmount(String(v))}>
              {usd(v)}
            </button>
          ))}
        </div>
      </div>
      <dl className="text-sm space-y-1">
        <div className="flex justify-between">
          <dt className="text-muted">Your ownership (at max raise)</dt>
          <dd className="font-mono">{pct(n / postMoneyUsd)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Minimum</dt>
          <dd>{usd(minInvestmentUsd)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Your 12-month Reg CF room</dt>
          <dd>{remainingLimitUsd === null ? "No limit (accredited)" : usd(remainingLimitUsd)}</dd>
        </div>
      </dl>
      <label className="flex gap-2 text-xs text-muted items-start">
        <input type="checkbox" name="riskAck" className="mt-0.5" />
        I understand I could lose my entire investment, that I can&apos;t resell for 12 months, and that I can cancel
        until 48 hours before the raise closes.
      </label>
      <button className="btn w-full" disabled={pending || n <= 0}>
        {pending ? "Committing…" : `Invest ${usd(n)}`}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
