from app.extensions import db
from app.models import Application, Company, Invoice, Notification
from tests.conftest import build_application, upload_required


def test_start_creates_draft_with_history(app, cust_client, customer):
    app_id = build_application(cust_client)
    a = db.session.get(Application, app_id)
    assert a.status == "Draft" and a.customer_id == customer.id and a.reference_no.startswith("QRV-")
    assert a.history[-1].to_status == "Draft"


def test_wizard_saves_all_steps(app, draft_id):
    c = db.session.get(Application, draft_id).company
    assert c.proposed_name_1 == "Test Ventures (Pvt) Ltd" and c.company_type == "Private Limited Company"
    assert len(c.directors) == len(c.shareholders) == len(c.secretaries) == len(c.beneficial_owners) == 1
    assert c.district == "Colombo" and float(c.authorized_capital) == 100000.0


def test_draft_can_be_resumed(cust_client, draft_id):
    r = cust_client.get(f"/registration/{draft_id}/step/3")
    assert r.status_code == 200 and b"Test Ventures" in r.data


def test_validation_errors(cust_client, draft_id):
    base = f"/registration/{draft_id}/step/"
    r = cust_client.post(base + "1", data={"business_activity": "", "contact_email": "not-an-email"})
    assert r.status_code == 400 and b"is required" in r.data
    r = cust_client.post(base + "4", data={"action": "add", "full_name": "Kid", "nic_passport": "200912345678",
                                           "nationality": "Sri Lankan", "date_of_birth": "2015-01-01",
                                           "address": "x street", "email": "k@example.lk", "phone": "0771111111"})
    assert r.status_code == 400 and b"at least 18" in r.data
    r = cust_client.post(base + "7", data={"action": "add", "full_name": "Over", "nic_passport": "199012345678",
                                           "nationality": "X", "address": "a street", "ownership_percent": "150",
                                           "control_type": "Direct shareholding"})
    assert r.status_code == 400
    r = cust_client.post(base + "2", data={"company_type": "Made Up Type"})
    assert r.status_code == 400


def test_remove_person(app, cust_client, draft_id):
    c = db.session.get(Application, draft_id).company
    cust_client.post(f"/registration/{draft_id}/step/6", data={"action": "delete", "item_id": c.secretaries[0].id})
    db.session.expire_all()
    assert db.session.get(Application, draft_id).company.secretaries == []


def test_submit_blocked_when_incomplete(app, cust_client, draft_id):
    r = cust_client.post(f"/registration/{draft_id}/submit")
    assert r.status_code == 302
    assert db.session.get(Application, draft_id).status == "Draft"
    page = cust_client.get(f"/registration/{draft_id}/step/10")
    assert b"Missing document" in page.data


def test_submit_success_creates_invoice_and_locks_editing(app, cust_client, admin_user, submitted_id):
    a = db.session.get(Application, submitted_id)
    assert a.submitted_at is not None
    inv = Invoice.query.filter_by(application_id=submitted_id).one()
    assert float(inv.amount) == float(a.service.price) and inv.status == "Unpaid"
    assert Notification.query.filter_by(user_id=admin_user.id).count() >= 1
    r = cust_client.post(f"/registration/{submitted_id}/step/1", data={"business_activity": "Hacked"})
    assert r.status_code == 302
    assert db.session.get(Application, submitted_id).company.business_activity == "Software development"


def test_customer_dashboard_uses_database(cust_client, submitted_id):
    r = cust_client.get("/portal/dashboard")
    assert r.status_code == 200 and b"Total applications" in r.data
    assert b"Test Ventures" in cust_client.get("/portal/applications").data
