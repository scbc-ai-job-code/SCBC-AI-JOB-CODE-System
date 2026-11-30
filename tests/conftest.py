import io
import shutil

import pytest

from app import create_app
from app.extensions import db
from app.models import (REQUIRED_DOCUMENT_TYPES, Application, CustomerProfile, Role, Service,
                        StaffAssignment, StaffProfile, User)
from app.utils.seed import seed_reference_data
from config import TestConfig

PASSWORD = "Str0ngPassw0rd!"
PDF = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"


@pytest.fixture()
def app():
    application = create_app(TestConfig)
    with application.app_context():
        db.create_all()
        seed_reference_data()
        yield application
        db.session.remove()
        db.drop_all()
    shutil.rmtree(TestConfig.UPLOAD_FOLDER, ignore_errors=True)


def make_user(email, role, name=None):
    user = User(email=email, full_name=name or email.split("@")[0].title(),
                role=Role.query.filter_by(name=role).one())
    user.set_password(PASSWORD)
    if role == "customer":
        user.customer_profile = CustomerProfile()
    if role == "staff":
        user.staff_profile = StaffProfile()
    db.session.add(user)
    db.session.commit()
    return user


def logged_in_client(app, email):
    c = app.test_client()
    r = c.post("/auth/login", data={"email": email, "password": PASSWORD})
    assert r.status_code == 302, "login failed in test helper"
    return c


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def customer(app):
    return make_user("cust1@example.com", "customer")


@pytest.fixture()
def customer2(app):
    return make_user("cust2@example.com", "customer")


@pytest.fixture()
def staff_user(app):
    return make_user("staff1@example.com", "staff")


@pytest.fixture()
def admin_user(app):
    return make_user("admin1@example.com", "admin")


@pytest.fixture()
def cust_client(app, customer):
    return logged_in_client(app, customer.email)


@pytest.fixture()
def cust2_client(app, customer2):
    return logged_in_client(app, customer2.email)


@pytest.fixture()
def staff_client(app, staff_user):
    return logged_in_client(app, staff_user.email)


@pytest.fixture()
def admin_client(app, admin_user):
    return logged_in_client(app, admin_user.email)


def build_application(client, service_code="PVT-LTD"):
    """Drive the real wizard over HTTP and return the new application id."""
    service = Service.query.filter_by(code=service_code).one()
    assert client.post("/registration/start", data={"service_id": service.id}).status_code == 302
    app_id = Application.query.order_by(Application.id.desc()).first().id
    base = f"/registration/{app_id}/step/"
    client.post(base + "1", data={"business_activity": "Software development", "description": "Custom software",
                                  "authorized_capital": "100000", "contact_email": "info@example.lk",
                                  "contact_phone": "0771234567", "nav": "next"})
    client.post(base + "2", data={"company_type": "Private Limited Company", "nav": "next"})
    client.post(base + "3", data={"proposed_name_1": "Test Ventures (Pvt) Ltd", "nav": "next"})
    client.post(base + "4", data={"action": "add", "full_name": "Anna Director", "nic_passport": "199012345678",
                                  "nationality": "Sri Lankan", "date_of_birth": "1990-01-01",
                                  "address": "1 Main Street, Colombo", "email": "anna@example.lk", "phone": "0771111111"})
    client.post(base + "5", data={"action": "add", "full_name": "Anna Director", "nic_passport": "199012345678",
                                  "nationality": "Sri Lankan", "address": "1 Main Street, Colombo",
                                  "shares_count": "100", "share_type": "Ordinary"})
    client.post(base + "6", data={"action": "add", "full_name": "Sam Secretary", "nic_passport": "198511111111",
                                  "address": "2 Lake Road, Colombo", "email": "sam@example.lk", "phone": "0772222222"})
    client.post(base + "7", data={"action": "add", "full_name": "Anna Director", "nic_passport": "199012345678",
                                  "nationality": "Sri Lankan", "address": "1 Main Street, Colombo",
                                  "ownership_percent": "100", "control_type": "Direct shareholding"})
    client.post(base + "8", data={"address_line1": "10 Galle Road", "city": "Colombo", "district": "Colombo",
                                  "postal_code": "00300", "nav": "next"})
    return app_id


def upload(client, app_id, doc_type, content=PDF, filename="doc.pdf"):
    return client.post("/documents/upload", content_type="multipart/form-data",
                       data={"application_id": app_id, "doc_type": doc_type, "file": (io.BytesIO(content), filename)})


def upload_required(client, app_id):
    for t in REQUIRED_DOCUMENT_TYPES:
        upload(client, app_id, t)


@pytest.fixture()
def draft_id(app, cust_client):
    app_id = build_application(cust_client)
    return app_id


@pytest.fixture()
def submitted_id(app, cust_client):
    app_id = build_application(cust_client)
    upload_required(cust_client, app_id)
    r = cust_client.post(f"/registration/{app_id}/submit")
    assert r.status_code == 302
    assert db.session.get(Application, app_id).status == "Submitted"
    return app_id


def assign(app_id, staff_user, admin_user=None):
    db.session.add(StaffAssignment(application_id=app_id, staff_id=staff_user.id,
                                   assigned_by_id=admin_user.id if admin_user else None))
    db.session.commit()


@pytest.fixture()
def payable_id(app, submitted_id):
    """Submitted application that an officer has approved, so payment is open."""
    a = db.session.get(Application, submitted_id)
    a.status = "Submitted to DRC / e-ROC"
    db.session.commit()
    return submitted_id
