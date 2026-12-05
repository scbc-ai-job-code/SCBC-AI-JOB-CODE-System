# Plugging CRG into the Unified 35-Module Portal

CRG is ONE module. It adds **no login, no layout, no Firebase init and no home page**. It renders inside your existing `MainLayout`.

## Folder structure
```
src/
├─ firebase.js                    SHARED (yours). Must export { auth, db, storage }. Config from env vars only.
├─ context/AuthContext.jsx        SHARED (yours). Single portal login.
├─ layouts/MainLayout.jsx         SHARED (yours): Unified 35-Module Portal sidebar, top header, <Outlet/>
└─ modules/
   └─ crg/                        THE ONLY NEW CODE
      ├─ index.jsx                CRGRoutes + crgNavItem + crgSubNavItems (what you plug in)
      ├─ constants.js             statuses, documents, steps, limits
      ├─ hooks/                   useCRGUser (ADAPTER to your AuthContext), useCRGApplications, useCRGApplication
      ├─ services/crgService.js   all Firestore / Storage calls
      ├─ utils/                   workflow (permissions + state machine), validation, fees, formModel, objectPath, format
      ├─ components/              Field, DynamicList, DocumentUploader, StepIndicator, StatusBadge, KpiCards, panels...
      ├─ form/                    Step1Company ... Step6Fees
      ├─ pages/                   CRGDashboard.jsx, CRGDocuments.jsx, CRGPayments.jsx, CRGReports.jsx, CRGForm.jsx, CRGViewVerify.jsx
      └─ __tests__/logic.test.js  node --test
```
Outside `src/`: `firestore.rules`, `storage.rules`, `firestore.indexes.json`, `.env.example`, `firestore.rules.test.mjs`.

## 3 steps to integrate
1. **Router** (inside the route that renders `MainLayout`, behind your existing auth guard):
   ```jsx
   import { CRGRoutes } from './modules/crg';
   <Route path="/crg/*" element={<CRGRoutes />} />
   ```
2. **Sidebar** (same config your other Unified 35-Module Portal modules use):
   ```js
   import { crgNavItem, crgSubNavItems } from './modules/crg';   // { code:'CRG', label:'Company Limited by Guarantee', path:'/crg', roles:['staff','admin'] }
   ```
   Show `crgNavItem` for both roles (and optionally `crgSubNavItems` for direct workspace links); the module hides restricted actions per role by itself.
3. **Adapter**: open `modules/crg/hooks/useCRGUser.js` and map your `useAuth()` result to `{ uid, name, email, role }`.
   Role must come from `users/{uid}.role` ('staff' | 'admin'). This is the only file that knows your auth shape.

If your project is **Create React App**, change `import.meta.env.VITE_*` to `process.env.REACT_APP_*` in YOUR firebase.js (the reference `src/firebase.js` shows it). If you already have a Firebase init file, do not add a second one: just make sure the import path in `services/crgService.js` (`'../../../firebase.js'`) points to it.

## Design reuse
Every component uses plain Bootstrap 5 classes (`card`, `table`, `badge`, `btn`, `nav-pills`, `progress`, `alert`) so it inherits your CRP theme. If CRP has shared components (PageHeader, StatusBadge, Stepper, Modal), swap the imports in `components/` one by one; the props are small on purpose.

## Deploy rules (merge, do not overwrite, your existing rules)
```
firebase deploy --only firestore:rules,firestore:indexes,storage
```
Staff list queries MUST filter `where('createdBy','==',uid)` (the service already does); Firestore rejects unfiltered staff queries by design.

## Make the next module (e.g. F20) the same way
Copy `modules/crg` to `modules/<code>`, then change only: `constants.js` (collection, statuses, documents, steps), `utils/validation.js`, `utils/workflow.js` (transitions), the `form/Step*.jsx` fields, and the rules block for the new collection. Routing, adapter, service pattern, dashboard, role guard and ownership rules stay identical.

## Run the checks
```
npm test
npm run build
npm run test:rules   # requires Firebase Emulators + Java
```
