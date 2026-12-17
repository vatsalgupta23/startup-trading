import type { FormState } from "@/app/actions";

export function FormMessage({ state }: { state: FormState }) {
  if (state.error) return <p className="text-sm text-danger" role="alert">{state.error}</p>;
  if (state.ok) return <p className="text-sm text-accent" role="status">{state.ok}</p>;
  return null;
}
