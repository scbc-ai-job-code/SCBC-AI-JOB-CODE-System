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
    login_manager.init_app(app)
    csrf.init_app(app)
    limiter.init_app(app)

    from . import models  # noqa: F401  (register models for migrations)
    from .admin import bp as admin_bp
    from .auth import bp as auth_bp
    from .customer import bp as customer_bp
    from .documents import bp as documents_bp
    from .main import bp as main_bp
    from .notifications import bp as notifications_bp
    from .payments import bp as payments_bp
    from .registration import bp as registration_bp
    from .reports import bp as reports_bp
    from .staff import bp as staff_bp
    from .tracking import bp as tracking_bp

    for bp in (main_bp, auth_bp, customer_bp, registration_bp, documents_bp, tracking_bp,
               payments_bp, staff_bp, admin_bp, notifications_bp, reports_bp):
        app.register_blueprint(bp)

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
    "Pending": "warn", "Cancelled": "muted", "Approved": "ok", "Verified": "ok", "Paid": "ok", "Unpaid": "warn", "Replaced": "muted",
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
        unread, due = 0, 0
        if current_user.is_authenticated:
            from .models import PAYABLE_STATUSES, Application, Notification
            unread = Notification.query.filter_by(user_id=current_user.id, is_read=False).count()
            if current_user.is_customer:
                payable = Application.query.filter(Application.customer_id == current_user.id,
                                                   Application.status.in_(PAYABLE_STATUSES)).all()
                due = sum(1 for a in payable if a.payment_state == "due")
        from flask import current_app
        return {"unread_count": unread, "payment_due_count": due, "site_name": current_app.config["SITE_NAME"]}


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
    from .models import Role, StaffProfile, User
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

    @app.cli.command("create-admin")
    @click.option("--email", prompt=True)
    @click.option("--name", prompt="Full name")
    @click.password_option()
    def create_admin(email, name, password):
        """Create an administrator account (password is prompted, never stored in files)."""
        seed_reference_data()
        if User.query.filter_by(email=email.lower()).first():
            raise click.ClickException("A user with this email already exists.")
        user = User(email=email, full_name=name, role=Role.query.filter_by(name="admin").one())
        user.set_password(password)
        db.session.add(user)
        db.session.commit()
        click.echo(f"Admin {user.email} created.")

    @app.cli.command("seed-demo")
    def seed_demo():
        """DEV ONLY: create demo accounts with random one-time passwords printed to the console."""
        if not app.debug and not app.testing and os.environ.get("ALLOW_DEMO_SEED") != "1":
            raise click.ClickException("Refusing outside debug mode. Set ALLOW_DEMO_SEED=1 to override.")
        seed_reference_data()
        for email, name, role in [("admin@demo.qorvena.local", "Demo Admin", "admin"),
                                  ("staff@demo.qorvena.local", "Demo Staff", "staff"),
                                  ("customer@demo.qorvena.local", "Demo Customer", "customer")]:
            if User.query.filter_by(email=email).first():
                click.echo(f"{email} already exists - skipped")
                continue
            pwd = secrets.token_urlsafe(12) + "9a"
            user = User(email=email, full_name=name, role=Role.query.filter_by(name=role).one())
            user.set_password(pwd)
            if role == "staff":
                user.staff_profile = StaffProfile(employee_code="DEMO-001", department="Registrations")
            db.session.add(user)
            db.session.commit()
            click.echo(f"{role:9s} {email}  password: {pwd}")
