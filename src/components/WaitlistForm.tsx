"use client";

import { useActionState } from "react";
import { joinWaitlist, type FormState } from "@/app/actions";
import { FormMessage } from "./FormMessage";

export function WaitlistForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(joinWaitlist, {});
  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <input name="email" type="email" required placeholder="you@email.com" className="input sm:flex-1" />
        <select name="role" className="input sm:w-40" defaultValue="INVESTOR">
          <option value="INVESTOR">I want to invest</option>
          <option value="FOUNDER">I want to raise</option>
        </select>
        <button className="btn" disabled={pending}>
          {pending ? "Joining…" : "Join waitlist"}
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
