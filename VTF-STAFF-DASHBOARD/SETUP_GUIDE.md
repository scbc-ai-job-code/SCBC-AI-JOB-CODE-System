# Setup guide (Windows / PowerShell, beginner friendly)

There are two ways to run it. **Path A (emulators)** needs no billing and is the best way to try everything first. **Path B (real Firebase)** is for real use.

## 0. One-time installs
1. **Node.js 20 LTS** — https://nodejs.org (accept defaults). Check in PowerShell: `node -v` and `npm -v`.
2. **VS Code** — https://code.visualstudio.com
3. **Java JDK 17+** (only for Path A; the Firestore emulator needs it) — e.g. https://adoptium.net. Check: `java -version`.

## 1. Extract and open
1. Right-click `VTF-STAFF-DASHBOARD.zip` → *Extract All…* to e.g. `C:\Projects\`.
2. Open VS Code → *File → Open Folder…* → `C:\Projects\VTF-STAFF-DASHBOARD`.
3. Open the terminal: *Terminal → New Terminal* (PowerShell).

## 2. Install dependencies
```powershell
npm install
```
This installs the root tools, the `frontend` and the `functions` packages (a few minutes).
If PowerShell blocks scripts: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

---
## Path A — try it locally with the emulators (no Firebase account needed)
```powershell
Copy-Item frontend\.env.example frontend\.env
notepad frontend\.env        # set VITE_USE_EMULATORS=true  then save
```
Create `.firebaserc` so the CLI knows a demo project: 
```powershell
Set-Content .firebaserc '{ "projects": { "default": "demo-vtf" } }'
npm run dev:local
```
Browser opens at http://localhost:5173 (emulator UI: http://localhost:4000).
Optional sample data (second terminal): `npm run seed:local`
If document upload complains about a missing bucket in the emulator, set `$env:STORAGE_BUCKET="demo-vtf.appspot.com"` before `npm run dev:local`.

---
## Path B — real Firebase project
**Cloud Functions require the Blaze (pay-as-you-go) plan**, and Cloud Storage buckets on new projects do too. Normal use of a small office stays within the free allowances, but set a budget alert in Google Cloud.

1. Go to https://console.firebase.google.com → *Add project* → name it (e.g. `vtf-staff`). Analytics not needed.
2. **Firestore:** *Build → Firestore Database → Create database* → Production mode → choose a region (e.g. `asia-south1`).
3. **Storage:** *Build → Storage → Get started* → Production mode, same region.
4. **Do NOT enable Authentication** — this version has no login.
5. **Web app config:** *Project settings (gear) → General → Your apps → </> Web* → register app → copy the config values.
6. Configure the frontend:
```powershell
Copy-Item frontend\.env.example frontend\.env
notepad frontend\.env
```
   Fill the `VITE_FIREBASE_*` values from step 5; keep `VITE_USE_EMULATORS=false`. (These web values are not secrets.)
7. Log in to the Firebase CLI and link the project:
```powershell
npx firebase login
Copy-Item .firebaserc.example .firebaserc
notepad .firebaserc          # replace your-firebase-project-id with your project ID
```
8. Deploy rules, indexes and functions (index building can take a few minutes):
```powershell
npm run deploy:backend
```
   If it asks to enable APIs or upgrade to Blaze, follow the prompts.
9. Run the app:
```powershell
npm run dev
```
   The dashboard opens directly — no login screen.

## 3. First use
1. A yellow banner says there are no staff yet → **Staff → Add staff** → create yourself. You are selected under **Working as** automatically. (Add colleagues the same way; deactivate leavers.)
2. **Settings & tax rules:** a standard 18 % rate effective 1 Jan 2024 is created automatically on first load. Check/adjust it and the filing due-date rule (default: last day of the month after the period ends) against https://www.ird.gov.lk/.
3. **Customers → Register customer** (TIN is mandatory and must be unique). Choose *Monthly* or *Quarterly* (and the quarter cycle) per customer.

## 4. Test the full workflow
1. **New VAT filing** → pick the customer → choose year/month → *Create filing & continue* (a reference such as `VTF-2026-00001` is generated; a second filing for the same customer+period is refused).
2. **Sales:** add an invoice, e.g. standard-rated Rs. 100,000 VAT-exclusive. **Purchases:** add Rs. 50,000 with *Eligible input VAT* 9,000.
3. **VAT calculation:** you should see Output VAT 18,000, Eligible input 9,000, Net 9,000 → **VAT PAYABLE** (calculated by the server; fields are read-only).
4. **Documents & submit:** upload a PDF/JPG/PNG, then *Mark ready for review*.
5. Open the filing → **Review & actions:** *Start review* → *Request correction* (note required) → edit → *Resubmit* → *Start review* → *Approve*. The filing is now locked; use *Create amendment* for changes.
6. Check **Status history**, **Customers → profile** (history), **Reports** (CSV / Print), **Notifications**, **Audit logs**.
7. Next month: **New VAT filing** again for the same customer — the old record stays available.

## 5. Tests
```powershell
npm test                    # unit tests, no setup needed
npm run test:integration    # needs Java + emulators
npm run test:rules          # needs Java + emulators
```

## 6. Troubleshooting
* *"Backend not reachable"* banner → functions not deployed / emulators not running / wrong `.env`.
* *"The query requires an index"* error → run `npm run deploy:backend` again and wait for indexes to finish building (Firebase console → Firestore → Indexes).
* Upload fails → file must be PDF/JPG/PNG and ≤ 5 MB.
