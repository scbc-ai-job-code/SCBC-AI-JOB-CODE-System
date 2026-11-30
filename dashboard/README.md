# CRP Node (Node.js + Python + MySQL)

Home page, login, and a dashboard that lists all 35 job codes. Demo data only.

## Setup (Windows, XAMPP)
1. Start MySQL in the XAMPP Control Panel.
2. `npm install`
3. Copy `.env.example` to `.env` (edit DB_PASSWORD if your MySQL root has one).
4. `pip install mysql-connector-python`
5. `python seed_job_codes.py` (creates database `crp_node`, tables and the 35 job codes)
6. `npm start`
7. Open http://localhost:3000 and log in with admin@crp.test / password

Python is used for the database setup and seeding. Node.js (Express) serves the pages and the API.
