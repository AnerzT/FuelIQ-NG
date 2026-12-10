# Production readiness and database deployment

## Status

**Not production-ready.** A usable Supabase database URL and Vercel account
access were not available for this audit. The actual Supabase schema, grants,
RLS, connectivity, migrations, CRUD, and deployed behavior have not been verified.
Do not run seeds or migrations against production based on this report alone.

## Architecture and findings

React 18 and Vite serve a single-page application. The browser calls same-origin
`/api` routes in Express. Express uses application-managed JWT authentication,
not Supabase Auth. `server/db.ts` creates a shared postgres.js client and Drizzle
database for configured PostgreSQL connections. `shared/schema.ts` defines core
and community tables; messaging and marketplace also use SQL tables declared
in the migrations. `prisma/` and `prisma.config.ts` describe an unrelated legacy
`prisma_*` schema; there is no Prisma runtime dependency or active Prisma
migration workflow. Do not apply it to the application database.

Users and parts of customer identity, fuel finder, community, messaging and
marketplace have database-backed paths. Much of `server/storage.ts`, including
terminals, price history, forecasts, inventory and bank-transfer requests,
still uses process memory and local JSON even when `DATABASE_URL` is set.
These paths are neither transactional nor durable across Vercel instances.
Database-backed account deletion is disabled until it can be implemented
atomically across all affected records. The account directory and other
local-only user operations also need conversion. Do not treat successful
database health checks as proof that all features use the database.

The API defines routes for authentication, accounts, community reporting,
messaging, marketplace, terminals, forecasts, signals, ingestion, subscriptions,
payments, inventory, hedging and administrative operations. Auth middleware
loads accounts from storage; administrative routes require both an `admin` role
and the configured hard-coded email in `shared/admin.ts`. Signup no longer
promotes users automatically. Provision an administrator only through a
trusted operator after independently verifying account ownership, and audit
existing administrator records before deployment. Rotating previously
defaulted JWT secrets invalidates existing sessions.

The checked-in schema includes users, terminals, forecasts, signals, prices,
depots, inventory, transactions, FX, fuel finder and community/customer tables.
The SQL migrations additionally define business messaging and marketplace
tables. Foreign keys, indexes, checks and policies are declared across the
schema and migration files; their presence or correctness in the actual
Supabase database is unknown. The configured user roles include `marketer`
and `admin`; subscription tiers include free, basic, pro, elite and enterprise.

Some endpoints validate with Zod or dedicated checks and some do not. Several
controllers return raw exception messages; rate limits use per-process memory;
browser tokens are stored in localStorage; refresh/revocation, ownership checks,
payment idempotency, external integrations and all authorization paths require
further review. Some notification providers still fall back to console/mock
delivery. Do not use these as evidence of actual delivery.

Production no longer creates demo market records at startup. Existing persisted
JSON or database records may already contain sample/mock signals, forecasts,
refinery updates, or prices; audit their provenance before using them. Demo
seed data can be explicitly enabled only in non-production with
`FUELIQ_ENABLE_DEMO_DATA=true`. The NNPC mock feed is rejected in production.
Forecast generation requires a non-sample, non-mock price observation, but the
forecast model and its inputs are not independently validated; its output is
an estimate, not an observed price or investment advice.

The Vercel configuration directs `/api/*` to an Express serverless handler and
other routes to the Vite SPA. It has not been tested on Vercel. Local JSON
persistence, in-process rate limits and events, SSE across instances, and
timers for NNPC sync and community/marketplace jobs are incompatible with
reliable multi-instance serverless operation. Move state to PostgreSQL, use a
shared rate-limit/event service, and run scheduled jobs in an external
scheduler/worker before deployment. Verify Vercel function packaging and
limits with an actual preview deployment; a successful Vite build does not
verify the API. Review the current 60-second data delay for lower tiers against
function execution limits.

## Environment

Set secrets through the host's secret manager, separately for development,
preview and production. For local API development only, create the
git-ignored `server/.env.local` using `.env.example` as a guide. The server
and Drizzle configuration load it before their configuration; existing
process environment variables take precedence. It is not loaded in production,
on Vercel, or during tests.
The Vite process does not load that file. Keep it private to the local user;
never put secrets in `VITE_*` variables, client code, logs, Git, or chat.
Use dedicated non-production Supabase projects and credentials for testing.

