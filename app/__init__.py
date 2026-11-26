import os
import secrets

import click
from flask import Flask, render_template
from flask_login import current_user

from config import Config

from .extensions import csrf, db, limiter, login_manager, migrate


def create_app(config_class=Config):
    app = Flask(__name__, instance_relative_config=True)
    app.config.from_object(config_class)
    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    db.init_app(app)
    migrate.init_app(app, db)
    # Additive compatibility migration for existing installations using create_all().
    with app.app_context():
        from sqlalchemy import inspect, text
        inspector = inspect(db.engine)
        if "companies" in inspector.get_table_names():
            existing = {col["name"] for col in inspector.get_columns("companies")}
            additions = {
                "applicant_name": "VARCHAR(150)", "name_sinhala": "VARCHAR(255)",
                "name_tamil": "VARCHAR(255)", "abbreviation_expansion": "TEXT",
                "province": "VARCHAR(60)", "ds_office": "VARCHAR(100)",
                "mail_address": "VARCHAR(255)", "share_investment": "NUMERIC(16, 2)"
            }
            with db.engine.begin() as conn:
                for column, sql_type in additions.items():
                    if column not in existing:
                        conn.execute(text(f"ALTER TABLE companies ADD COLUMN {column} {sql_type}"))
        if "beneficial_owners" in inspector.get_table_names():
            existing = {col["name"] for col in inspector.get_columns("beneficial_owners")}
            additions = {"province": "VARCHAR(60)", "district": "VARCHAR(60)",
                         "ds_office": "VARCHAR(100)"}
            with db.engine.begin() as conn:
                for column, sql_type in additions.items():
                    if column not in existing:
                        conn.execute(text(f"ALTER TABLE beneficial_owners ADD COLUMN {column} {sql_type}"))
    login_manager.init_app(app)
    csrf.init_app(app)
    limiter.init_app(app)

    from . import models  # noqa: F401  (register models for migrations)
    from .documents import bp as documents_bp
    from .main import bp as main_bp
    from .registration import bp as registration_bp
    from .reports import bp as reports_bp
    from .tracking import bp as tracking_bp

    for bp in (main_bp, registration_bp, documents_bp, tracking_bp, reports_bp):
        app.register_blueprint(bp)

    @app.before_request
    def ensure_session_applicant():
        """No login: every visitor silently gets a private applicant session so drafts stay separate."""
        from flask import request, session
        from flask_login import login_user
        from .models import CustomerProfile, Role, User
        if request.endpoint in (None, "static") or current_user.is_authenticated:
            return
        from .utils.seed import seed_reference_data
        role = Role.query.filter_by(name="customer").first()
        if role is None:
            seed_reference_data()
            role = Role.query.filter_by(name="customer").one()
        user = User(email=f"applicant-{secrets.token_hex(10)}@crp.local", full_name="Applicant", role=role)
        user.set_password(secrets.token_urlsafe(24) + "9aA")
        user.customer_profile = CustomerProfile()
        db.session.add(user)
        db.session.commit()
        login_user(user, remember=True)
        session.permanent = True

    register_template_helpers(app)
    register_error_handlers(app)
    register_cli(app)

    @app.after_request
    def security_headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        resp.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        resp.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
            "script-src 'self'; connect-src 'self' https://api.mymemory.translated.net; object-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'")
        if resp.mimetype == "text/html" or (current_user and current_user.is_authenticated):
            resp.headers.setdefault("Cache-Control", "no-store")
        return resp

    return app


STATUS_CLASSES = {
    "Draft": "muted", "Submitted": "cyan", "Under Review": "cyan", "Action Required": "warn",
    "Documents Pending": "warn", "Submitted to DRC / e-ROC": "gold", "Resubmission Required": "warn",
    "Officially Approved": "ok", "Completed": "ok", "Rejected": "bad",
    "Pending": "warn", "Cancelled": "muted", "Approved": "ok", "Verified": "ok", "Replaced": "muted",
}


def register_template_helpers(app):
    @app.template_filter("status_class")
    def status_class(value):
        return STATUS_CLASSES.get(value, "muted")

    @app.template_filter("money")
    def money(value, currency="LKR"):
        return f"{currency} {float(value or 0):,.2f}"

    @app.template_filter("dt")
    def dt(value, fmt="%Y-%m-%d %H:%M"):
        return value.strftime(fmt) if value else "-"

    @app.context_processor
    def inject_globals():
        from flask import current_app
        return {"site_name": current_app.config["SITE_NAME"]}


def register_error_handlers(app):
    def make(code, title, message):
        def handler(err):
            return render_template("errors/error.html", code=code, title=title, message=message), code
        return handler

    app.register_error_handler(403, make(403, "Access denied", "You do not have permission to view this page."))
    app.register_error_handler(404, make(404, "Page not found", "The page you requested does not exist."))
    app.register_error_handler(413, make(413, "File too large", "The uploaded file exceeds the allowed size."))
    app.register_error_handler(429, make(429, "Too many requests", "Please slow down and try again shortly."))

    @app.errorhandler(500)
    def server_error(err):
        db.session.rollback()
        return render_template("errors/error.html", code=500, title="Something went wrong",
                               message="An unexpected error occurred. It has been logged."), 500


def register_cli(app):
    from .utils.seed import seed_reference_data

    @app.cli.command("init-db")
    def init_db():
        """Create all tables and seed roles + the sample service catalogue."""
        db.create_all()
        seed_reference_data()
        click.echo("Database tables created and reference data seeded.")

    @app.cli.command("seed")
    def seed():
        """Seed roles and services only."""
        seed_reference_data()
        click.echo("Reference data seeded.")
