import { cookies } from "next/headers";
import { db } from "./db";

// MVP-only "auth": the signed-in user id lives in a cookie set from the demo sign-in page.
// Replace with real auth (e.g. Auth.js or Clerk) plus KYC/AML from the regulated partner.
export const SESSION_COOKIE = "st_user";

export async function currentUser() {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!id) return null;
  return db.user.findUnique({ where: { id } });
}
