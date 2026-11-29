# Technical overview and setup (DRAFT)

Repository: `github.com/archerexecutivecar/webapp`

## Components

| Component | Path | Technology | Dev port | Address |
|---|---|---|---|---|
| Public website | `src/` | Next.js (also uses Prisma with SQLite) | 3000 | archerexecutivecar.com; staging.archerexecutivecar.com |
| Admin and dispatch | `apps/admin/` | Next.js | 3001 | admin.archerexecutivecar.com |
| Customer web app | `apps/client/` | Next.js PWA | 3002 | app.archerexecutivecar.com |
| Driver web app | `apps/driver/` | Next.js PWA | 3003 | [TO CONFIRM] |
| API | `backend/` | Laravel 12, MySQL | 8000 | api.archerexecutivecar.com |
| Customer mobile app | `mobile/apps/customer_app/` | Flutter | n/a | Store listing [TO CONFIRM] |
| Driver mobile app | `mobile/apps/driver_app/` | Flutter | n/a | Store listing [TO CONFIRM] |
| Shared mobile package | `mobile/packages/archer_core/` | Dart | n/a | n/a |

Laravel is authoritative for business rules, authorization, pricing, dispatch and audit (see `AGENTS.md`). All clients call `/api/v1`.

## Backend map

| Area | Location |
|---|---|
| Routes | `backend/routes/api.php` |
| Roles and permissions | `backend/config/rbac.php` (synced to the database by `DatabaseSeeder`) |
| Admin menu | `backend/config/navigation.php` |
| Quote calculation | `backend/app/Support/Pricing/QuoteService.php` |
| Ride status rules | `backend/app/Support/RideStateMachine.php` |
| Security shift eligibility | `backend/app/Support/Security/ShiftEligibility.php` |
| Email | `backend/app/Mail/BrevoTransport.php`, `backend/app/Support/CustomerMailer.php` |

## Ride statuses

`new` / `pending` → `broadcast` → `dispatched` → `on_my_way` → `at_doorstep` → `ride_started` / `in_progress` → `ride_ended` → `close_out` → `completed`

Some steps can be skipped, and open rides can be cancelled. `accepted` and `driver_assigned` are stored as `dispatched`. The state machine file defines the exact allowed transitions.

## Authentication

- API bearer tokens; lifetime set by `API_TOKEN_TTL_MINUTES` (480 in the example file).
- Customers sign in with an emailed code or a password. Staff and drivers use email and password.
- Rate limits cover login, sign-in codes, password recovery and most public submissions.

## Integrations

| Service | Use | Configured in |
|---|---|---|
| Stripe | Admin-side payment intent creation; signed, duplicate-safe webhook at `/api/v1/webhooks/stripe` | Admin → Settings → Integrations, or environment |
| Google Maps / Places | Address entry, service area | Admin → Settings → Integrations |
| Brevo | Transactional email | Environment |
| SMS | Settings fields exist; no sending code was found | [TO CONFIRM] |
| DocuSign | Settings fields exist; no signing code was found | [TO CONFIRM] |

No client-side Stripe card form was found in the web or mobile apps. [TO CONFIRM how customers pay.]

Uploaded career documents and influencer resumes are stored on the API server's local disk (`backend/storage/app`). `AGENTS.md` specifies S3-compatible private storage.

## Local setup

Requirements: PHP 8.2 or later, Composer, Node 20, MySQL, Flutter 3.38 (mobile only).

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate
php artisan db:seed --class=DatabaseSeeder
php artisan db:seed --class=SiteContentSeeder   # first install only: overwrites admin-edited content
php artisan archer:create-super-admin you@example.com
php artisan serve
```

In each of `src`, `apps/admin`, `apps/client` and `apps/driver`:

```bash
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000/api/v1` for each web app. Mobile apps take the API address as `--dart-define=API_BASE_URL=...`.

## Environment variables (names only)

| Group | Variables |
|---|---|
| Core | `APP_ENV`, `APP_DEBUG`, `APP_KEY`, `APP_URL` |
| App addresses | `CLIENT_URL`, `ADMIN_URL`, `ADMIN_APP_URL`, `CORS_ALLOWED_ORIGINS` |
| Database | `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` |
| Mail | `MAIL_MAILER`, `BREVO_API_KEY`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` |
| Stripe | `STRIPE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` |
| Maps | `GOOGLE_MAPS_BROWSER_KEY`, `GOOGLE_MAPS_SERVER_KEY` |
| Sessions and tokens | `API_TOKEN_TTL_MINUTES`, `ARCHER_ALLOW_DRIVER_PREVIEW` |
| Web apps (build time) | `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_CUSTOMER_PORTAL_URL` |

Password reset links use `ADMIN_APP_URL` (default: localhost), so set it in production. `ADMIN_URL` is a separate setting.

## Testing

```bash
cd backend
php artisan test
```

Result on 29 November 2026 (local, PHP 8.2.26): **232 passed**.

Mobile: `flutter test` in the shared package and both apps passed on 29 November. Web: `npx tsc --noEmit` passed for the admin, customer and driver apps; the website reports errors only in `examples/`. All four web apps compiled.
