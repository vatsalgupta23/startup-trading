// Server-side input limits. Every user-supplied string is trimmed and length-checked here.
export const LIMITS = {
  name: 80,
  tagline: 140,
  industry: 40,
  location: 80,
  description: 4000,
  email: 254,
  id: 64,
} as const;

export function text(formData: FormData, key: keyof typeof LIMITS): string | null {
  const raw = formData.get(key);
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > LIMITS[key]) return null;
  // Reject control characters (except newlines/tabs in long text).
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)) return null;
  return value;
}

export function id(formData: FormData, key: string): string | null {
  const raw = formData.get(key);
  return typeof raw === "string" && /^[a-z0-9]{1,64}$/i.test(raw) ? raw : null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function email(formData: FormData, key = "email"): string | null {
  const raw = formData.get(key);
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  return value.length <= LIMITS.email && EMAIL.test(value) ? value : null;
}

/** Whole dollars between 1 and max (default: Int32-safe). */
export function dollars(formData: FormData, key: string, max = 2_000_000_000): number | null {
  const raw = formData.get(key);
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[$,\s]/g, "");
  if (!/^\d{1,10}$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return n >= 1 && n <= max ? n : null;
}
