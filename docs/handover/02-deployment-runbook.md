# Deployment and operations runbook (DRAFT)

Derived from `.github/workflows/` and the packaging scripts. It has **not** been verified against the live servers.

## Warning

A push to `main` that changes an app's folder **deploys that app automatically**. Back up first and merge deliberately.

## Automated workflows

| Workflow | Trigger paths | What it does |
|---|---|---|
| `deploy-api.yml` | `backend/**` | Runs tests, then on the server: `git pull`, `composer install --no-dev`, `migrate --force`, config and route cache, cache clear |
| `deploy-frontend.yml` | `src/**` | Builds the website package, copies it over SSH, restarts PM2 `archer-website` |
| `deploy-admin.yml` | `apps/admin/**`, packaging script | Builds, copies, restarts PM2 `archer-admin` |
| `deploy-client.yml` | `apps/client/**`, packaging script | Builds, copies, restarts PM2 `archer-client` |
| `build-mobile-apks.yml` | `mobile/**` or manual | Tests and builds Android packages; kept as workflow artifacts for 14 to 30 days |
| `smoke.yml` | Pull requests, `main` | Backend tests; type checks for admin, client and driver |

Each deploy workflow can also be run manually. There is no driver web app deployment and no iOS build.

### Repository secrets

`SERVER_HOST`, `SERVER_USER`, `SERVER_PASSWORD` or `SERVER_SSH_KEY`, `SERVER_SSH_PORT`, `API_DEPLOY_PATH`, `ADMIN_DEPLOY_PATH`, `CLIENT_DEPLOY_PATH`, `FRONTEND_DEPLOY_PATH`.

## Before production use

1. Set the repository variable `PUBLIC_SITE_URL` to the production site. Unset, admin and customer app builds link to staging; the website build uses `https://archerexecutivecar.com` for its metadata and sitemap.
2. Set the repository variable `SITE_INDEXABLE` to `true`. Otherwise the website package writes a `robots.txt` that blocks search indexing. Remove both variables if the same repository goes back to building staging. Re-run the three web deploy workflows after changing variables.
3. The website package ships an empty SQLite template for Prisma. [TO CONFIRM whether production needs it and where `DATABASE_URL` points.]
4. The deploy jobs for the web apps do not wait for the tests or type checks.
5. The API workflow takes no database backup.

## Release procedure

1. Confirm tests pass.
2. Back up the database and `backend/storage/app`.
3. Merge to `main`, or run the workflows: API first, then Admin, Customer app, Website.
4. If roles or permissions changed: `php artisan db:seed --class=DatabaseSeeder --force`.
5. Check `https://api.archerexecutivecar.com/api/v1/health` returns `ok`.
6. Sign in to Admin, request a quote, and confirm a sign-in code email arrives.

Do **not** re-run `SiteContentSeeder` on production: it overwrites content edited in Admin.

## Manual package (no CI)

```powershell
node tools/package-next-app.mjs admin --api=https://api.archerexecutivecar.com/api/v1 --site=https://archerexecutivecar.com
```

```powershell
node tools/package-next-app.mjs client --api=https://api.archerexecutivecar.com/api/v1 --site=https://archerexecutivecar.com
```

Upload the zip contents to the host's Node.js app folder; the start command is `npm start`. `NEXT_PUBLIC_*` values are fixed at build time.

Without shell access, SQL scripts exist in `backend/database/manual/` and `docs/database/`. They cover only some migrations, so check which have run before using them.

## First-time server setup

- Production environment: `APP_ENV=production`, `APP_DEBUG=false`, `MAIL_MAILER=brevo`, explicit `CORS_ALLOWED_ORIGINS`.
- Create the first administrator: `php artisan archer:create-super-admin <email>`.
- Add the scheduler to cron. It releases security shifts daily at 02:00:

```bash
* * * * * cd /path/to/backend && php artisan schedule:run >> /dev/null 2>&1
```

- Enter Stripe and Maps keys in Admin → Settings → Integrations. Register the Stripe webhook URL.
- **Back up `APP_KEY` securely.** Stored integration secrets are encrypted with it and cannot be read if it is lost.

## Rollback

No automated rollback exists.

1. Revert the faulty commit on `main`, which redeploys.
2. If a migration must be undone, restore the pre-release database backup. Do not assume `migrate:rollback` is safe.

## Backups and monitoring

| Item | Value |
|---|---|
| Database backup schedule and retention | [TO CONFIRM] |
| Uploaded files backup | [TO CONFIRM] |
| Restore last tested | [TO CONFIRM] |
| Uptime monitoring | [TO CONFIRM] (health endpoint above) |
| Server logs | `backend/storage/logs/`; `pm2 logs <name>` |

## Troubleshooting

| Symptom | Check |
|---|---|
| Browser shows CORS errors | The app's address is in `CORS_ALLOWED_ORIGINS`; re-cache config |
| No emails | `MAIL_MAILER`, `BREVO_API_KEY`, verified sender, Admin email notification setting |
| Web app calls the wrong API | Rebuild with the correct `NEXT_PUBLIC_API_BASE_URL` |
| Stripe webhook returns 503 | Webhook secret is not configured |
| Security shifts not opening | Cron scheduler is running |
| New menu item or permission missing | Run `DatabaseSeeder` |
