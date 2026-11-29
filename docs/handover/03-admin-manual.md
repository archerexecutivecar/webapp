# Admin and dispatch manual (DRAFT)

Address: `https://admin.archerexecutivecar.com`

This draft is based on the menu, permissions and screen labels in the code. The steps have not been walked through in a running system, and screenshots are still to be added.

## Signing in

Sign in with your work email and password. Use **Forgot password** to receive a reset link. You only see the menu items your role allows.

## Roles

| Role | Can work with |
|---|---|
| Super Admin | Everything |
| Operations Manager | Rides, dispatch, drivers, tiers, fleet, pricing, reports, audit, settings, security, careers; views payments |
| Dispatcher | Dashboard, rides and dispatch; views drivers and security |
| Driver Manager | Drivers and driver switches, tiers, careers; views security |
| Finance/Payroll | Payments, payroll, reports, financial audit events; views rides and drivers |
| Content Editor | Website content |
| Content Publisher | Website content and publishing |
| Driver | My Assigned Rides and own profile |

## Operations

| Screen | What you do there |
|---|---|
| Dashboard | Review "Needs Attention" items and live dispatch activity |
| Ride requests | Review the dispatch queue, create a phone booking, offer or allocate a driver, record a signed agreement, update ride status, view driver close-out |
| Reports | Search and filter rides by date, view status history, export |
| Clients | Create client accounts, set preferred driver and notes, manage client cars, view ride history, reset a client's password and sign them out |
| Drivers | Add chauffeurs, set tier and operating modes (fleet, client car, owner-operator), record owner vehicle expiry dates, view history and earnings |
| Careers & Applicants | Create job openings, review applications, add internal notes, convert an applicant to a driver |
| Customer notices | Review ride notifications to customers |

### Ride progress

New request → Offered to driver → Driver assigned → Ride in progress → Completed (or Cancelled). Completed and cancelled rides cannot be reopened.

## Money

| Screen | What you do there |
|---|---|
| Payments & earnings | View collected amounts, driver pay and tips, sales tax, card fees and profit; test a price with the quote simulator |
| Weekly payroll | Review payouts and carried balances, record a check or ACH payment, export NACHA / CSV |

Recording a disbursement is a record of payment; confirm separately that the money was sent. [TO CONFIRM the export format is accepted by Archer's bank.]

## Fleet and settings

| Screen | What you do there |
|---|---|
| Fleet & availability | Add or remove vehicles, set class, size and plate, block out time |
| Vehicles & rates | Manage classes, sizes, tiers, driver hourly pay, rates, booking fee, sales tax, card fees, tip suggestion and minimums. Rate changes affect new quotes and are audit-logged |
| Settings | Minimum booking notice, alert and cancellation windows, notification channels, driver button labels |
| Settings → Brand | Brand details and social links |
| Settings → Careers | Turn the public careers portal on or off |
| Settings → Integrations | Maps keys, operating countries and service area, Stripe |

**Caution:** "Reset sample data" on the Settings screen overwrites your platform settings with the original prototype defaults. Do not use it.

## Website and social

| Screen | What you do there |
|---|---|
| Page Content | Edit website content documents |
| Tiers | Edit the tiers of service shown publicly |
| Testimonials | Add reviews and choose which are shown |
| CMS Pages | Edit pages and sections |
| Archer Social Club | Publish posts and events, moderate comments, view members, page settings |

Website content can take about a minute to refresh.

## Security services

| Screen | What you do there |
|---|---|
| Security leads | Record and update enquiries, convert a lead to a contract |
| Contracts & shifts | Create contracts and shifts, assign drivers (times are New Jersey time) |
| Swap approvals | Log, approve or decline shift swaps |
| Credentials | Record driver credentials and expiry dates |
| Announcements | Publish announcements |

## Good practice

- Give each person their own account with the least access needed.
- Use a strong, unique password for each driver account.
- Never share integration keys by email or chat.
