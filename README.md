# StartupTrading (MVP prototype)

A platform where people invest small amounts in early-stage startups and own a fraction of them. It's built
around **Regulation Crowdfunding (Reg CF)**: investors buy units of a crowdfunding SPV, and the SPV appears as a
single holder on the startup's cap table.

> Prototype only. No real money moves. Before launch, investments must route through a registered funding portal or
> broker-dealer, plus an escrow agent and a transfer agent. Resale needs a registered ATS partner.

## Run it

Needs Node 22 and Docker (for the local Postgres database).

```bash
npm install
cp .env.example .env
npm run db:up      # starts Postgres in Docker on localhost:5433
npm run db:setup   # applies migrations and loads demo data
npm run dev        # http://localhost:3000
```

- `npm run db:seed` resets the demo data. It refuses to wipe a non-local database unless you set
  `SEED_CONFIRM_RESET=<that host>`.
- After changing `prisma/schema.prisma`, run `npm run db:migrate` to create a migration. CI fails if the
  schema and migrations drift apart.

## Deploying (Vercel)

1. In the Vercel project, add a Postgres database: **Storage → Create Database → Neon**, connected to
   this project with the environment variable prefix **`NEON`**. That sets `NEON_DATABASE_URL` (pooled)
   and `NEON_DATABASE_URL_UNPOOLED` (direct), which `prisma/schema.prisma` reads.
2. Add `SESSION_SECRET` (`openssl rand -hex 32`) under **Settings → Environment Variables**.
3. Redeploy. The `vercel-build` script runs `prisma migrate deploy` before `next build`, so the tables are
   created on deploy.
4. Optional public demo: set `ENABLE_DEMO_LOGIN=true` (Production). This turns on the demo account picker,
   and the build then fills an **empty** database with the demo data (`prisma/seed-if-empty.ts`). It never
   deletes or overwrites rows. Anyone can then sign in as any demo user, including the admin, so leave it
   off once real users sign up.

## Demo accounts (pick one at `/login`)

| Account | What to try |
| --- | --- |
| Sam (non-accredited) | Invest, hit the $3,400/yr Reg CF limit, cancel a commitment |
| Priya (accredited) | Invest without a limit |
| Maya (founder) | Submit a raise at `/raise` |
| Platform Admin | Approve or reject raises at `/admin` |

## What's in it

- **Browse raises** (`/startups`): live offerings, filter by industry, progress against target and max.
- **Startup page** (`/startups/[slug]`): details, valuation, the SPV cap table with each investor's fractional
  share, and the invest box.
- **Investing:** minimum amount, round allocation left, 12-month Reg CF limit per investor, risk acknowledgement,
  no new commitments within 48h of close.
- **Portfolio** (`/portfolio`): holdings at cost, ownership %, remaining Reg CF room, cancel within the
  window, and the date each holding becomes resellable (1-year lockup).
- **Raise money** (`/raise`): founder submission with Reg CF checks ($5M cap, 21-day minimum) → pending review.
- **Review queue** (`/admin`): approve or reject listings, and see waitlist counts.
- **Resale market** (`/market`): placeholder explaining the ATS-based resale flow.
- **Waitlist** on the home page.

## Where things live

- `prisma/schema.prisma`: data model (User, Startup, Investment, WaitlistEntry). Money is stored in whole USD.
- `src/lib/compliance.ts`: Reg CF rules (investor limits, cancellation cutoff, lockup, ownership math).
  **Verify the thresholds with securities counsel.** The SEC adjusts them periodically.
- `src/app/actions.ts`: server actions (invest, cancel, submit, review, waitlist, demo sign-in).
- `src/lib/session.ts`: cookie-based demo sign-in. Replace with real auth and KYC.

## Workflow, CI and security

- Work happens on `feature/*` or `fix/*` branches and lands on `main` through a pull request once CI is green.
- **CI** ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on every PR and push to `main`:
  - clean install
  - lint, type-check and unit tests (`npm test`)
  - production build
  - a smoke test against the built server that checks the security headers and that forged sessions are rejected
  - `npm audit` (fails on high/critical), a Gitleaks secret scan, and dependency review on PRs
- **CodeQL** runs on PRs, on `main` and weekly. **Dependabot** opens weekly update PRs.
- Security measures and how to report issues are in [SECURITY.md](SECURITY.md).
- Production needs `SESSION_SECRET` set (see `.env.example`). Demo sign-in is off in production unless `ENABLE_DEMO_LOGIN=true`.
- `npm run build && node scripts/start-prod-local.mjs` runs the production build locally on port 3002.

## Next steps toward a real launch

1. Real auth, plus KYC/AML through the regulated partner.
2. Integrate the funding portal or broker-dealer and escrow APIs where `TODO(partner)` sits in `invest`.
3. Issuer disclosures (Form C data, financials) and document uploads.
4. Investor updates and notifications.
5. Secondary market listings through an ATS partner after the lockup.
6. Give production a least-privilege database role and enable point-in-time backups.
