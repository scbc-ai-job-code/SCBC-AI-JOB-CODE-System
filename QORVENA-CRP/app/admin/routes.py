from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation

from flask import Blueprint, flash, redirect, render_template, request, url_for
from flask_login import current_user
from sqlalchemy import func, or_

from ..auth.forms import strong_password  # noqa: F401  (re-used for staff creation checks)
from ..extensions import db
from ..models import (EMAIL_RE, STATUSES, Application, AuditLog, Company, Document, Invoice, Notification, Payment,
                      Role, Service, StaffAssignment, StaffProfile, User)
from ..utils.audit import log_action
from ..utils.notify import notify
from ..utils.permissions import role_required

bp = Blueprint("admin", __name__, url_prefix="/admin")
PER_PAGE = 15


def _page():
    return request.args.get("page", 1, type=int)


@bp.route("/dashboard")
@role_required("admin")
def dashboard():
    counts = dict(db.session.query(Application.status, func.count(Application.id)).group_by(Application.status).all())
    revenue = db.session.query(func.coalesce(func.sum(Payment.amount), 0)).filter(Payment.status == "Verified").scalar()
    stats = {
        "customers": User.query.join(Role).filter(Role.name == "customer").count(),
        "staff": User.query.join(Role).filter(Role.name == "staff").count(),
        "applications": sum(counts.values()),
        "pending_payments": Payment.query.filter_by(status="Pending").count(),
        "pending_docs": Document.query.filter_by(status="Pending", is_current=True).count(),
        "revenue": revenue,
    }
    unassigned = (Application.query.outerjoin(StaffAssignment, (StaffAssignment.application_id == Application.id)
                  & (StaffAssignment.is_active.is_(True))).filter(StaffAssignment.id.is_(None),
                  Application.status != "Draft").count())
    recent_logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(8).all()
    return render_template("admin/dashboard.html", counts=counts, stats=stats, unassigned=unassigned,
                           recent_logs=recent_logs, statuses=STATUSES)


@bp.route("/customers")
@role_required("admin")
def customers():
    q = (request.args.get("q") or "").strip()
    query = User.query.join(Role).filter(Role.name == "customer")
    if q:
        like = f"%{q}%"
        query = query.filter(or_(User.email.like(like), User.full_name.like(like)))
    pager = query.order_by(User.created_at.desc()).paginate(page=_page(), per_page=PER_PAGE, error_out=False)
    return render_template("admin/customers.html", pager=pager, q=q)


@bp.route("/users/<int:user_id>/toggle", methods=["POST"])
@role_required("admin")
def toggle_user(user_id):
    user = db.session.get(User, user_id)
    if user is None:
        flash("User not found.", "error")
    elif user.id == current_user.id:
        flash("You cannot disable your own account.", "error")
    else:
        user.is_enabled = not user.is_enabled
        log_action("user.enable" if user.is_enabled else "user.disable", "user", user.id)
        db.session.commit()
        flash(f"{user.email} {'enabled' if user.is_enabled else 'disabled'}.", "success")
    return redirect(request.referrer or url_for("admin.customers"))


@bp.route("/staff", methods=["GET", "POST"])
@role_required("admin")
def staff():
    errors = []
    if request.method == "POST":
        name = (request.form.get("full_name") or "").strip()
        email = (request.form.get("email") or "").strip().lower()
        password = request.form.get("password") or ""
        role_name = request.form.get("role") if request.form.get("role") in ("staff", "admin") else "staff"
        dept = (request.form.get("department") or "").strip()[:80]
        if not 2 <= len(name) <= 120:
            errors.append("Enter the staff member's full name.")
        if not EMAIL_RE.match(email):
            errors.append("Enter a valid email address.")
        elif User.query.filter_by(email=email).first():
            errors.append("A user with this email already exists.")
        if len(password) < 10 or not any(c.isalpha() for c in password) or not any(c.isdigit() for c in password):
            errors.append("Password must be at least 10 characters with letters and numbers.")
        if not errors:
            user = User(email=email, full_name=name, role=Role.query.filter_by(name=role_name).one())
            user.set_password(password)
            if role_name == "staff":
                user.staff_profile = StaffProfile(department=dept or None)
            db.session.add(user)
            db.session.flush()
            log_action("user.create", "user", user.id, role_name)
            db.session.commit()
            flash(f"{role_name.title()} account created for {email}.", "success")
            return redirect(url_for("admin.staff"))
    members = User.query.join(Role).filter(Role.name.in_(["staff", "admin"])).order_by(User.created_at.desc()).all()
    loads = dict(db.session.query(StaffAssignment.staff_id, func.count(StaffAssignment.id))
                 .filter(StaffAssignment.is_active.is_(True)).group_by(StaffAssignment.staff_id).all())
    return render_template("admin/staff.html", members=members, loads=loads, errors=errors), (400 if errors else 200)


