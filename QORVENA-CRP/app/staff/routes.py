from flask import Blueprint, flash, redirect, render_template, request, url_for
from flask_login import current_user
from sqlalchemy import func

from ..extensions import db
from ..models import (REQUIRED_DOCUMENT_TYPES, STATUSES, Application, Document, StaffAssignment)
from ..utils.audit import log_action
from ..utils.notify import notify
from ..utils.permissions import get_accessible_application, role_required
from ..utils.status import allowed_next, change_status

bp = Blueprint("staff", __name__, url_prefix="/staff")
COMMENT_REQUIRED = {"Action Required", "Documents Pending", "Resubmission Required", "Rejected"}


def _assigned_query():
    return (Application.query.join(StaffAssignment, StaffAssignment.application_id == Application.id)
            .filter(StaffAssignment.staff_id == current_user.id, StaffAssignment.is_active.is_(True)))


@bp.route("/dashboard")
@role_required("staff")
def dashboard():
    base = _assigned_query()
    ids = [a.id for a in base.all()]
    counts = {}
    if ids:
        counts = dict(db.session.query(Application.status, func.count(Application.id))
                      .filter(Application.id.in_(ids)).group_by(Application.status).all())
    pending_docs = Document.query.filter(Document.application_id.in_(ids or [0]), Document.is_current.is_(True),
                                         Document.status == "Pending").count()
    recent = base.order_by(Application.updated_at.desc()).limit(6).all()
    return render_template("staff/dashboard.html", counts=counts, total=len(ids), pending_docs=pending_docs, recent=recent)


@bp.route("/applications")
@role_required("staff")
def applications():
    status = request.args.get("status")
    q = _assigned_query()
    if status in STATUSES:
        q = q.filter(Application.status == status)
    return render_template("staff/applications.html", applications=q.order_by(Application.updated_at.desc()).all(),
                           statuses=STATUSES, selected=status)


@bp.route("/applications/<int:app_id>")
@role_required("staff", "admin")
def review(app_id):
    application = get_accessible_application(app_id)
    from ..models import Role, User
    staff_users = User.query.join(Role).filter(Role.name == "staff", User.is_enabled.is_(True)).all() \
        if current_user.is_admin else []
    have = {d.doc_type for d in application.current_documents if d.status != "Rejected"}
    return render_template("staff/review.html", application=application, next_statuses=allowed_next(application.status),
                           missing=[t for t in REQUIRED_DOCUMENT_TYPES if t not in have], staff_users=staff_users,
                           comment_required=COMMENT_REQUIRED)


@bp.route("/applications/<int:app_id>/status", methods=["POST"])
@role_required("staff", "admin")
def update_status(app_id):
    application = get_accessible_application(app_id)
    new_status = request.form.get("status")
    comment = (request.form.get("comment") or "").strip()
    if new_status in COMMENT_REQUIRED and not comment:
        flash(f"A comment is required when setting status to '{new_status}'.", "error")
    else:
        try:
            change_status(application, new_status, current_user, comment)
            flash(f"Status updated to {new_status}.", "success")
        except ValueError as exc:
            flash(str(exc), "error")
    return redirect(url_for("staff.review", app_id=app_id))


@bp.route("/applications/<int:app_id>/approve", methods=["POST"])
@role_required("staff", "admin")
def approve_for_payment(app_id):
    """Officer approval: moves the application to 'Submitted to DRC / e-ROC', which opens payment."""
    application = get_accessible_application(app_id)
    if application.status not in ("Submitted", "Under Review", "Resubmission Required"):
        flash("Only applications that are Submitted, Under Review or Resubmission Required can be approved.", "error")
        return redirect(url_for("staff.review", app_id=app_id))
    note = (request.form.get("comment") or "").strip() or "Approved by officer. Payment is now open."
    try:
        if application.status == "Submitted":
            change_status(application, "Under Review", current_user, "Review started")
        change_status(application, "Submitted to DRC / e-ROC", current_user, note)
        flash("Approved. Payment is now open for the customer, and they have been notified.", "success")
    except ValueError as exc:
        flash(str(exc), "error")
    return redirect(url_for("staff.review", app_id=app_id))


@bp.route("/applications/<int:app_id>/request-documents", methods=["POST"])
@role_required("staff", "admin")
def request_documents(app_id):
    application = get_accessible_application(app_id)
    have = {d.doc_type for d in application.current_documents if d.status != "Rejected"}
    missing = [t for t in REQUIRED_DOCUMENT_TYPES if t not in have]
    rejected = [d.doc_type for d in application.current_documents if d.status == "Rejected"]
    needed = missing + [t for t in rejected if t not in missing]
    if not needed:
        flash("No missing or rejected documents to request.", "info")
        return redirect(url_for("staff.review", app_id=app_id))
    msg = "Please upload: " + ", ".join(needed)
    if "Documents Pending" in allowed_next(application.status):
        change_status(application, "Documents Pending", current_user, msg)
    else:
        notify(application.customer_id, f"Documents needed - {application.reference_no}", msg,
               f"/tracking/{app_id}")
        log_action("application.request_documents", "application", app_id, msg)
        db.session.commit()
    flash("Customer notified about missing documents.", "success")
    return redirect(url_for("staff.review", app_id=app_id))
