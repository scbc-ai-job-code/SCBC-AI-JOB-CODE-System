"""Creates the MySQL database, tables and the 35 job codes. Safe to run again."""
import os
import mysql.connector

JOBS = [
 ("Corporate Legal Division", [
  ("CRP", "Private Limited Company Registration"), ("CRG", "Guarantee Limited Registration"),
  ("CTR", "Corporate Tax Registration"), ("ITR", "Income Tax Registration"),
  ("VTR", "VAT Registration"), ("CUR", "Customs Registration"),
  ("SEC", "Resolutions, Meeting & Coordination for Appointed Company"),
  ("F15", "Form 15 Application"), ("F20", "Form 20 Application"), ("F13", "Form 13 Application"),
  ("F03", "Form 03 Application"), ("F06", "Form 06 Application"), ("STR", "Share Transfer Application")]),
 ("Income Tax Division", [
  ("CTFR", "Profit / Loss Report required Company"), ("CTFN", "No operation Company"),
  ("CTFV", "VAT Regd Company"), ("CTFG", "Guarantee Limited Company"),
  ("CTFS", "Association, Society & Committee"), ("VTF", "VAT Filing"), ("STF", "SSCL Filing"),
  ("WTF", "WHT Filing"), ("ITFA", "Self Employed / Self Assessed"),
  ("ITFPP", "Emp Income with Business / Investment Income"), ("ITFP", "Emp Income only"),
  ("ITFB", "DS Office Regd Businesses"), ("ITFD", "All Company Directors"),
  ("ITFC", "Government Staff, Pensioners, Senior Citizens, Nil Tax Payers")]),
 ("Accounts & Assurance Division", [
  ("DFM", "Daily Finance & Monitoring"), ("FSP", "Financial Statement Preparation"),
  ("EAR", "External Audit Report"), ("IAR", "Internal Audit Report"), ("SAR", "Society Audit Report"),
  ("VPR", "Visa Purpose Report"), ("LPL", "Loan Proposal"), ("LPR", "Loan Purpose Report")]),
]

db = os.getenv("DB_NAME", "crp_node")
con = mysql.connector.connect(
    host=os.getenv("DB_HOST", "127.0.0.1"), port=int(os.getenv("DB_PORT", "3306")),
    user=os.getenv("DB_USER", "root"), password=os.getenv("DB_PASSWORD", ""))
cur = con.cursor()
cur.execute(f"CREATE DATABASE IF NOT EXISTS `{db}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
cur.execute(f"USE `{db}`")
cur.execute("""CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE, password_hash VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'staff', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)""")
cur.execute("""CREATE TABLE IF NOT EXISTS job_codes (
  id INT AUTO_INCREMENT PRIMARY KEY, sort_order SMALLINT NOT NULL, division VARCHAR(60) NOT NULL,
  code VARCHAR(10) NOT NULL UNIQUE, name VARCHAR(120) NOT NULL)""")
n = 0
for division, items in JOBS:
    for code, name in items:
        n += 1
        cur.execute("""INSERT INTO job_codes (sort_order, division, code, name) VALUES (%s,%s,%s,%s)
          ON DUPLICATE KEY UPDATE sort_order=VALUES(sort_order), division=VALUES(division), name=VALUES(name)""",
          (n, division, code, name))
con.commit()
print(f"Done. {n} job codes saved in database '{db}'.")
