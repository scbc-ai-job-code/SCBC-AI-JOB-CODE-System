# LPR (Loan Purpose Report) System

A dark-themed React + Vite + Tailwind CSS application for capturing, reviewing, and exporting Sri Lankan Loan Purpose Reports (LPR) with Firebase Authentication, Cloud Firestore, Firebase Storage, and `jsPDF` + `jspdf-autotable` PDF export.

---

## 1. Project Setup

### Prerequisites
- Node.js 18+ and npm

### Installation & Local Development
```bash
npm install
npm run dev
```

### Production Build
```bash
npm run build
npm run preview
```

> **Local Demo Mode:** When Firebase environment variables are left blank or use placeholder values, the app runs in **Local Demo Mode** using `localStorage` so you can test the 10-step wizard, dashboard, client detail view, and PDF export immediately.

---

## 2. Environment Variables (`.env`)

Copy `.env.example` to `.env` in the project root and populate your Firebase project credentials:

```bash
cp .env.example .env
```

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

All six keys are read by `src/services/firebase.js`.

---

## 3. Firebase Setup Steps

1. **Create a Firebase Project** in the [Firebase Console](https://console.firebase.google.com/).
2. **Register a Web App** under Project Settings and copy the SDK config values into `.env`.
3. **Enable Authentication**:
   - Go to **Build → Authentication → Sign-in method**.
   - Enable **Email/Password** and create officer user accounts.
4. **Create Cloud Firestore Database**:
   - Go to **Build → Firestore Database → Create database**.
   - Deploy `firestore.rules` (note: if using the sequential ID counter at `counters/clients`, ensure authenticated users also have read/write access to `counters/{counterId}` in your production rules if needed).
5. **Enable Firebase Storage**:
   - Go to **Build → Storage → Get started**.
   - Deploy `storage.rules` for document uploads (`NIC Copy`, `Address Proof`, `Bank Statement`, `Quotation`, `Other Documents`).
6. **Deploy Security Rules via Firebase CLI** (optional):
   ```bash
   firebase deploy --only firestore:rules,storage
   ```

---

## 4. Folder Structure

```text
lpr-system/
├── .env.example
├── firestore.rules
├── storage.rules
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── App.jsx                      # React Router routes (/login, /dashboard, /client/new, /client/:id)
    ├── index.css                    # Tailwind CSS v4 entry and responsive layout rules
    ├── main.jsx                     # App bootstrap importing index.css and styles/lpr.css
    ├── components/
    │   ├── CascadingDropdown.jsx    # Controlled select dropdown for Province -> District -> DS
    │   ├── FileUpload.jsx           # Firebase Storage resumable uploader with progress & image preview
    │   ├── Layout.jsx               # Topbar, sidebar navigation, and portal shell
    │   ├── ProgressBar.jsx          # "Step X of Y" gold-to-emerald progress bar
    │   ├── SearchableDropdown.jsx   # Type-ahead searchable input (max 50 matches + manual entry)
    │   ├── SignaturePad.jsx         # HTML5 canvas signature capture (base64 PNG)
    │   └── StatusBadge.jsx          # Pending / Complete / Draft status badge
    ├── config/
    │   ├── formFields.json          # 49 fields across 10 wizard sections
    │   └── sriLankaData.json        # Provinces, Districts, and placeholders for DS/GN divisions
    ├── context/
    │   └── AuthContext.jsx          # Firebase Auth state + Local Demo Mode fallback
    ├── pages/
    │   ├── ClientDetail.jsx         # Read-only dossier, inline editor, PDF export, delete
    │   ├── Dashboard.jsx            # Stats cards, status filters, search, client table
    │   ├── Login.jsx                # Email/password login with show-password toggle
    │   └── NewClient.jsx            # 10-step wizard, auto-calculations, 30s localStorage auto-save
    ├── services/
    │   ├── firebase.js              # Firebase v9 modular initialization (auth, db, storage)
    │   ├── firestore.js             # Firestore CRUD (createClient, getClients, getClient, updateClient, deleteClient)
    │   ├── lprService.js            # Shared service facade & currency formatting
    │   └── pdfExport.js             # Re-exports generateLPRReport
    ├── styles/
    │   └── lpr.css                  # Dark theme variables, glass cards, buttons, form & wizard styles
    └── utils/
        ├── calculations.js          # Age, expense total, project cost, and funding gap calculations
        ├── generatePDF.js           # jsPDF + jspdf-autotable Loan Purpose Report generator
        ├── idGenerator.js           # Atomic LPR-1001, LPR-1002... counter via Firestore transaction
        ├── locationHelpers.js       # Helpers for provinces, districts, DS, and GN divisions
        └── validations.js           # Sri Lankan NIC, 07XXXXXXXX phone, email, required checks
```

---

## 5. How to Add DS & GN Data Later

`src/config/sriLankaData.json` currently contains all 9 provinces and 25 districts with empty `dsDivisions` and `gnDivisions` objects.

To populate **Divisional Secretariat (DS) Divisions** and **Grama Niladhari (GN) Divisions**:

1. Open `src/config/sriLankaData.json`.
2. Add DS divisions under `"dsDivisions"` keyed by **District name**:
   ```json
   "dsDivisions": {
     "Colombo": ["Colombo", "Thimbirigasyaya", "Dehiwala", "Ratmalana"],
     "Kandy": ["Kandy Four Gravets", "Gangawata Korale", "Peradeniya"]
   }
   ```
3. Add GN divisions under `"gnDivisions"` keyed by **DS Division name**:
   ```json
   "gnDivisions": {
     "Thimbirigasyaya": ["Kollupitiya", "Bambalapitiya", "Havelock Town", "Narahenpita"],
     "Kandy Four Gravets": ["Ampitiya North", "Ampitiya South", "Katukelle"]
   }
   ```

`src/utils/locationHelpers.js` (`getDsDivisions` and `getGnDivisions`), `CascadingDropdown`, and `SearchableDropdown` will automatically pick up the new entries with no code changes required.
