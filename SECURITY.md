# Security

## Reporting a vulnerability

Please don't open a public issue. Use GitHub's **Report a vulnerability** button on this repository
(Security → Advisories). You'll get an acknowledgement within a few days.

## What's in place

| Threat | Protection |
| --- | --- |
| Session forgery / account takeover | Session cookie is HMAC-SHA256 signed with `SESSION_SECRET`, expires after 8 hours, and is `HttpOnly`, `SameSite=Lax` and `Secure` in production. Signature checks are constant-time. |
| Demo backdoor | The demo account picker is disabled in production unless `ENABLE_DEMO_LOGIN=true` is set explicitly. The public demo deployment sets it on purpose and holds only fictional data; it must be off before any real user data exists. |
| Missing secrets | The app refuses to run in production without a `SESSION_SECRET` of at least 32 characters. |
| XSS | Strict Content-Security-Policy with a per-request nonce and `strict-dynamic`; React escapes all rendered data. |
| Clickjacking | `frame-ancestors 'none'` and `X-Frame-Options: DENY`. |
| CSRF | Next.js server actions reject cross-origin posts; cookies are `SameSite=Lax`; `form-action 'self'`. |
| Protocol downgrade | HSTS (2 years, preload) and `upgrade-insecure-requests` in production. |
| Brute force / spam | Per-IP and per-user rate limits on sign-in, investing, cancelling, raise submissions and the waitlist. |
| Injection | All database access goes through Prisma's parameterized queries; IDs are format-checked; text input is trimmed, length-limited and stripped of control characters. |
| Broken access control | Every server action re-checks the signed-in user and role; investors can only cancel their own commitments; admins can only decide pending listings. |
| Race conditions | Investments are checked and written in a serializable transaction, so concurrent requests can't exceed a round's maximum or an investor's Reg CF limit. |
| Destructive scripts | The seed script refuses to wipe a non-local database unless the target host is confirmed explicitly. |
| Oversized requests | Server action bodies are capped at 100 KB. |
| Information leaks | `X-Powered-By` removed; unexpected errors are logged server-side and users see a generic message; waitlist responses don't reveal whether an email already exists. |
| Vulnerable dependencies | CI fails on high/critical `npm audit` findings and on risky new dependencies in PRs; Dependabot opens weekly update PRs. |
| Leaked secrets | Gitleaks scans the full git history on every PR and push. |
| Code-level flaws | CodeQL (`security-extended`) runs on every PR, on `main`, and weekly. |
| Supply-chain attacks on CI | Every GitHub Action is pinned to a commit SHA; workflows run with read-only tokens by default. |

## Known limits (before a real launch)

- Rate limits live in memory, which only works for a single server instance. Move them to a shared store such as Redis when scaling out.
- Demo sign-in must be replaced with real authentication (MFA for admins) and the regulated partner's KYC/AML.
- Use a least-privilege database role for the app in production (migrations can use a separate owner role).
