import csv
from io import StringIO

from flask import Blueprint, Response, abort
from flask_login import current_user

from ..extensions import db
from ..models import REQUIRED_DOCUMENT_TYPES, Application, Invoice, Payment
from ..utils.audit import log_action
from ..utils.permissions import can_access_application, get_accessible_application, role_required
from . import pdf

bp = Blueprint("reports", __name__, url_prefix="/reports")


def _pdf_response(data, filename):
    return Response(data, mimetype="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="{filename}"'})


@bp.route("/pdf/<kind>/<int:app_id>")
@role_required("customer", "staff", "admin")
def application_pdf(kind, app_id):
    application = get_accessible_application(app_id)
    builders = {
        "summary": lambda: pdf.application_summary_pdf(application),
        "checklist": lambda: pdf.checklist_pdf(application, REQUIRED_DOCUMENT_TYPES),
        "receipt": lambda: pdf.receipt_pdf(application),
        "internal": lambda: pdf.internal_review_pdf(application, REQUIRED_DOCUMENT_TYPES),
    }
    if kind not in builders:
        abort(404)
    if kind == "internal" and current_user.is_customer:
        abort(403)
    if kind == "receipt" and application.status == "Draft":
        abort(404)
    log_action("pdf.generate", "application", app_id, kind)
    db.session.commit()
    return _pdf_response(builders[kind](), f"{kind}-{application.reference_no}.pdf")


@bp.route("/pdf/invoice/<int:invoice_id>")
@role_required("customer", "staff", "admin")
def invoice_pdf(invoice_id):
    invoice = db.session.get(Invoice, invoice_id)
    if invoice is None or not can_access_application(current_user, invoice.application):
        abort(404)
    log_action("pdf.generate", "invoice", invoice.id, "invoice")
    db.session.commit()
    return _pdf_response(pdf.invoice_pdf(invoice), f"{invoice.invoice_no}.pdf")


def _safe(v):
    v = "" if v is None else str(v)
    return "'" + v if v[:1] in ("=", "+", "-", "@") else v  # CSV formula-injection guard


def _csv(headers, rows, filename):
    buf = StringIO()
    w = csv.writer(buf)
    w.writerow(headers)
    for r in rows:
        w.writerow([_safe(c) for c in r])
    return Response(buf.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@bp.route("/export/applications.csv")
@role_required("admin")
def export_applications():
    rows = [(a.reference_no, a.display_name, a.customer.email, a.status, a.service.name,
             a.submitted_at or "", a.created_at) for a in Application.query.order_by(Application.id).all()]
    log_action("report.export", details="applications.csv")
    db.session.commit()
    return _csv(["Reference", "Company", "Customer email", "Status", "Service", "Submitted", "Created"],
                rows, "applications.csv")


@bp.route("/export/payments.csv")
@role_required("admin")
def export_payments():
    rows = [(p.id, p.application.reference_no, p.customer.email, p.method, p.amount, p.currency, p.status,
             p.reference or "", p.created_at) for p in Payment.query.order_by(Payment.id).all()]
    log_action("report.export", details="payments.csv")
    db.session.commit()
    return _csv(["ID", "Application", "Customer email", "Method", "Amount", "Currency", "Status", "Reference", "Created"],
                rows, "payments.csv")
