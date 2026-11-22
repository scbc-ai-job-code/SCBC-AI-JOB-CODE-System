from app.extensions import db
from app.models import Application, ApplicationComment, Notification
from tests.conftest import assign


def _setup(app, staff_user, admin_user, submitted_id):
    assign(submitted_id, staff_user, admin_user)


def test_status_flow_is_saved_with_history(app, staff_client, staff_user, admin_user, customer, submitted_id):
    _setup(app, staff_user, admin_user, submitted_id)
    staff_client.post(f"/staff/applications/{submitted_id}/status", data={"status": "Under Review", "comment": "Starting"})
    a = db.session.get(Application, submitted_id)
    assert a.status == "Under Review" and a.history[0].to_status == "Under Review" and a.history[0].comment == "Starting"
    assert Notification.query.filter_by(user_id=customer.id, title=f"Application {a.reference_no}: Under Review").count() == 1


def test_invalid_transition_and_comment_rules(app, staff_client, staff_user, admin_user, submitted_id):
    _setup(app, staff_user, admin_user, submitted_id)
    staff_client.post(f"/staff/applications/{submitted_id}/status", data={"status": "Completed"})
    assert db.session.get(Application, submitted_id).status == "Submitted"
    staff_client.post(f"/staff/applications/{submitted_id}/status", data={"status": "Under Review"})
    staff_client.post(f"/staff/applications/{submitted_id}/status", data={"status": "Action Required", "comment": ""})
    assert db.session.get(Application, submitted_id).status == "Under Review"


def test_full_lifecycle_and_customer_resubmission(app, cust_client, staff_client, staff_user, admin_user, submitted_id):
    _setup(app, staff_user, admin_user, submitted_id)
    post = lambda s, c="note": staff_client.post(f"/staff/applications/{submitted_id}/status", data={"status": s, "comment": c})
    post("Under Review")
    post("Action Required", "Fix the address")
    assert db.session.get(Application, submitted_id).is_editable
    page = cust_client.get(f"/registration/{submitted_id}/step/10")
    assert b"Resubmit application" in page.data
    assert cust_client.post(f"/registration/{submitted_id}/submit").status_code == 302
    assert db.session.get(Application, submitted_id).status == "Under Review"
    for s in ("Submitted to DRC / e-ROC", "Officially Approved", "Completed"):
        post(s)
    assert db.session.get(Application, submitted_id).status == "Completed"
    assert b"Completed" in cust_client.get(f"/tracking/{submitted_id}").data


def test_comments_and_internal_notes(app, cust_client, staff_client, staff_user, admin_user, submitted_id):
    _setup(app, staff_user, admin_user, submitted_id)
    staff_client.post(f"/tracking/{submitted_id}/comment", data={"body": "Visible to customer"})
    staff_client.post(f"/tracking/{submitted_id}/comment", data={"body": "Secret staff note", "internal": "1"})
    cust_client.post(f"/tracking/{submitted_id}/comment", data={"body": "Customer question here"})
    assert ApplicationComment.query.count() == 3
    page = cust_client.get(f"/tracking/{submitted_id}").data
    assert b"Visible to customer" in page and b"Secret staff note" not in page
    assert b"Secret staff note" in staff_client.get(f"/tracking/{submitted_id}").data
    assert cust_client.post(f"/tracking/{submitted_id}/comment", data={"body": "x"}).status_code == 302
    assert ApplicationComment.query.count() == 3


def test_reference_lookup(cust_client, cust2_client, submitted_id):
    ref = db.session.get(Application, submitted_id).reference_no
    assert cust_client.post("/tracking/lookup", data={"reference": ref}).headers["Location"].endswith(f"/tracking/{submitted_id}")
    assert cust2_client.post("/tracking/lookup", data={"reference": ref}).headers["Location"].endswith("/portal/applications")


def test_customer_cannot_change_status(cust_client, submitted_id):
    assert cust_client.post(f"/staff/applications/{submitted_id}/status", data={"status": "Under Review"}).status_code == 403


def test_customer_notified_when_payment_opens(app, staff_client, staff_user, admin_user, customer, submitted_id):
    assign(submitted_id, staff_user, admin_user)
    for st in ("Under Review", "Submitted to DRC / e-ROC"):
        staff_client.post(f"/staff/applications/{submitted_id}/status", data={"status": st, "comment": "ok"})
    assert Notification.query.filter(Notification.user_id == customer.id,
                                     Notification.title.like("Payment is now open%")).count() == 1
    assert db.session.get(Application, submitted_id).is_payable
