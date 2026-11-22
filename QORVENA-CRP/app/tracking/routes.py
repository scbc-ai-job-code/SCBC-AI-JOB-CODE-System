from flask import Blueprint, flash, redirect, render_template, request, url_for
from flask_login import current_user

from ..extensions import db
from ..models import REQUIRED_DOCUMENT_TYPES, Application, ApplicationComment
from ..utils.audit import log_action
from ..utils.notify import notify
from ..utils.permissions import can_access_application, get_accessible_application, role_required

bp = Blueprint("tracking", __name__, url_prefix="/tracking")

STAGES = ["Draft", "Submitted", "Under Review", "Submitted to DRC / e-ROC", "Officially Approved", "Completed"]


@bp.route("/lookup", methods=["POST"])
@role_required("customer", "staff", "admin")
def lookup():
    ref = (request.form.get("reference") or "").strip().upper()
    application = Application.query.filter_by(reference_no=ref).first() if ref else None
    if application and can_access_application(current_user, application):
        return redirect(url_for("tracking.view", app_id=application.id))
    flash("No application found with that reference number.", "error")
    return redirect(request.referrer or url_for("customer.applications"))


@bp.route("/<int:app_id>")
@role_required("customer", "staff", "admin")
def view(app_id):
    application = get_accessible_application(app_id)
    internal = not current_user.is_customer
    comments = [c for c in application.comments if internal or c.visible_to_customer]
    have = {d.doc_type for d in application.current_documents if d.status != "Rejected"}
    missing = [t for t in REQUIRED_DOCUMENT_TYPES if t not in have]
    stage_index = STAGES.index(application.status) if application.status in STAGES else None
    return render_template("tracking/view.html", application=application, comments=comments, missing=missing,
                           stages=STAGES, stage_index=stage_index, internal=internal)


@bp.route("/<int:app_id>/comment", methods=["POST"])
@role_required("customer", "staff", "admin")
def comment(app_id):
    application = get_accessible_application(app_id)
    body = (request.form.get("body") or "").strip()
    if not 2 <= len(body) <= 1000:
        flash("Comment must be between 2 and 1000 characters.", "error")
        return redirect(url_for("tracking.view", app_id=app_id))
    internal_note = (not current_user.is_customer) and request.form.get("internal") == "1"
    db.session.add(ApplicationComment(application_id=app_id, author_id=current_user.id, body=body,
                                      visible_to_customer=not internal_note))
    if current_user.is_customer:
        for s in application.assigned_staff:
            notify(s.id, f"Customer comment on {application.reference_no}", body[:200], f"/staff/applications/{app_id}")
    elif not internal_note:
        notify(application.customer_id, f"New message on {application.reference_no}", body[:200], f"/tracking/{app_id}")
    log_action("application.comment", "application", app_id, "internal" if internal_note else "visible")
    db.session.commit()
    flash("Comment posted.", "success")
    return redirect(url_for("tracking.view", app_id=app_id))
