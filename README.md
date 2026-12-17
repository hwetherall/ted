# Ted's Bucks

Private committee planner for the proposed Phillip Island weekend, 2–4 April 2027.

## Try the planner locally

Run `npm install` then `npm run dev -- --hostname 127.0.0.1 --port 3027 --webpack` and open [the preview](http://127.0.0.1:3027/?preview=1). Without both public and private Supabase credentials, development mode uses a browser-only sample plan at the root. Use sample details here. Changes in that browser do not transfer to the shared database. With credentials in place, use ?preview=1 in development to keep sample data isolated. Preview mode is unavailable in production. To run the browser tests, use `npm run test:e2e` with Chromium installed and the preview running. Also run `npm run check:copy`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`.

## Shared planning

- Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY and NEXT_PUBLIC_SITE_URL. The legacy anon and service role key names are also supported. Register the site’s /admin/auth/callback in Supabase Auth. Set TED_HOST to the old team-sheet domain to reject traffic to that domain. Use a dedicated non-production Supabase project for previews.
- Set the private GROOMSMEN_EMAILS variable in this exact order, separated by commas. The slots identify Harry, Sam Edwards, Sam Brand, Siyan MJ and Taylor McNab. Keep the order stable since the slot identifies the voter. Harry's existing treasurer label confers no extra planning privileges. Configure all five addresses before sharing with the committee.
- Apply the existing database migrations in order through `202612170001_planning.sql`. Check migration history and preview the changes before applying them to a populated database. The current hosted project was prepared manually, including the planning table. Do not replay all migrations there. The new table is accessible through the server only. No guest-facing tables are modified by this migration.
- On first authorised access the server creates a single shared plan. It copies existing guest roster records and pending guest team-sheet entries once. Review the imported names for duplicates. Changes stay private to the planner. Future guest access will need an explicit publishing step. The app checks for newer revisions on focus and every 30 seconds while visible. A stale edit is rejected on save.
- Only the committee can sign in. The old guest pages, payment tools, vault and Ted's bearer link are closed by the planning proxy. No invitation or booking is sent. A link for Messenger is deferred until the guest release. Do not post the admin address as a guest invitation.

## Planning assistant

Set OPENROUTER_API_KEY and MODEL_NAME=mistralai/mistral-5-flash on the server. Open Tasks, create or edit a task and click Plan with Mistral. The model proposes a lead, assignments, calculated steps and prerequisite links. Inspect the draft before saving. Existing explicit owners and completed steps are preserved. The request contains task and step titles plus generic role descriptions. Keep sensitive information out of titles. Guest records, contact fields, private notes and financial records are excluded. Model calls are on demand, bounded and server-side. In local development only, the loopback preview can test this integration without a shared database. Never expose the development server to the internet.

The Agent filter shows calculations that run locally on each saved roster change. Attendance is settled when no unnamed slots remain and all named people are confirmed or declined. Ted is included in the house and activities. Automatic checks compute sleeping places, drivers, boards and seat coverage. Seats remain pending until there is enough space. Each task or step can wait for one prerequisite. Dependent steps reopen for review when an upstream count changes or becomes uncertain. Verify existing bookings before acting. The assistant cannot contact vendors, make reservations, send invitations or charge cards.

## Tasks and houses

Tasks opens to My tasks when the signed-in organiser has open work. Claim a whole job or assign a step directly. Steps inherit the parent owner unless assigned individually. Checking the last step completes its parent. Unticking a step reopens it. The pencil edits task details and adds or removes steps. Existing saved plans pick up the starter checklists on load without resetting completed tasks or replacing customised lists.

A property link on its own is sufficient. The app suggests an editable label from the URL and lets any organiser update it. Price and capacity are optional. Only priced houses can replace the accommodation allowance.

## Forecast

The initial estimate assumes Ted, four groomsmen and seven unnamed guests. Sam Brand retains full planning access. Expected and confirmed attendees count towards the budget. Add a guest as a replacement for an unnamed spot or as an extra attendee. Each attendee starts with both activities selected. Drivers and surfers can opt out independently on the people page.

Amounts use integer AUD cents. Break-even is total cost divided by everyone except Ted, rounded up to a cent. Forecast income uses the editable contribution per payer. The house limit uses a separate $600 affordability target. Listed prices are estimates until checked. The $2,400 house, $180 spit hire and $85 food per person are placeholders. The pub and travel are personal expenses. Selecting a house replaces the house estimate without booking. Paste a listing's visible text to suggest basic figures, then check the two-night total and rules. No listing is scraped.

See [artwork and prompts](docs/artwork.md) for the original poster illustrations.

---

# Historical implementation notes

The following documents the previous release. Its guest access instructions, event defaults, host routing and team sheet are superseded by the planning mode above.

Private trip headquarters for Ted's bachelor party in Australia, April 2027.

The app has three deliberately different doors:

- Groomsmen use allow-listed Supabase Auth magic links under `/admin`.
- Punters use Ted's nickname challenge under `/login` and receive a custom cookie JWT.
- Ted receives one reusable, isolated `/ted/[token]` team-sheet link. He can read and edit only the people added through that link.

Money moves through Harry's Australian bank account. The app calculates, records, and reconciles payments, but never processes them.

## What is built

- Ted's editable team sheet and transactional organiser roster processing
- Punter nickname quiz, returning login, device lockouts, audit trail, and admin override
- RSVP, travel details, crew honour board, trip home, and timezone-aware itinerary
- Integer-cent cost engine, punter payment instructions, manual ledger, and staged bank CSV reconciliation
- Direct-to-Supabase vault uploads, photo metadata removal, progress, moderation, private signed delivery, quotas, and stale-upload cleanup
- Explicit RLS and grants for every public table, plus privacy-focused views and tests

See [V1_PLAN.md](V1_PLAN.md) for the original delivery scope and [STAGE_2_PLAN.md](STAGE_2_PLAN.md) for the current team-selection rules.

## Local setup

Requirements:

- Node.js 20 or newer
- The Supabase CLI, installed globally or run through `npx`
- A Supabase Pro project, or Docker for a fully local Supabase stack
- A Vercel project for production

Install packages and copy `.env.example` to `.env.local`:

```sh
npm install
cp .env.example .env.local
```

Fill the Supabase values, application secrets, event settings, PayID, and at least Harry's admin email. `GROOMSMEN_EMAILS` may contain a partial list during local development, but all five addresses are required before launch. Keep Harry first because the first address becomes the treasurer.

`ADMIN_WEBHOOK_URL` is optional. When present, it must accept a JSON body with a `text` property, such as a Slack Incoming Webhook. A missing value disables failed-login notifications without affecting login.

`DEEPSEEK_API_KEY` is an optional reserved server-side secret. No current application code reads it and V1 has no AI feature. Keep it without a `NEXT_PUBLIC_` prefix until a specific server-side integration and data-handling policy are designed.

### Local Supabase

Start the local stack and rebuild it from the committed migration and development seed:

```sh
supabase start
supabase db reset
mkdir -p types
npm run db:types -- > types/database.generated.ts
```

`supabase db reset` is destructive to the local database. It applies `supabase/migrations/202607310001_initial.sql` and then loads `supabase/seed.sql` with fake development data.

Stage 2 also applies `supabase/migrations/202608020001_stage_2_team_sheet.sql`. It removes invitation priority, adds the private `punters.organiser_note` field, and updates roster processing. The migration is compatible with the manual `organiser_note` preparation in `STAGE_2_PLAN.md`.

### Hosted Supabase

Link the repository to the intended development or staging project, preview the migration, and then apply it:

```sh
supabase login
supabase link --project-ref <project-ref>
supabase db push --dry-run
supabase db push
mkdir -p types
supabase gen types typescript --linked > types/database.generated.ts
```

Do not load `supabase/seed.sql` into production. If the linked project contains valuable data, inspect the dry run and take a backup before applying migrations.

Before deploying Stage 2, Harry must run the manual `organiser_note` SQL and privilege check in `STAGE_2_PLAN.md` through the Supabase SQL editor. Do not add that column to the `punter` role, `punter_self`, `punters_public`, or another punter-readable relation. After that check passes, preview and apply the committed Stage 2 migration, then regenerate `types/database.generated.ts` from the linked project.

Configure these Supabase Auth redirect URLs before testing groomsman magic links:

```text
http://localhost:3000/admin/auth/callback
https://stag-482719.harrywetherall.com/admin/auth/callback
```

Production uses two hosts on the same Vercel project. Set `CREW_HOST`, `TED_HOST`, and `NEXT_PUBLIC_SITE_URL` (crew origin). Middleware keeps Ted's host on the team sheet only and blocks `/ted` on the crew host.

Add both subdomains in Vercel, then create these DNS records at `harrywetherall.com` (CNAME name → Vercel target from `vercel domains verify`):

```text
stag-482719  CNAME  ffbe9a383a038022.vercel-dns-017.com.
ted-837461   CNAME  ffbe9a383a038022.vercel-dns-017.com.
```

If the apex still uses parking nameservers (`dns-parking.com`), move DNS to a provider you control first, or point nameservers at Vercel (`ns1.vercel-dns.com` / `ns2.vercel-dns.com`) and manage records there.

Start the app:

```sh
npm run dev
```

Before opening production, run:

```sh
npm run check:copy
npm run lint
npm run typecheck
npm test
npm run build
```

## Required setup decisions

The current defaults are Melbourne and 10 April 2027. Confirm the city and dates before loading the itinerary.

`GROOMSMEN_EMAILS` is ordered. The first address is labelled as treasurer during first login, so put Harry first.

Generated secrets must remain independent. Use separate values for `IP_HASH_SALT`, `TED_INTAKE_TOKEN`, and `CRON_SECRET`. The team-sheet token is embedded in `/ted/[token]`, so generate it from URL-compatible characters, for example with `openssl rand -hex 32`. Anyone holding it can see and edit Ted's team sheet, so share it only with Ted.

Only punters with RSVP status `yes` owe the current per-head amount. Other statuses show zero owed. Change this rule in the SQL views only after the groomsmen agree.

The implementation currently signs punter JWTs with `SUPABASE_JWT_SECRET` to match `claude.md`. For a new Supabase project, complete the signing-key compatibility spike in `V1_PLAN.md` before production. If the project uses imported asymmetric keys, update both token minting and verification together.

Bank CSVs must contain one date column, one amount column, and one description or reference column. The import stores mappings and transaction fingerprints, stages all rows, and records only explicitly confirmed exact-reference matches.

## Security notes

- Never put `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `IP_HASH_SALT`, `TED_INTAKE_TOKEN`, or `CRON_SECRET` in a public environment variable.
- Treat `DEEPSEEK_API_KEY` as a server-only secret even though it is not used yet. Never rename it to `NEXT_PUBLIC_DEEPSEEK_API_KEY`.
- Keep the `vault` bucket private. Media is served through short-lived signed URLs.
- Keep `punters.organiser_note` out of punter column grants and every punter-facing view.
- Keep `/ted/[token]` dynamic and no-store, with no third-party resources or navigation that could expose the bearer token.
- Do not point Vercel previews at production Supabase.
- Run the RLS matrix against the real project before uploading private media.
- The source copy check rejects em dash characters, as required by the project brief.
