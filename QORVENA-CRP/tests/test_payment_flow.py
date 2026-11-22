from app.extensions import db
from app.models import Application, Payment


def _state(app_id):
    db.session.expire_all()
    return db.session.get(Application, app_id).payment_state


def test_payment_is_visible_and_clear_at_every_stage(app, cust_client, admin_client, submitted_id):
    # 1. locked until officer approval: visible everywhere, no Pay button
    assert _state(submitted_id) == "locked"
    for url in ("/portal/payments", "/portal/applications", f"/tracking/{submitted_id}"):
        html = cust_client.get(url).data.decode()
        assert "Locked until approval" in html and "Pay now" not in html, url
    # 2. approved: Pay now on payments, dashboard, applications, tracking + sidebar count
    a = db.session.get(Application, submitted_id)
    a.status = "Submitted to DRC / e-ROC"
    db.session.commit()
    assert _state(submitted_id) == "due"
    for url in ("/portal/payments", "/portal/dashboard", "/portal/applications", f"/tracking/{submitted_id}"):
        assert "Pay now" in cust_client.get(url).data.decode(), url
    assert 'Payments<span class="pill">1</span>' in cust_client.get("/portal/dashboard").data.decode()
    assert "Next step" in cust_client.get(f"/tracking/{submitted_id}").data.decode()
    # 3. customer pays -> awaiting verification, button gone
    cust_client.post(f"/payments/pay/{submitted_id}", data={"method": "Bank Transfer", "reference": "TXN-12345"})
    assert _state(submitted_id) == "pending"
    html = cust_client.get("/portal/payments").data.decode()
    assert "Awaiting verification" in html and "Pay now" not in html and "TXN-12345" in html
    # 4. rejected payment -> Pay now returns so the customer can retry
    p = Payment.query.one()
    admin_client.post(f"/payments/{p.id}/verify", data={"decision": "Rejected", "note": "Slip unreadable"})
    assert _state(submitted_id) == "due"
    assert "Pay now" in cust_client.get("/portal/payments").data.decode()
    # 5. second payment verified -> Paid
    cust_client.post(f"/payments/pay/{submitted_id}", data={"method": "Cash at Office"})
    admin_client.post(f"/payments/{Payment.query.filter_by(status='Pending').one().id}/verify", data={"decision": "Verified"})
    assert _state(submitted_id) == "paid"
    html = cust_client.get("/portal/payments").data.decode()
    assert "Paid" in html and "Pay now" not in html


def test_pay_later_leads_back_to_payments_and_return_works(app, cust_client, payable_id):
    html = cust_client.get(f"/payments/pay/{payable_id}").data.decode()
    assert "Pay later" in html and "/portal/payments" in html and "Payments</strong> in the left menu" in html
    assert cust_client.get("/portal/payments").status_code == 200
    assert cust_client.get(f"/payments/pay/{payable_id}").status_code == 200


def test_next_step_messages(app, submitted_id):
    a = db.session.get(Application, submitted_id)
    assert "reviewing" in a.next_step
    a.status = "Action Required"
    assert "resubmit" in a.next_step
    a.status = "Rejected"
    assert "rejected" in a.next_step
    assert a.payment_state == "rejected"


def test_staff_one_click_approval_opens_payment(app, cust_client, staff_client, staff_user, admin_user, customer, submitted_id):
    from app.models import Notification
    from tests.conftest import assign
    assign(submitted_id, staff_user, admin_user)
    assert b"Approve &amp; open payment" in staff_client.get(f"/staff/applications/{submitted_id}").data
    assert cust_client.post(f"/staff/applications/{submitted_id}/approve").status_code == 403
    staff_client.post(f"/staff/applications/{submitted_id}/approve")
    db.session.expire_all()
    a = db.session.get(Application, submitted_id)
    assert a.status == "Submitted to DRC / e-ROC" and a.payment_state == "due"
    assert [h.to_status for h in a.history][:2] == ["Submitted to DRC / e-ROC", "Under Review"]
    assert Notification.query.filter(Notification.user_id == customer.id, Notification.title.like("Payment is now open%")).count() == 1
    assert "Pay now" in cust_client.get("/portal/payments").data.decode()
    staff_client.post(f"/staff/applications/{submitted_id}/approve")  # already approved -> rejected politely
    assert db.session.get(Application, submitted_id).status == "Submitted to DRC / e-ROC"


def test_admin_can_approve_too(app, admin_client, submitted_id):
    admin_client.post(f"/staff/applications/{submitted_id}/approve")
    db.session.expire_all()
    assert db.session.get(Application, submitted_id).payment_state == "due"


def test_cancel_pending_payment_and_pay_again(app, cust_client, cust2_client, payable_id):
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Bank Transfer", "reference": "TXN-11111"})
    p = Payment.query.one()
    html = cust_client.get(f"/payments/pay/{payable_id}").data.decode()
    assert "awaiting verification" in html and "Cancel and pay again" in html and "<fieldset class=\"plain\" disabled>" in html
    assert cust2_client.post(f"/payments/{p.id}/cancel").status_code == 404
    assert cust_client.post(f"/payments/{p.id}/cancel").status_code == 302
    db.session.expire_all()
    assert db.session.get(Payment, p.id).status == "Cancelled" and _state(payable_id) == "due"
    assert "<fieldset class=\"plain\" disabled>" not in cust_client.get(f"/payments/pay/{payable_id}").data.decode()
    cust_client.post(f"/payments/pay/{payable_id}", data={"method": "Cash at Office"})
    assert Payment.query.filter_by(status="Pending").count() == 1 and Payment.query.count() == 2
    assert cust_client.post(f"/payments/{p.id}/cancel").status_code == 302  # already cancelled -> no change
    assert db.session.get(Payment, p.id).status == "Cancelled"
