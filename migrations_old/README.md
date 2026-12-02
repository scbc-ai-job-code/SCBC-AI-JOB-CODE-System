# Migrations (Flask-Migrate / Alembic)

The migration scripts are generated from the models on your machine (so they match your installed
SQLAlchemy/MySQL versions). From the project root, with the virtual environment active:

```powershell
flask db init        # only once - creates migrations/env.py etc. (answer "no" if asked to overwrite this README)
flask db migrate -m "initial schema"
flask db upgrade
```

Quick alternative for local development: `flask init-db` (creates tables directly with `db.create_all()`).
After any model change, run `flask db migrate` + `flask db upgrade`.
