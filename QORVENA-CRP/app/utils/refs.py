import secrets
from datetime import datetime

from ..models import Application, Invoice
from ..extensions import db


def _unique(prefix, model, column):
    year = datetime.utcnow().year
    while True:
        value = f"{prefix}-{year}-{secrets.randbelow(10**6):06d}"
        if not model.query.filter(column == value).first():
            return value


def generate_reference():
    return _unique("QRV", Application, Application.reference_no)


def ensure_invoice(application):
    invoice = Invoice.query.filter_by(application_id=application.id).first()
    if invoice:
        return invoice
    invoice = Invoice(invoice_no=_unique("INV", Invoice, Invoice.invoice_no), application_id=application.id,
                      amount=application.service.price, currency=application.service.currency)
    db.session.add(invoice)
    db.session.flush()
    return invoice