The supplied project URL is `https://urecrxniwhdqoetkebxk.supabase.co`.
In Supabase's project dashboard, open **Connect** and obtain a PostgreSQL
connection string; it is separate from the project URL and API keys. For a
local setup, privately paste the complete string into `DATABASE_URL` in
`server/.env.local` in VS Code. Percent-encode reserved characters in the
password, or use a correctly encoded connection string from Supabase. The
direct endpoint may require IPv6; select the appropriate Supabase pooler
connection if the network does not support it. Never paste passwords into chat.
For Vercel, set `DATABASE_URL`, `JWT_SECRET`, and `JWT_REFRESH_SECRET` in the
project's environment-variable settings instead. Supplying this project
reference does not establish that it is a safe staging database.

### Login failure investigation

The login form sends `POST /api/auth/login` to the Express API. The handler
uses the application's users, bcrypt password hashes, customer profiles and
JWTs; it does not call Supabase Auth. Handler errors are logged as `Login error`
and returned as JSON. A platform or startup failure before Express handles the
request can instead return plain text or HTML. The browser now reports an
invalid response and HTTP status rather than exposing a JSON parsing exception
or the response body. This does not resolve an underlying server failure.

The reported deployed error has not been traced to a specific cause: Vercel
runtime logs and deployed environment settings were unavailable, and the
deployment hostname could not be resolved from the investigation environment.
A successful deployment status does not establish that its function starts.
In Vercel, inspect the runtime logs for a single login request and cold-start
errors, without sharing credentials or request bodies. Privately verify that
the production environment has a valid `DATABASE_URL` and distinct
`JWT_SECRET` and `JWT_REFRESH_SECRET` values of at least 32 characters.
Check database connectivity, schema and grants against the actual deployment
before applying any changes; never reset existing data. The detailed health
endpoint can report connectivity only if the function starts.

Supabase PostgreSQL can host the existing application tables through
`DATABASE_URL`, subject to schema, TLS, grants and RLS verification. This is
separate from adopting Supabase Auth: existing bcrypt hashes, custom JWT claims,
profile records, account verification and authorization would need an explicit
compatibility and migration plan before changing authentication providers.

- Required for the API: `JWT_SECRET` and `JWT_REFRESH_SECRET` are distinct
  secrets; production requires at least 32 characters each. `SESSION_SECRET`
  can serve as one legacy fallback, but cannot be used for both. `OTP_SECRET`
  is recommended as a separate secret for verification codes; otherwise the
  access/session secret is used.
- Database: `DATABASE_URL` is the server-only PostgreSQL connection URL.
  Production and Supabase connections use TLS with certificate and hostname verification, one
  connection per warm process, and disabled prepared statements for
  transaction pooler compatibility. Use the Supabase pooler and CA trust
  appropriate to the project; verify the endpoint's certificate. A limit of
  one **per instance** is not a global cap. Monitor connections and concurrency.
- Runtime: `NODE_ENV`, `PORT`, `API_PORT`, `API_URL`, `APP_URL`,
  `CORS_ORIGINS`, and `FUELIQ_DATA_DIR`. The last is local development storage,
  not durable serverless storage.
- Verification: `RESEND_API_KEY`, `VERIFICATION_EMAIL_FROM`,
  `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`.
- Market feeds: `NNPCL_API_KEY`, `NNPCL_API_URL`, `NNPC_FUEL_FINDER_URL`,
  `AUTO_SYNC_NNPC`, `NNPC_SYNC_INTERVAL`, `FX_API_KEY`, `FX_API_URL`.
  `USE_MOCK_NNPC` and `FUELIQ_ENABLE_DEMO_DATA` are development-only.
  Obtain and verify authorized provider endpoints and payloads; the defaults
  do not prove an integration exists.
- Notifications/ingestion: `SMS_ENABLED`, `SMS_PROVIDER`, `SMS_FROM`,
  `AFRICASTALKING_USERNAME`, `AFRICASTALKING_API_KEY`, `WHATSAPP_ENABLED`,
  `WHATSAPP_PROVIDER`, `WHATSAPP_FROM`, `TWILIO_WHATSAPP_NUMBER`,
  `WHATSAPP_PRICE_SENDERS`, `WHATSAPP_PRICE_WEBHOOK_URL`.
- Payments: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
  `SUBSCRIPTION_BANK_NAME`, `SUBSCRIPTION_ACCOUNT_NUMBER`,
  `SUBSCRIPTION_ACCOUNT_NAME`. See `subscription-payments.md`; bank requests
  currently use local storage and are not production-safe.
- Optional private messaging/marketplace storage: `SUPABASE_URL` and
  `SUPABASE_SERVICE_ROLE_KEY`, server-only. This is separate from ordinary
  PostgreSQL access and does not make the application use Supabase Auth.

## Controlled schema and migration procedure

