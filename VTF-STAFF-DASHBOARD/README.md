# VTF Staff Dashboard — Sri Lanka VAT filing preparation (staff only)

React + Vite frontend · Firebase Firestore · Cloud Functions · Cloud Storage.
**No login. No payments.** `npm run dev` opens the dashboard directly.

> Internal preparation and management tool. It is **not** an IRD-approved calculator and does **not** file returns with the IRD.
> Verify all rates and rules at https://www.ird.gov.lk/ (Settings → tax rules are administrator-configurable).

## What it does
Customers (unique TIN) → per-period VAT filings (monthly or quarterly, per-customer cycle) → sales / purchase / credit / debit entries →
server-side VAT calculation (VAT-inclusive & exclusive, zero-rated, exempt, imports, eligible vs non-creditable input VAT, apportionment, adjustments) →
status workflow (Draft → In Progress → Ready for Review → Under Review → Correction Required → Resubmitted → Completed → Amended) with history,
document uploads, customer history, reports (CSV / print-to-PDF), in-app notifications, audit logs, configurable tax rates and due-date rules.

## Architecture (important — read this)
* There is **no authentication**, so Firestore/Storage security rules cannot distinguish staff from the public.
  Therefore `firestore.rules` and `storage.rules` **deny all direct browser access**.
* The browser talks to **one callable Cloud Function, `api`** (functions/src/index.js → handlers.js), which uses the Admin SDK and validates everything:
  duplicate TIN, duplicate filing (deterministic doc id = customer + period), status transitions, locked completed filings, upload type/size (magic-byte check), VAT maths.
* The React app never calculates the final VAT: it displays what `functions/src/vatCalc.js` returns.
* "Working as" (top of the sidebar) only stamps a staff name on edits and audit logs. It is **not** a security control.

### Security caveat of the no-login design
Anyone who can reach your deployed `api` function URL (and knows the web config) can call it. Do not publish the app URL openly.
Before real customer data goes in, restrict access (e.g. host on an office network/VPN, Firebase App Check, or Cloud Run/IAM or IP restrictions in front of the function), or add authentication later.
Never put a service-account key in the frontend (none is used or required).

## Folder map
```
frontend/   React app (pages, layouts, components, context, services, utils, styles)
functions/  Cloud Functions: src/vatCalc.js (VAT engine), periods.js, workflow.js, validate.js, handlers.js, index.js; scripts/seed.js
tests/      unit (runs anywhere), integration + rules (need Firebase emulators)
firestore.rules  storage.rules  firestore.indexes.json  firebase.json  .firebaserc.example  .env.example
```
Firestore collections: users (staff), customers, vatFilings, salesInvoices, purchaseInvoices, filingDocuments, filingStatusHistory, notifications, auditLogs, taxRates, systemSettings.

## Scripts (run from the project root)
| Command | Purpose |
|---|---|
| `npm install` | installs root + frontend + functions |
| `npm run dev` | starts Vite and opens the dashboard |
| `npm run dev:local` | emulators + Vite together (no billing needed) |
| `npm run seed:local` | fictional sample data into the emulator |
| `npm test` | unit tests (VAT engine, periods, workflow, validation) |
| `npm run test:integration` / `test:rules` | emulator-based tests |
| `npm run deploy:backend` | deploy rules, indexes, storage rules, functions |

## Test status (honest)
* **Executed:** 28 unit tests (VAT calculation incl. the 100,000 / 9,000 example, inclusive/exclusive, zero-rated, exempt, credit/debit notes, eligibility, apportionment, rate changes, periods, due dates, status workflow, customer validation) — all pass. Frontend source was syntax-checked and its internal imports resolved with esbuild.
* **Written but NOT executed in the build environment** (no network / no Firebase emulators there): integration tests (duplicate TIN, duplicate filing, workflow, locking, amendments), Firestore/Storage rules tests, the full Vite build, and the Cloud Functions in a live or emulated project. Run `npm run test:integration` and `npm run test:rules` after setup, and expect to fix small issues on first run.

## Not implemented / limits
* No payment functionality of any kind (by requirement) and no login/roles (by requirement).
* PDF export = browser "Print / Save as PDF" (print stylesheet); CSV export is a direct download.
* Documents are limited to ~5 MB each (they pass through the callable function as base64).
* Search uses Firestore prefix queries (name, TIN, VAT no., phone); filing-list filters beyond the main one are applied after fetching up to 1,000 records — fine for an office, revisit for very large volumes.
* TIN / VAT-number formats are validated loosely by configurable regex because exact IRD formats must be verified by you.