@bp.route("/applications")
@role_required("admin")
def applications():
    status, q = request.args.get("status"), (request.args.get("q") or "").strip()
    query = Application.query.join(Company, Application.company_id == Company.id)
    if status in STATUSES:
        query = query.filter(Application.status == status)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(Application.reference_no.like(like), Company.proposed_name_1.like(like)))
    pager = query.order_by(Application.updated_at.desc()).paginate(page=_page(), per_page=PER_PAGE, error_out=False)
    staff_users = User.query.join(Role).filter(Role.name == "staff", User.is_enabled.is_(True)).all()
    return render_template("admin/applications.html", pager=pager, statuses=STATUSES, selected=status, q=q,
                           staff_users=staff_users)


@bp.route("/applications/<int:app_id>")
@role_required("admin")
def application_detail(app_id):
    return redirect(url_for("staff.review", app_id=app_id))


@bp.route("/applications/<int:app_id>/assign", methods=["POST"])
@role_required("admin")
def assign(app_id):
    application = db.session.get(Application, app_id)
    staff_user = db.session.get(User, request.form.get("staff_id", type=int) or 0)
    if not application or not staff_user or not staff_user.is_staff_member or not staff_user.is_enabled:
        flash("Choose a valid application and staff member.", "error")
        return redirect(request.referrer or url_for("admin.applications"))
    row = StaffAssignment.query.filter_by(application_id=app_id, staff_id=staff_user.id).first()
    if row and row.is_active:
        flash("Already assigned to this staff member.", "info")
    else:
        if row:
            row.is_active = True
        else:
            db.session.add(StaffAssignment(application_id=app_id, staff_id=staff_user.id, assigned_by_id=current_user.id))
        log_action("application.assign", "application", app_id, staff_user.email)
        notify(staff_user.id, f"Assigned: {application.reference_no}", application.display_name,
               f"/staff/applications/{app_id}")
        db.session.commit()
        flash(f"Assigned to {staff_user.full_name}.", "success")
    return redirect(request.referrer or url_for("admin.applications"))


@bp.route("/applications/<int:app_id>/unassign/<int:staff_id>", methods=["POST"])
@role_required("admin")
def unassign(app_id, staff_id):
    row = StaffAssignment.query.filter_by(application_id=app_id, staff_id=staff_id, is_active=True).first()
    if row:
        row.is_active = False
        log_action("application.unassign", "application", app_id, f"staff {staff_id}")
        db.session.commit()
        flash("Staff member unassigned.", "success")
    return redirect(request.referrer or url_for("admin.applications"))


@bp.route("/documents")
@role_required("admin")
def documents():
    status = request.args.get("status")
    query = Document.query
    if status in ("Pending", "Approved", "Rejected", "Replaced"):
        query = query.filter_by(status=status)
    pager = query.order_by(Document.created_at.desc()).paginate(page=_page(), per_page=PER_PAGE, error_out=False)
    return render_template("admin/documents.html", pager=pager, selected=status)


@bp.route("/payments")
@role_required("admin")
def payments():
    status = request.args.get("status")
    query = Payment.query
    if status in ("Pending", "Verified", "Rejected"):
        query = query.filter_by(status=status)
    pager = query.order_by(Payment.created_at.desc()).paginate(page=_page(), per_page=PER_PAGE, error_out=False)
    invoices = Invoice.query.order_by(Invoice.created_at.desc()).limit(10).all()
    return render_template("admin/payments.html", pager=pager, selected=status, invoices=invoices)


