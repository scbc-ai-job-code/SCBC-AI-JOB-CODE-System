# CRG Module — Company Limited by Guarantee Registration

Complete **CRG (Company Limited by Guarantee)** module built with React, Vite, Bootstrap 5, and Firebase (Auth, Cloud Firestore, and Cloud Storage) for integration into the **Unified 35-Module Internal Staff Web Application**.

## Module Exports & Portal Integration

`src/modules/crg/index.jsx` exports the two integration primitives required by the Unified Portal:

1. **`CRGRoutes`**: React Router route tree (`index`, `new`, `:id/edit`, `:id`, `*`). Mount inside your existing `<MainLayout>` route behind your portal auth guard:
   ```jsx
   import { CRGRoutes } from './modules/crg';

   <Route element={<MainLayout />}>
     <Route path="/crg/*" element={<CRGRoutes />} />
   </Route>
   ```
2. **`crgNavItem`**: Sidebar navigation entry:
   ```js
   { code: 'CRG', label: 'Company Limited by Guarantee', path: '/crg', roles: ['staff', 'admin'] }
   ```
3. **Auth Adapter (`src/modules/crg/hooks/useCRGUser.js`)**: Maps your portal's `useAuth()` hook into `{ uid, name, email, role }`, reading `role` (`'staff'` | `'admin'`) from `users/{uid}.role` and blocking inactive accounts (`active === false`).
4. **Shared Firebase Init**: `src/modules/crg/services/crgService.js` imports `{ db, storage }` from `../../../firebase.js`. When integrating into the Unified Portal, copy `src/modules/crg/` into your portal's `src/modules/crg/` and point that import to your portal's existing Firebase initialization file (do not duplicate Firebase init or `AuthContext`).

See [docs/INTEGRATION.md](docs/INTEGRATION.md) and [docs/DATA_SCHEMA.md](docs/DATA_SCHEMA.md) for full integration and schema details.

## Implemented Features

   - `CRGDashboard.jsx`: Dashboard overview (6 KPI cards, search, status filter) plus dedicated sidebar views for All Applications, Pending Verification, Corrections Required, eROC Submission, and BO Submission.
   - `CRGDocuments.jsx`: Document checklist overview, per-category status, preview, and download across applications.
   - `CRGPayments.jsx`: Fee and payment tracking overview with financial totals and payment status filter.
   - `CRGReports.jsx`: Status pipeline breakdown, payment collection summary, province distribution, and CSV export.
- **Six-Step Application Wizard (`CRGForm.jsx`)**:
  1. **Company & Client**: Client name, NIC/Passport, phone, email; primary & alternative company names, guarantee objectives, registered address, province, and district (all 9 Sri Lankan provinces & 25 districts).
  2. **Members**: Dynamic add/remove member rows (name, NIC/Passport, address, contact, guarantee amount) with live total guarantee calculation.
  3. **Directors & Secretary**: Dynamic director rows (name, NIC/Passport, address, email, phone, consent checkbox) and Company Secretary details (name, registration no./NIC, address, contact).
  4. **Beneficial Owners**: Dynamic BO rows (full name, NIC/Passport, nationality, address, nature of control).
  5. **Documents**: Required uploads for NIC/Passport copies (multiple), Signed Form 5, Signed Form 18, Signed Form 19, Articles of Association (AOA), and Name Approval Letter; PDF/JPG/PNG type & 10 MB size validation; inline preview modal, download, replace, and delete integrated with Firebase Storage.
  6. **Fees & Payments**: Government Fee, Service Fee, auto-calculated total (LKR), payment status (`Unpaid`, `Partial`, `Paid`), payment date, and receipt/reference number.
- **Admin Review & Verification (`CRGViewVerify.jsx`, `AdminReviewPanel.jsx`)**:
  - View full application details, preview/download uploaded documents, and view immutable status history timeline.
  - Approve (`Ready for eROC Submission`) after verifying details and documents, or Return for Correction (`Correction Required`) with mandatory remarks.
- **Exact 7-Status Workflow & Manual External Tracking**:
  - `Draft` -> `Pending Verification` -> `Correction Required` / `Ready for eROC Submission` -> `Submitted to eROC` (eROC reference no. & submission date) -> `Pending BO Submission` (Company Registration no.) -> `Completed` (BO reference no. & submission date).
  - External eROC and BO portal submissions are manual; staff record the references and dates in the application.

## Firebase Configuration & Environment Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Populate all six Firebase Web App keys from **Firebase Console > Project Settings > Your Apps**:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
3. Create staff/admin user records in Firestore at `users/{uid}` (via Firebase Console or Admin SDK; client writes to `users/{uid}` are blocked by `firestore.rules`):
   ```json
   {
     "role": "staff",
     "displayName": "Staff Name",
     "active": true
   }
   ```
   Use `"role": "admin"` for admin reviewers.

## Commands to Install, Run, Test & Build

```bash
# Install dependencies
npm install

# Run standalone local dev harness (http://localhost:5173/crg)
# Opens the dark-themed CRG Dashboard directly in Dev Demo Mode (with Staff / Admin role switcher).
npm run dev

# Run unit & workflow/validation logic tests
npm test

# Production build
npm run build
```

## Firebase Rules & Indexes Deployment

Merge the `crg_applications`, `counters`, and `users` rules from `firestore.rules` and the `/crg/{appId}/{docType}/{fileName}` rules from `storage.rules` into your portal's rules files (do not overwrite rules belonging to other modules), then deploy:

```bash
firebase deploy --only firestore:rules,firestore:indexes,storage
```

## Local Testing with Firebase Emulators (Auth, Firestore & Storage)

If your Firebase Cloud Storage bucket is not yet provisioned (e.g., Spark/unupgraded project or CORS not configured), do **not** bypass Storage in production. You can test full Firestore + Storage uploads locally with the Firebase Emulator Suite:

1. Set `VITE_USE_FIREBASE_EMULATORS=true` in `.env` (with dummy or project `VITE_FIREBASE_*` values).
2. Start the emulators:
   ```bash
   npx firebase emulators:start --only auth,firestore,storage
   ```
3. Run security rule tests (requires Java 17+ / 21+):
   ```bash
   npm run test:rules
   ```

## Known Limitations / Operational Notes

- **Cloud Storage Provisioning & CORS**: Firebase Storage uploads require Cloud Storage to be enabled/provisioned for the Firebase project and (if downloading blobs cross-origin) bucket CORS configured. If Storage is not provisioned on the target project, uploads fail explicitly with an actionable `CRGError` instead of faking success; use the local Firebase Storage Emulator for offline testing.
- **External eROC / BO Portals**: eROC and Beneficial Ownership submissions are manual external processes in Sri Lanka; this module records staff-entered reference numbers, company registration numbers, and dates rather than calling external government APIs.
- **Standalone Dev Harness (`src/dev/*`, `src/main.jsx`, `src/firebase.js`, `src/context/AuthContext.jsx`)**: Included only so this repository can build and run standalone for testing. When integrating into the Unified 35-Module Portal, copy `src/modules/crg/` and use the portal's existing `MainLayout`, `AuthContext`, and `firebase.js`.
