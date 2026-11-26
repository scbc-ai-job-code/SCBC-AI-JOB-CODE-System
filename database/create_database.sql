-- QORVENA CRP: run once in phpMyAdmin (XAMPP) or the mysql client.
-- Tables are then created by the application (flask init-db  OR  flask db upgrade).
CREATE DATABASE IF NOT EXISTS qorvena_crp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- OPTIONAL: a dedicated least-privilege user (replace the password with your own, do NOT commit it).
-- CREATE USER 'qorvena'@'localhost' IDENTIFIED BY 'REPLACE_WITH_YOUR_OWN_PASSWORD';
-- GRANT ALL PRIVILEGES ON qorvena_crp.* TO 'qorvena'@'localhost';
-- FLUSH PRIVILEGES;
