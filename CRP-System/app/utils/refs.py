import secrets
from datetime import datetime

from ..models import Application


def _unique(prefix, model, column):
    year = datetime.utcnow().year
    while True:
        value = f"{prefix}-{year}-{secrets.randbelow(10**6):06d}"
        if not model.query.filter(column == value).first():
            return value


def generate_reference():
    return _unique("QRV", Application, Application.reference_no)
