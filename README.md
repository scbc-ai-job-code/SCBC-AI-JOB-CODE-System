# Company Registration Portal (project: QORVENA-CRP)

Flask + MySQL web application for preparing, submitting and tracking company registration applications in Sri Lanka.
Customers use a 10-step wizard (with saved drafts), upload documents, pay, and track status; staff review assigned
applications; admins manage everything.

> **Important:** QORVENA is a private service provider. It does **not** issue government certificates and is **not**
> connected to any live government system (DRC / e-ROC). Statuses such as "Submitted to DRC / e-ROC" and
> "Officially Approved" are set manually by staff after real-world confirmation. Prices are sample placeholders.
> The Privacy Policy / Terms are templates and must be reviewed by a lawyer.

## Status of this build (read this first)
This project was written in an environment **without internet access**, so the full dependency set (SQLAlchemy,
Flask-Login, pytest, ...) could not be installed there. What was verified there: all Python files compile, all 45
Jinja templates parse, and the ReportLab PDF module ran and produced valid PDFs. **The Flask app and the pytest suite
(66 test functions) have NOT been executed yet.** Run the tests on your machine (step 6) and fix anything that fails
before relying on the app. See "Completed / incomplete features" at the bottom.

## Folder structure
```
QORVENA-CRP/
  app/
    __init__.py  extensions.py
    models/            all SQLAlchemy models
    auth/ main/ customer/ registration/ documents/ tracking/ payments/ staff/ admin/ notifications/ reports/
    utils/             audit, notify, permissions, status machine, uploads, refs, seed
    templates/  (public, auth, customer, registration, tracking, documents, payments, staff, admin, errors, ...)
    static/     (css, js, images)
  migrations/  tests/  instance/  database/create_database.sql
  config.py  run.py  requirements.txt  .env.example  .gitignore  pytest.ini
```

## Windows setup (VS Code + XAMPP)
Prerequisites: Python 3.10+ (tick "Add to PATH"), XAMPP, Git, VS Code.

1. **Extract** the ZIP and open the `QORVENA-CRP` folder in VS Code (File > Open Folder).
2. **Terminal** (Ctrl+`) in PowerShell:
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1      # if blocked: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
   pip install -r requirements.txt
   copy .env.example .env
   ```
3. **Edit `.env`**: set `SECRET_KEY` (generate with `python -c "import secrets; print(secrets.token_hex(32))"`).
   XAMPP's default MySQL login is `root` with an empty password; if you set one, put it in `DB_PASSWORD`.
4. **MySQL (XAMPP):** open the XAMPP Control Panel, Start **Apache** and **MySQL**, open http://localhost/phpmyadmin,
   go to *SQL*, paste the contents of `database/create_database.sql` and run it (creates `qorvena_crp`).
5. **Create tables + seed roles/services**, then create your admin (password is typed at the prompt, never stored in files):
   ```powershell
   flask --app run.py init-db
   flask --app run.py create-admin
   ```
   Optional dev-only demo accounts with random one-time passwords printed to the console:
   `set FLASK_DEBUG=1` then `flask --app run.py seed-demo`.
6. **Run tests** (use SQLite in memory, no MySQL needed): `pytest -q`
7. **Run the app:** `python run.py` then open http://127.0.0.1:5000
   (For auto-reload while developing: `flask --app run.py run --debug`.)

### Migrations (optional, recommended once models change)
See `migrations/README.md`: `flask db init`, `flask db migrate -m "initial"`, `flask db upgrade`.

### Password reset in development
No SMTP is configured. The reset link is printed in the terminal running the server (log line `PASSWORD RESET LINK`).
For production, add an email sender in `app/auth/routes.py` (`forgot_password`).

## Roles
`customer` (self-registration), `staff` and `admin` (created by an admin in *Admin > Staff* or by `create-admin`).

## Security measures implemented
PBKDF2-SHA256 password hashing; CSRF on all forms; WTForms/server-side validation; SQLAlchemy ORM (parameterised
queries); Jinja auto-escaping + strict CSP (no inline scripts); secure cookie flags; role decorators; ownership checks
returning 404; private uploads outside `static/` with extension + size + file-signature checks and random filenames;
rate limits on login/register/reset/contact; audit log; safe-redirect check; CSV formula-injection guard; no secrets in code.
For production: serve over HTTPS and set `SESSION_COOKIE_SECURE=1`, use a persistent rate-limit store (Redis), and a real WSGI server.

## GitHub
```powershell
git init
git add .
git status                 # confirm .env, .venv and instance/ files are NOT listed
git commit -m "Initial commit: QORVENA CRP"
git branch -M main
git remote add origin https://github.com/<your-username>/QORVENA-CRP.git
git push -u origin main
```
Create the empty repository on github.com first (no README/.gitignore). Never commit `.env`.

## Completed / incomplete features
**Implemented (code written):** public site (9 pages), registration/login/logout/forgot/reset/profile/password change,
roles, customer portal (dashboard, applications, documents, payments, notifications, profile, settings, help), 10-step
wizard with drafts, 10-status tracking with history and comments, secure upload/preview/download/replace/review,
missing-document notifications, staff portal, admin portal (customers, staff, applications + assignment, documents,
payments, reports + CSV, analytics, notifications, audit logs, service fees), payment records + verification +
invoices, 5 PDF types, 20 models, tests.

**Not implemented / limitations:** no live DRC/e-ROC integration (by design); no real payment gateway (card is a sandbox
record only); no email/SMS sending; no SQL dump or pre-generated migration scripts (generate with the commands above);
Tailwind CDN not used (custom CSS); the supplied reference image was not available, so the UI follows your written
design brief; no automatic virus scanning of uploads; analytics are simple tables/bars; the app and tests are unrun (see top).


---
## Update: simplified CRP flow
- No Home, Login, Register, Payment, Services or Admin pages. `/` opens **New Registration** directly; each visitor gets a private applicant session automatically.
- Wizard: Company Registration, Directors, Stakeholders, Company Secretary, Beneficial Ownership (now with Province, District, DS Office), Registered Office, Document Upload, Review.
- Pages kept: About, Resources (guidance + checklist for every step), FAQ, Contact.
- Existing databases: new Beneficial Ownership columns are added automatically at startup (or run `flask db upgrade`).
- Company name auto-translation: Sinhala and Tamil are fetched separately, Tamil retries alternate language codes and is validated as Tamil script.
- Contact form messages are written to the server log (there is no admin inbox any more).