@bp.route("/reports")
@role_required("admin")
def reports():
    by_service = db.session.query(Service.name, func.count(Application.id)).join(Application, Application.service_id == Service.id).group_by(Service.name).all()
    revenue = db.session.query(func.coalesce(func.sum(Payment.amount), 0)).filter(Payment.status == "Verified").scalar()
    outstanding = db.session.query(func.coalesce(func.sum(Invoice.amount), 0)).filter(Invoice.status == "Unpaid").scalar()
    counts = dict(db.session.query(Application.status, func.count(Application.id)).group_by(Application.status).all())
    return render_template("admin/reports.html", by_service=by_service, revenue=revenue, outstanding=outstanding,
                           counts=counts, statuses=STATUSES)


@bp.route("/analytics")
@role_required("admin")
def analytics():
    apps_by_month, revenue_by_month = Counter(), defaultdict(Decimal)
    for (created,) in db.session.query(Application.created_at).all():
        apps_by_month[created.strftime("%Y-%m")] += 1
    for amount, verified in db.session.query(Payment.amount, Payment.verified_at).filter(Payment.status == "Verified").all():
        if verified:
            revenue_by_month[verified.strftime("%Y-%m")] += amount
    months = sorted(set(apps_by_month) | set(revenue_by_month))[-6:]
    approved = Application.query.filter(Application.status.in_(["Officially Approved", "Completed"])).count()
    submitted = Application.query.filter(Application.status != "Draft").count()
    return render_template("admin/analytics.html", months=months, apps=[apps_by_month[m] for m in months],
                           revenue=[float(revenue_by_month[m]) for m in months],
                           approval_rate=(round(100 * approved / submitted, 1) if submitted else 0),
                           submitted=submitted, approved=approved)


@bp.route("/notifications", methods=["GET", "POST"])
@role_required("admin")
def notifications():
    if request.method == "POST":
        audience = request.form.get("audience")
        title = (request.form.get("title") or "").strip()
        message = (request.form.get("message") or "").strip()
        if not 3 <= len(title) <= 150 or len(message) > 500:
            flash("Enter a title (3-150 characters) and a message up to 500 characters.", "error")
        else:
            if audience in ("customer", "staff"):
                users = User.query.join(Role).filter(Role.name == audience, User.is_enabled.is_(True)).all()
            else:
                one = User.query.filter_by(email=(request.form.get("email") or "").strip().lower()).first()
                users = [one] if one else []
            if not users:
                flash("No matching recipients.", "error")
            else:
                for u in users:
                    notify(u.id, title, message)
                log_action("notification.broadcast", details=f"{audience}: {len(users)} recipients")
                db.session.commit()
                flash(f"Notification sent to {len(users)} user(s).", "success")
                return redirect(url_for("admin.notifications"))
    recent = Notification.query.order_by(Notification.created_at.desc()).limit(15).all()
    return render_template("admin/notifications.html", recent=recent)


@bp.route("/audit")
@role_required("admin")
def audit():
    action = (request.args.get("action") or "").strip()
    query = AuditLog.query
    if action:
        query = query.filter(AuditLog.action.like(f"{action}%"))
    pager = query.order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).paginate(page=_page(), per_page=25, error_out=False)
    return render_template("admin/audit.html", pager=pager, action=action)


@bp.route("/settings", methods=["GET", "POST"])
@role_required("admin")
def settings():
    if request.method == "POST":
        sid = request.form.get("service_id", type=int)
        service = db.session.get(Service, sid) if sid else Service()
        try:
            price = Decimal((request.form.get("price") or "").strip())
            if not price.is_finite() or price < 0 or price >= Decimal(10) ** 9:
                raise InvalidOperation
        except InvalidOperation:
            flash("Enter a valid price.", "error")
            return redirect(url_for("admin.settings"))
        name = (request.form.get("name") or "").strip()[:150]
        code = (request.form.get("code") or "").strip().upper()[:40]
        if service is None or not name or (not sid and (not code or Service.query.filter_by(code=code).first())):
            flash("Service name is required, and new service codes must be unique.", "error")
            return redirect(url_for("admin.settings"))
        if not sid:
            service.code = code
            db.session.add(service)
        service.name, service.price = name, price.quantize(Decimal("0.01"))
        service.description = (request.form.get("description") or "").strip()[:500]
        service.is_active = request.form.get("is_active") == "on"
        db.session.flush()
        log_action("service.save", "service", service.id, f"{service.code} {service.price}")
        db.session.commit()
        flash("Service saved.", "success")
        return redirect(url_for("admin.settings"))
    return render_template("admin/settings.html", services=Service.query.order_by(Service.price).all())
