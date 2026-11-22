from app.extensions import db
from app.models import Application, Invoice, Notification, Payment
from tests.conftest import assign


def test_pay_requires_submission(cust_client, draft_id):
    r = cust_client.get(f"/payments/pay/{draft_id}")
    assert r.status_code == 302 and "step/10" in r.headers["Location"]


def test_payment_amount_comes_from_invoice(app, cust_client, payable_id):
    inv = Invoice.query.filter_by(application_id=payable_id).one()
    r = cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Bank Transfer", "reference": "TXN-12345", "amount": "1"})
    assert r.status_code == 302
    p = Payment.query.one()
    assert p.amount == inv.amount and p.status == "Pending" and p.reference == "TXN-12345"
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Bank Transfer", "reference": "TXN-99999"})
    assert Payment.query.count() == 1  # duplicate pending blocked


def test_payment_validation(cust_client, payable_id):
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Bank Transfer", "reference": ""})
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Bitcoin", "reference": "TXN-12345"})
    assert Payment.query.count() == 0
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Cash at Office", "reference": ""})
    assert Payment.query.count() == 1


def test_sandbox_card_is_flagged(cust_client, payable_id):
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Card (sandbox only)", "reference": "SBX-0001"})
    assert "Sandbox" in Payment.query.one().note


def test_admin_verifies_payment_and_invoice_paid(app, cust_client, admin_client, customer, payable_id):
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Bank Transfer", "reference": "TXN-12345"})
    p = Payment.query.one()
    assert cust_client.post(f"/payments/{p.id}/verify", data={"decision": "Verified"}).status_code == 403
    admin_client.post(f"/payments/{p.id}/verify", data={"decision": "Verified"})
    db.session.expire_all()
    assert db.session.get(Payment, p.id).status == "Verified" and db.session.get(Payment, p.id).verified_at
    assert Invoice.query.one().status == "Paid" and Invoice.query.one().paid_at
    assert Notification.query.filter(Notification.user_id == customer.id, Notification.title.like("Payment verified%")).count() == 1
    r = cust_client.get(f"/payments/pay/{payable_id}")
    assert r.status_code == 302  # already paid


def test_reject_requires_note_and_allows_retry(app, cust_client, admin_client, payable_id):
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Bank Transfer", "reference": "TXN-12345"})
    p = Payment.query.one()
    admin_client.post(f"/payments/{p.id}/verify", data={"decision": "Rejected", "note": ""})
    assert db.session.get(Payment, p.id).status == "Pending"
    admin_client.post(f"/payments/{p.id}/verify", data={"decision": "Rejected", "note": "Slip unreadable"})
    assert db.session.get(Payment, p.id).status == "Rejected"
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Bank Transfer", "reference": "TXN-77777"})
    assert Payment.query.count() == 2


def test_staff_can_verify_only_assigned(app, cust_client, staff_client, staff_user, admin_user, payable_id):
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Bank Transfer", "reference": "TXN-12345"})
    p = Payment.query.one()
    assert staff_client.post(f"/payments/{p.id}/verify", data={"decision": "Verified"}).status_code == 404
    assign(payable_id, staff_user, admin_user)
    staff_client.post(f"/payments/{p.id}/verify", data={"decision": "Verified"})
    assert db.session.get(Payment, p.id).status == "Verified"


def test_payment_pages_and_admin_list(cust_client, admin_client, payable_id):
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Bank Transfer", "reference": "TXN-12345"})
    assert b"TXN-12345" in cust_client.get("/portal/payments").data
    assert b"TXN-12345" in admin_client.get("/admin/payments").data


def test_submit_opens_payment_page_locked_until_approval(app, cust_client):
    from tests.conftest import build_application, upload_required
    app_id = build_application(cust_client)
    upload_required(cust_client, app_id)
    r = cust_client.post(f"/registration/{app_id}/submit")
    assert r.status_code == 302 and r.headers["Location"].endswith(f"/payments/pay/{app_id}")
    page = cust_client.get(f"/payments/pay/{app_id}")
    html = page.data.decode()
    assert page.status_code == 200 and "locked until an officer approves" in html
    for needle in ("Submit Application", "Officer Review", "Pay After Approval", ">Card<", ">Bank Transfer<", ">Cash at Office<"):
        assert needle in html
    r = cust_client.post(f"/payments/pay/{app_id}", data={"method": "Bank Transfer", "reference": "TXN-12345"})
    assert r.status_code == 302 and Payment.query.count() == 0
    assert b"Pay now" not in cust_client.get(f"/tracking/{app_id}").data


def test_payment_page_shows_steps_and_three_options(cust_client, payable_id):
    html = cust_client.get(f"/payments/pay/{payable_id}").data.decode()
    for needle in ("Submit Application", "Officer Review", "Pay After Approval", ">Card<", ">Bank Transfer<",
                   ">Cash at Office<", "Submit payment", "Pay later"):
        assert needle in html, needle
    assert b"Pay now" in cust_client.get(f"/tracking/{payable_id}").data


def test_card_and_cash_options_are_recorded(cust_client, payable_id):
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Card (sandbox only)", "reference": "CARD-REQUEST"})
    assert Payment.query.one().method == "Card (sandbox only)"
