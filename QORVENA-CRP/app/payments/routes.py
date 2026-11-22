import re
from decimal import Decimal

from flask import Blueprint, abort, current_app, flash, redirect, render_template, request, url_for
from flask_login import current_user

from ..extensions import db
from ..models import PAYMENT_METHODS, Payment, utcnow
from ..utils.audit import log_action
from ..utils.notify import notify, notify_role
from ..utils.permissions import get_accessible_application, role_required
from ..utils.refs import ensure_invoice

bp = Blueprint("payments", __name__, url_prefix="/payments")
REF_RE = re.compile(r"^[A-Za-z0-9 /-]{4,60}$")


@bp.route("/pay/<int:app_id>", methods=["GET", "POST"])
@role_required("customer")
def pay(app_id):
    application = get_accessible_application(app_id)
    if application.status == "Draft":
        flash("Submit your application first. An invoice is issued on submission.", "info")
        return redirect(url_for("registration.step", app_id=app_id, n=10))
    invoice = ensure_invoice(application)
    db.session.commit()
    if invoice.status == "Paid":
        flash("This invoice has already been paid.", "info")
        return redirect(url_for("customer.payments"))
    locked = not application.is_payable
    pending = Payment.query.filter_by(invoice_id=invoice.id, status="Pending").first()
    if request.method == "POST":
        if locked:
            flash("Payment is locked until an officer approves your application.", "error")
            return redirect(url_for("payments.pay", app_id=app_id))
        method = request.form.get("method")
        reference = (request.form.get("reference") or "").strip()
        if method not in PAYMENT_METHODS:
            flash("Please choose a payment method.", "error")
        elif method != "Cash at Office" and not REF_RE.match(reference):
            flash("Enter the payment reference (4-60 letters, digits, spaces, / or -).", "error")
        elif Payment.query.filter_by(invoice_id=invoice.id, status="Pending").first():
            flash("A payment for this invoice is already awaiting verification.", "info")
        else:
            # Amount always comes from the invoice, never from the form.
            payment = Payment(application_id=app_id, customer_id=current_user.id, invoice_id=invoice.id,
                              amount=invoice.amount, currency=invoice.currency, method=method,
                              reference=reference or None,
                              note="Sandbox record - no real card was charged" if "sandbox" in method else None)
            db.session.add(payment)
            db.session.flush()
            log_action("payment.create", "payment", payment.id, f"{method} {invoice.amount}")
            notify_role("admin", f"Payment to verify: {application.reference_no}",
                        f"{method} - {invoice.currency} {invoice.amount}", "/admin/payments")
            for s in application.assigned_staff:
                notify(s.id, f"Payment to verify: {application.reference_no}", None, "/staff/applications/%d" % app_id)
            db.session.commit()
            flash("Payment recorded. It will be marked paid once our team verifies it.", "success")
            return redirect(url_for("customer.payments"))
    return render_template("payments/pay.html", application=application, invoice=invoice, methods=PAYMENT_METHODS,
                           locked=locked, pending=pending, rejected=application.status == "Rejected",
                           bank_info=current_app.config["BANK_TRANSFER_INSTRUCTIONS"])


@bp.route("/<int:payment_id>/cancel", methods=["POST"])
@role_required("customer")
def cancel(payment_id):
    payment = db.session.get(Payment, payment_id)
    if payment is None or payment.customer_id != current_user.id:
        abort(404)
    if payment.status != "Pending":
        flash("Only a payment that is awaiting verification can be cancelled.", "error")
    else:
        payment.status, payment.note = "Cancelled", "Cancelled by customer"
        log_action("payment.cancel", "payment", payment.id)
        db.session.commit()
        flash("Payment cancelled. You can choose a payment option again.", "success")
    return redirect(url_for("payments.pay", app_id=payment.application_id))


@bp.route("/<int:payment_id>/verify", methods=["POST"])
@role_required("staff", "admin")
def verify(payment_id):
    payment = db.session.get(Payment, payment_id)
    if payment is None:
        abort(404)
    application = get_accessible_application(payment.application_id)
    decision = request.form.get("decision")
    note = (request.form.get("note") or "").strip()[:300]
    if payment.status != "Pending" or decision not in ("Verified", "Rejected"):
        flash("This payment cannot be updated.", "error")
    elif decision == "Rejected" and not note:
        flash("Please add a note explaining why the payment was rejected.", "error")
    else:
        payment.status, payment.note = decision, note or payment.note
        payment.verified_by_id, payment.verified_at = current_user.id, utcnow()
        if decision == "Verified" and payment.invoice:
            payment.invoice.status, payment.invoice.paid_at = "Paid", utcnow()
        log_action("payment.verify", "payment", payment.id, decision)
        notify(payment.customer_id, f"Payment {decision.lower()} - {application.reference_no}", note or None,
               "/portal/payments")
        db.session.commit()
        flash(f"Payment marked {decision.lower()}.", "success")
    return redirect(request.referrer or url_for("admin.payments"))
