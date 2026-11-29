# Open items and known issues (DRAFT)

As of 29 November 2026. Items from the 14 November QA notes are listed as last recorded unless marked as rechecked. Live checks on 29 November were limited to public endpoints.

## A. Must resolve before handover (engineering)

| # | Item | Evidence |
|---|---|---|
| E1 | Admin menu and API permissions differ for Archer Social Club: the menu shows for `content.edit` or `settings.manage`, the API requires `careers.manage` or `settings.manage`. A Content Editor would see the menu and be refused. Archer to confirm who should have access | `navigation.php`, `routes/api.php` |
| E2 | Uncommitted changes in the mobile apps and website booking forms | `git status`, 29 Nov |
| E3 | At go-live, set GitHub Actions variables `PUBLIC_SITE_URL` (production site) and `SITE_INDEXABLE=true`. Until then admin and customer app links point to staging and website builds block indexing. On 29 Nov the main domain still served a WordPress site | Deploy workflows, live check |
| E4 | On 29 Nov `staging.archerexecutivecar.com/robots.txt` allowed search engines. Redeploy staging and recheck; if unchanged, find how staging is being deployed | Live check |
| E5 | Cron entry for the scheduler must be confirmed on the server | Not in repository |
| E6 | Uploaded applicant documents are on local disk, not S3-compatible storage as `AGENTS.md` specifies | Career and influencer controllers |
| E7 | Driver password minimum is 6 characters (administrator setup requires 12) | `DriverController` |
| E8 | Fixed 29 Nov (not yet deployed): `POST /api/v1/ride-requests` now uses the public submission rate limit | `routes/api.php` |
| E9 | Fixed 29 Nov: removed unused `booking-panel.tsx`, `header.tsx` and `services-menu.tsx`. Other unused website components remain | Import scan |
| E10 | Partly fixed 29 Nov: README outdated lines corrected; its feature list and tables still need review | `README.md` |
| E11 | No driver web app deployment and no iOS build pipeline | Workflows |
| E12 | CI now signs Android builds when `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` secrets exist. Archer or the team must create the keystore and add them. Workflow not yet run | Mobile workflow |
| E13 | Fixed 29 Nov (not yet deployed): reset button removed from Settings. The API reset route still exists | Admin settings screen |
| E14 | iOS location handler added and background permission text removed 29 Nov. **Not compiled or tested: needs a Mac and a device.** Both platforms send location only while the app is running | `AppDelegate.swift`, `MainActivity.kt` |
| E15 | Mobile builds without `API_BASE_URL`, including local web runs, now default to the live API (uncommitted change) | `api_client.dart` |
| E16 | Dependency audit after 29 Nov updates: backend, admin, customer and driver apps report none; website has 4 high in the Prisma dependency chain, which need a breaking upgrade | `composer audit`, `npm audit` |
| E17 | Fixed 29 Nov: website type errors cleared outside `examples/`. `ignoreBuildErrors` is still on | `tsc` |
| E18 | The live API's site content still returns `[ARCHER TO CONFIRM]` placeholders | `GET /api/v1/site`, 29 Nov |

## B. Confirm scope

| # | Question |
|---|---|
| S1 | Are SMS notices in scope? Settings exist and the default channel mentions SMS, but no sending code was found |
| S2 | Is DocuSign in scope? Settings exist, but no signing code was found |
| S3 | How do customers pay? No client-side card form was found |
| S4 | Are the Flutter apps part of this delivery, and who publishes them? |

## C. Content Archer must supply

The placeholder scan on 29 November reported 21 matches in source files. At least one is a code identifier rather than a placeholder (`influencer-apply-client.tsx`, and similar `confirm` variables may also be counted). The real ones cover:

- Tier 4 credentials and assignments
- Wi-Fi availability
- Advance notice period
- Airport price inclusions (tolls and fees)
- Pricing outside New Jersey
- Client Car insurance wording and vehicle limits
- Concierge lead time
- Corporate billing (one note still names Square)

Fleet capacity and photos were also outstanding on 14 November. Run both checks against production before launch:

```powershell
node tools/check-placeholders.mjs
```

```powershell
php artisan site:placeholders
```

## D. Decisions from the 14 November QA notes

| Ref | Decision | Status |
|---|---|---|
| BUG-009 | Tier 4 vehicle-size rates | A later migration corrects them, citing Archer's 15 November pricing logic. Confirm on production |
| BUG-012 | Whether a sedan class exists | [TO CONFIRM] |
| BUG-020 | Tier 4 bookable online or by call only | [TO CONFIRM] |
| BUG-022 | Gratuity policy | [TO CONFIRM] |
| BUG-023 | Separate pages for security services | [TO CONFIRM] |
| BUG-024 | Sixth homepage service card | [TO CONFIRM] |
| BUG-025 | Point-to-point rates for other sizes | Later migrations add some fare rates; [TO CONFIRM] |
| BUG-027 | Google/Apple sign-in | [TO CONFIRM] |
| BUG-029 | Footer copyright years | [TO CONFIRM] |

## E. Launch and legal

- Counsel review of legal pages and final cancellation terms.
- Stripe live keys and webhook verification.
- Verified email sender.
- Remove sample testimonials and demo accounts.
- Remove `backend/.env` and old archives from any copy shared outside Git; a pattern scan of Git history on 29 November found no secrets.
