from flask import Blueprint, render_template, request
from flask_login import current_user
from sqlalchemy import func

from ..extensions import db
from ..models import STATUSES, Application, Document, Invoice, Notification, Payment
from ..utils.permissions import role_required

bp = Blueprint("customer", __name__, url_prefix="/portal")


@bp.route("/dashboard")
@role_required("customer")
def dashboard():
    counts = dict(db.session.query(Application.status, func.count(Application.id))
                  .filter(Application.customer_id == current_user.id).group_by(Application.status).all())
    recent = (Application.query.filter_by(customer_id=current_user.id)
              .order_by(Application.updated_at.desc()).limit(5).all())
    attention = (Application.query.filter(Application.customer_id == current_user.id,
                 Application.status.in_(["Action Required", "Documents Pending", "Resubmission Required"])).all())
    unpaid = (Invoice.query.join(Application).filter(Application.customer_id == current_user.id,
              Invoice.status == "Unpaid").all())
    notes = (Notification.query.filter_by(user_id=current_user.id)
             .order_by(Notification.created_at.desc()).limit(5).all())
    return render_template("customer/dashboard.html", counts=counts, total=sum(counts.values()),
                           recent=recent, attention=attention, unpaid=unpaid, notes=notes)


@bp.route("/applications")
@role_required("customer")
def applications():
    status = request.args.get("status")
    q = Application.query.filter_by(customer_id=current_user.id)
    if status in STATUSES:
        q = q.filter_by(status=status)
    return render_template("customer/applications.html", applications=q.order_by(Application.updated_at.desc()).all(),
                           statuses=STATUSES, selected=status)


@bp.route("/documents")
@role_required("customer")
def documents():
    docs = (Document.query.join(Application).filter(Application.customer_id == current_user.id)
            .order_by(Document.created_at.desc()).all())
    editable = [a for a in Application.query.filter_by(customer_id=current_user.id).all() if a.is_editable]
    from ..models import DOCUMENT_TYPES
    return render_template("customer/documents.html", docs=docs, editable=editable, doc_types=DOCUMENT_TYPES)


@bp.route("/payments")
@role_required("customer")
def payments():
    pays = Payment.query.filter_by(customer_id=current_user.id).order_by(Payment.created_at.desc()).all()
    invoices = (Invoice.query.join(Application).filter(Application.customer_id == current_user.id)
                .order_by(Invoice.created_at.desc()).all())
    return render_template("customer/payments.html", payments=pays, invoices=invoices)


@bp.route("/help")
@role_required("customer")
def help():
    return render_template("customer/help.html")
