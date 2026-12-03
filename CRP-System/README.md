# Company Registration Portal (CRP-System)

React + Vite + Firebase Company Registration Portal.

## Features
- **Dashboard (`/dashboard`)**: Live Firestore stats (`Total`, `Pending`, `Draft`, `Submitted`), registrations table with status badges, and quick creation (`QCRP-2026-XXXXXX`).
- **8-Step Registration Wizard (`/register/:id`)**:
  1. Company Registration (with Sinhala & Tamil transliteration suggestions + cascading Sri Lanka Province → District → DS Office)
  2. Directors
  3. Stakeholders
  4. Company Secretary
  5. Beneficial Ownership
  6. Registered Office
  7. Document Upload (free Spark-plan Firestore chunked file storage up to 5MB)
  8. Review & Submit
- **Review (`/review/:id`)**: Full summary in `.report-paper` with completeness validation and application submission.

## Setup
```bash
npm install
cp .env.example .env   # Fill in your VITE_FB_* Firebase config values
npm run dev
```

Deploy `firestore.rules` to your Firebase project so `/registrations/{document=**}` read/write is permitted.
