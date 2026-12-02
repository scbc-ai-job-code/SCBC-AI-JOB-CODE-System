# SCBC Staff Portal (React + Firebase)

## 1. Firebase console (console.firebase.google.com)
1. Create a project.
2. Authentication > Sign-in method > enable **Email/Password**.
3. Firestore Database > Create database (production mode).
4. Storage > Get started. Storage needs the **Blaze (pay as you go)** plan. Set a budget alert.
5. Project settings > Your apps > Web app. Keep the config values.

## 2. First admin (once)
1. Authentication > Users > Add user (your email and a strong password). Copy the **User UID**.
2. Firestore > Start collection `users` > Document ID = that UID, with fields:
   - `name` (string), `email` (string), `role` (string) = `admin`, `active` (boolean) = `true`

## 3. Run on your computer
    npm install
    copy .env.example .env      (then paste your config values into .env)
    npm run dev

## 4. Publish security rules (required) and the site
    npm install -g firebase-tools
    firebase login
    firebase use --add
    firebase deploy --only firestore:rules,storage
    npm run build
    firebase deploy --only hosting

If the Storage deploy asks to grant permission to read Firestore, answer Yes.

## 5. SOP files
Log in as admin > Job codes > choose a code > "Upload / replace SOP". SOPs are stored in Firebase Storage,
not in the code, so they never go to GitHub.

## Not carried over from the old systems
- Sinhala / Tamil automatic company name filling (type them by hand)
- Generated PDF reports (use "Print / save as PDF" on the Review step)
- Public About, Resources, FAQ, Contact pages
- Application reference numbers and status history
- Existing MySQL data