The six numbered SQL files in `migrations/` are tracked. They include a core
baseline, fuel finder, community, messaging, storage and marketplace changes.
The repository does **not** contain a Drizzle migration journal/snapshots or an
automated migration command, so do not assume `drizzle-kit migrate` can safely
apply or identify them. `drizzle-kit check` currently fails because the
installed Drizzle Kit 0.31.10 requires a newer ORM compatibility version than
the installed Drizzle ORM 0.33.0 provides. Reconcile and test compatible
versions separately before using migration tooling. The baseline uses `CREATE TABLE IF NOT EXISTS` and
overlaps later migrations; existing tables can cause later `CREATE TABLE IF NOT
EXISTS` statements to skip intended constraints. Some migrations replace
constraints, create policies/functions, and access Supabase Storage. Their
applicability and privileges depend on the target database.

1. Inventory the actual staging and production schema, existing migration
   history, policies, grants, extensions, and data. Compare columns, types,
   defaults, keys, indexes and constraints against both `shared/schema.ts`
   and all six SQL files; the latter includes tables not in the Drizzle schema.
2. Take and verify a restorable backup. Clone production structure and
   representative sanitized data into an isolated staging project.
3. Have a database owner review the exact difference and construct a
   versioned, checksummed baseline/migration history for that installation.
   Reconcile the legacy SQL files with Drizzle's migration metadata deliberately;
   never blindly replay the baseline or use schema push on an existing database.
4. Apply only reviewed, ordered changes to staging with an appropriate migration
   role, stop on the first failure, and verify schema, RLS and rollback/restore.
   Exercise CRUD and authorization with dedicated test users and records.
5. Approve a production change window and backup, apply the exact tested
   changes once under controlled credentials, record checksums/results, and
   verify health and non-destructive queries. Never reset or drop production
   data to resolve drift.

RLS policies use request claim settings and some backend operations set
`service_role` claims inside transactions. The actual database role, grants,
RLS bypass capabilities and trust boundary must be reviewed together. A claim
string alone does not grant PostgreSQL privileges, and a privileged connection
can bypass RLS; backend authorization remains essential. Do not add open
policies as a workaround for permission failures.

## Priorities before launch

1. Supply an isolated Supabase test project; inventory and reconcile schema,
   RLS, database privileges and migration history without changing production.
2. Replace local state with transactional Drizzle persistence, implement
   atomic account deletion and payment handling, and test ownership and
   concurrent writes. Eliminate or identify previously persisted sample data.
3. Complete endpoint validation, authorization, error redaction, dependency
   upgrades, notification delivery, and forecast/model validation.
4. Replace serverless-incompatible jobs, in-process messaging and rate limits
   with shared infrastructure; verify the actual Vercel preview deployment.
5. Run isolated database CRUD, end-to-end authentication/authorization,
   payment/webhook, browser and deployment tests before production approval.

After compatible dependency updates, the dependency audit in this environment
reported six high production dependency advisories and no critical advisories;
versions and advisories change.
Review fixes and compatibility rather than applying breaking upgrades blindly.

## Local verification performed

`npm install`, `npm test` (eleven passed; the opt-in PostgreSQL test was skipped
in the default run), `npm run typecheck`, and
`npm run build` succeeded. The build reported a large client bundle and
Browserslist/PostCSS warnings. Isolated local HTTP tests covered registration,
role restrictions, missing and available forecast inputs, health behavior,
and mocked FX-provider validation. A browser check covered registration,
the unavailable-verification message, dashboard settings and preference
saving. Premium dashboard requests returned 403 for a free user, and empty
forecast/signal requests returned 404; Google Fonts failed to resolve in the
test environment. These are not comprehensive feature or browser tests.

All six migrations were applied to a disposable local PostgreSQL database
after approval; the Supabase Storage-specific migration work was skipped because
its schema was absent. The resulting local schema had 63 public tables, 103
foreign keys and 107 policies; this does not establish parity with Supabase.
An opt-in local PostgreSQL test separately passed registration, login, admin
denial, station create/update/search, report review, and alert create/trigger/
read/delete. It only accepts a URL explicitly supplied in
`FUELIQ_TEST_DATABASE_URL` with host `127.0.0.1` and database `fueliq_test`;
the operator must ensure that endpoint is genuinely disposable. The test
connection was a superuser, so it did not verify RLS or least-privilege grants.
Verification email delivery was unconfigured. Timestamp parameter fixes made
after the local test failure were not independently tested for every community
and account-deletion path.

No Supabase connection, Supabase Storage, production authorization, Vercel
environment configuration, or deployed endpoint was tested. GitHub metadata
reported a successful Vercel deployment, but direct probes could not resolve
the deployment hostname in this environment. No production data was changed.
At audit start the checkout was clean on `main`, tracking `origin/main`.
