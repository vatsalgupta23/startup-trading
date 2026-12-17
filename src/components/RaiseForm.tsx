"use client";

import { useActionState } from "react";
import { submitStartup, type FormState } from "@/app/actions";
import { FormMessage } from "./FormMessage";
import { LIMITS } from "@/lib/validation";

const text = [
  ["name", "Company name", "GreenLoop"],
  ["tagline", "One-line pitch", "Reusable packaging for local restaurants"],
  ["industry", "Industry", "Climate"],
  ["location", "Location", "Austin, TX"],
] as const;

const numbers = [
  ["targetUsd", "Target raise (USD)", "150000"],
  ["maxUsd", "Maximum raise (USD)", "500000"],
  ["preMoneyValuationUsd", "Pre-money valuation (USD)", "6000000"],
  ["minInvestmentUsd", "Minimum investment (USD)", "100"],
  ["closeDays", "Days open (min 21)", "30"],
] as const;

export function RaiseForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(submitStartup, {});
  return (
    <form action={action} className="card space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {text.map(([name, label, ph]) => (
          <div key={name}>
            <label className="label" htmlFor={name}>{label}</label>
            <input id={name} name={name} placeholder={ph} maxLength={LIMITS[name]} className="input" required />
          </div>
        ))}
      </div>
      <div>
        <label className="label" htmlFor="description">What you&apos;re building and why now</label>
        <textarea id="description" name="description" rows={4} maxLength={LIMITS.description} className="input" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {numbers.map(([name, label, def]) => (
          <div key={name}>
            <label className="label" htmlFor={name}>{label}</label>
            <input id={name} name={name} defaultValue={def} inputMode="numeric" className="input" required />
          </div>
        ))}
      </div>
      <button className="btn" disabled={pending}>{pending ? "Submitting…" : "Submit for review"}</button>
      <FormMessage state={state} />
    </form>
  );
}
