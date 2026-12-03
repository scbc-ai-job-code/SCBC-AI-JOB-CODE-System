from ..extensions import db
from ..models import Role, Service

ROLES = [("customer", "Registers companies and tracks applications"),
         ("staff", "Reviews assigned applications"),
         ("admin", "Full platform administration")]

# Sample catalogue. Prices are PLACEHOLDERS: set real prices in Admin > Settings.
SERVICES = [
    ("PVT-LTD", "Private Limited Company Registration",
     "Preparation, review and submission support for a private limited company.", 25000),
    ("PUBLIC-LTD", "Public Limited Company Registration",
     "Preparation and submission support for a public limited company.", 60000),
    ("GUARANTEE", "Company Limited by Guarantee",
     "Support for registering a company limited by guarantee.", 35000),
    ("OVERSEAS", "Overseas Company Registration",
     "Support for registering an overseas company in Sri Lanka.", 75000),
]


def seed_reference_data():
    for name, desc in ROLES:
        if not Role.query.filter_by(name=name).first():
            db.session.add(Role(name=name, description=desc))
    for code, name, desc, price in SERVICES:
        if not Service.query.filter_by(code=code).first():
            db.session.add(Service(code=code, name=name, description=desc, price=price))
    db.session.commit()
