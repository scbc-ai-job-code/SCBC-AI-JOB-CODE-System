import hashlib
import secrets
from datetime import timedelta
from urllib.parse import urlparse

from flask import Blueprint, current_app, flash, redirect, render_template, request, session, url_for
from flask_login import current_user, login_required, login_user, logout_user

from ..extensions import db, limiter
from ..models import CustomerProfile, PasswordResetToken, Role, User, utcnow
from ..utils.audit import log_action
from ..utils.permissions import home_url_for
from .forms import (ChangePasswordForm, ForgotForm, LoginForm, ProfileForm, RegisterForm, ResetForm)

bp = Blueprint("auth", __name__, url_prefix="/auth")


def _is_safe_next(target):
    if not target or "\\" in target or not target.startswith("/") or target.startswith("//"):
        return False
    parsed = urlparse(target)
    return not parsed.scheme and not parsed.netloc


def _hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def create_reset_token(user):
    """Create a single-use reset token; returns the raw token (only its hash is stored)."""
    raw = secrets.token_urlsafe(32)
    db.session.add(PasswordResetToken(
        user_id=user.id, token_hash=_hash(raw),
        expires_at=utcnow() + timedelta(minutes=current_app.config["PASSWORD_RESET_MINUTES"])))
    db.session.commit()
    return raw


@bp.route("/register", methods=["GET", "POST"])
@limiter.limit("10 per hour", methods=["POST"])
def register():
    if current_user.is_authenticated:
        return redirect(home_url_for(current_user))
    form = RegisterForm()
    if form.validate_on_submit():
        email = form.email.data.strip().lower()
        if User.query.filter_by(email=email).first():
            form.email.errors.append("An account with this email already exists.")
        else:
            user = User(email=email, full_name=form.full_name.data.strip(), phone=form.phone.data or None,
                        role=Role.query.filter_by(name="customer").one())
            user.set_password(form.password.data)
            user.customer_profile = CustomerProfile()
            db.session.add(user)
            db.session.flush()
            log_action("user.register", "user", user.id, user_id=user.id)
            db.session.commit()
            login_user(user)
            session.permanent = True
            flash("Welcome to Company Registration Portal! Your account has been created.", "success")
            return redirect(url_for("customer.dashboard"))
    return render_template("auth/register.html", form=form)


@bp.route("/login", methods=["GET", "POST"])
@limiter.limit("10 per minute", methods=["POST"])
def login():
    if current_user.is_authenticated:
        return redirect(home_url_for(current_user))
    form = LoginForm()
    if form.validate_on_submit():
        user = User.query.filter_by(email=form.email.data.strip().lower()).first()
        if user and user.is_enabled and user.check_password(form.password.data):
            login_user(user, remember=form.remember.data)
            session.permanent = True
            user.last_login_at = utcnow()
            log_action("user.login", "user", user.id, user_id=user.id)
            db.session.commit()
            nxt = request.args.get("next")
            return redirect(nxt if _is_safe_next(nxt) else home_url_for(user))
        log_action("user.login_failed", "user", user.id if user else None,
                   f"email={form.email.data[:80]}", user_id=None)
        db.session.commit()
        flash("Invalid email or password, or the account is disabled.", "error")
    return render_template("auth/login.html", form=form)


@bp.route("/logout", methods=["POST"])
@login_required
def logout():
    log_action("user.logout", "user", current_user.id)
    db.session.commit()
    logout_user()
    flash("You have been signed out.", "info")
    return redirect(url_for("main.index"))


@bp.route("/forgot-password", methods=["GET", "POST"])
@limiter.limit("5 per hour", methods=["POST"])
def forgot_password():
    form = ForgotForm()
    if form.validate_on_submit():
        user = User.query.filter_by(email=form.email.data.strip().lower()).first()
        if user and user.is_enabled:
            raw = create_reset_token(user)
            link = url_for("auth.reset_password", token=raw, _external=True)
            # No SMTP is configured in this MVP: the link is written to the server log (development only).
            current_app.logger.info("PASSWORD RESET LINK for %s: %s", user.email, link)
            log_action("user.password_reset_requested", "user", user.id, user_id=user.id)
            db.session.commit()
        flash("If that email is registered, a password reset link has been issued.", "info")
        return redirect(url_for("auth.login"))
    return render_template("auth/forgot_password.html", form=form)


@bp.route("/reset-password/<token>", methods=["GET", "POST"])
@limiter.limit("10 per hour", methods=["POST"])
def reset_password(token):
    record = PasswordResetToken.query.filter_by(token_hash=_hash(token), used=False).first()
    if not record or record.expires_at < utcnow() or not record.user.is_enabled:
        flash("This reset link is invalid or has expired.", "error")
        return redirect(url_for("auth.forgot_password"))
    form = ResetForm()
    if form.validate_on_submit():
        record.user.set_password(form.password.data)
        PasswordResetToken.query.filter_by(user_id=record.user_id, used=False).update({"used": True})
        log_action("user.password_reset", "user", record.user_id, user_id=record.user_id)
        db.session.commit()
        flash("Password updated. Please sign in.", "success")
        return redirect(url_for("auth.login"))
    return render_template("auth/reset_password.html", form=form)


@bp.route("/profile", methods=["GET", "POST"])
@login_required
def profile():
    form = ProfileForm(obj=current_user)
    prof = current_user.customer_profile
    if request.method == "GET" and prof:
        form.nic_passport.data, form.address.data, form.city.data = prof.nic_passport, prof.address, prof.city
    if form.validate_on_submit():
        current_user.full_name = form.full_name.data.strip()
        current_user.phone = form.phone.data or None
        if current_user.is_customer:
            if not prof:
                prof = CustomerProfile(user_id=current_user.id)
                db.session.add(prof)
            prof.nic_passport, prof.address, prof.city = (form.nic_passport.data or None,
                                                          form.address.data or None, form.city.data or None)
        log_action("user.profile_update", "user", current_user.id)
        db.session.commit()
        flash("Profile updated.", "success")
        return redirect(url_for("auth.profile"))
    return render_template("auth/profile.html", form=form)


@bp.route("/settings", methods=["GET", "POST"])
@login_required
def settings():
    form = ChangePasswordForm()
    if form.validate_on_submit():
        if not current_user.check_password(form.current_password.data):
            form.current_password.errors.append("Current password is incorrect.")
        else:
            current_user.set_password(form.new_password.data)
            log_action("user.password_change", "user", current_user.id)
            db.session.commit()
            flash("Password changed.", "success")
            return redirect(url_for("auth.settings"))
    return render_template("auth/settings.html", form=form)
