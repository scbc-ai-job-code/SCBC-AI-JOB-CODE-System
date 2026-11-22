from app.extensions import db
from app.models import Application, AuditLog, Notification, Service, StaffAssignment, User
from tests.conftest import PASSWORD


def test_admin_creates_staff_with_validation(app, admin_client):
    ok = {"full_name": "New Staff", "email": "ns@example.com", "password": "Valid0Password1", "role": "staff", "department": "Ops"}
    assert admin_client.post("/admin/staff", data=ok).status_code == 302
    u = User.query.filter_by(email="ns@example.com").one()
    assert u.role_name == "staff" and u.staff_profile.department == "Ops"
    assert admin_client.post("/admin/staff", data=ok).status_code == 400  # duplicate
    assert admin_client.post("/admin/staff", data={**ok, "email": "w@example.com", "password": "weak"}).status_code == 400
    assert User.query.filter_by(email="w@example.com").first() is None


def test_assign_and_unassign(app, admin_client, staff_user, submitted_id):
    admin_client.post(f"/admin/applications/{submitted_id}/assign", data={"staff_id": staff_user.id})
    assert StaffAssignment.query.filter_by(application_id=submitted_id, is_active=True).count() == 1
    admin_client.post(f"/admin/applications/{submitted_id}/assign", data={"staff_id": staff_user.id})
    assert StaffAssignment.query.count() == 1
    admin_client.post(f"/admin/applications/{submitted_id}/unassign/{staff_user.id}")
    assert StaffAssignment.query.filter_by(is_active=True).count() == 0
    assert Notification.query.filter_by(user_id=staff_user.id).count() == 1


def test_assign_rejects_non_staff(app, admin_client, customer, submitted_id):
    admin_client.post(f"/admin/applications/{submitted_id}/assign", data={"staff_id": customer.id})
    assert StaffAssignment.query.count() == 0


def test_disable_customer_blocks_login_and_self_disable_prevented(app, admin_client, admin_user, customer, client):
    admin_client.post(f"/admin/users/{customer.id}/toggle")
    assert client.post("/auth/login", data={"email": customer.email, "password": PASSWORD}).status_code == 200
    admin_client.post(f"/admin/users/{admin_user.id}/toggle")
    assert db.session.get(User, admin_user.id).is_enabled


def test_disabled_session_is_invalidated(app, admin_client, cust_client, customer):
    admin_client.post(f"/admin/users/{customer.id}/toggle")
    assert cust_client.get("/portal/dashboard").status_code == 302


def test_pages_show_database_data(admin_client, submitted_id, customer):
    assert b"Test Ventures" in admin_client.get("/admin/applications").data
    assert customer.email.encode() in admin_client.get("/admin/customers").data
    assert b"Director NIC" in admin_client.get("/admin/documents").data
    assert b"application.submit" in admin_client.get("/admin/audit?action=application").data


def test_settings_update_price_and_add_service(app, admin_client):
    s = Service.query.filter_by(code="PVT-LTD").one()
    admin_client.post("/admin/settings", data={"service_id": s.id, "name": s.name, "price": "31000.50", "is_active": "on"})
    assert float(db.session.get(Service, s.id).price) == 31000.50
    admin_client.post("/admin/settings", data={"code": "NEW-SVC", "name": "New", "price": "100", "is_active": "on"})
    assert Service.query.filter_by(code="NEW-SVC").count() == 1
    admin_client.post("/admin/settings", data={"service_id": s.id, "name": s.name, "price": "-5"})
    assert float(db.session.get(Service, s.id).price) == 31000.50


def test_broadcast_notification(app, admin_client, customer, customer2):
    admin_client.post("/admin/notifications", data={"audience": "customer", "title": "Maintenance", "message": "Sunday"})
    assert Notification.query.filter_by(title="Maintenance").count() == 2


def test_notifications_read_flow(app, cust_client, customer):
    from app.utils.notify import notify
    notify(customer.id, "Hello", "msg", "/portal/dashboard")
    db.session.commit()
    n = Notification.query.filter_by(user_id=customer.id).one()
    assert cust_client.post(f"/notifications/{n.id}/read").status_code == 302
    assert db.session.get(Notification, n.id).is_read


def test_exports_and_reports(admin_client, submitted_id):
    r = admin_client.get("/reports/export/applications.csv")
    assert r.status_code == 200 and r.mimetype == "text/csv" and b"QRV-" in r.data
    assert admin_client.get("/admin/reports").status_code == 200
    assert admin_client.get("/admin/analytics").status_code == 200


def test_audit_log_records_login(app, client, customer):
    client.post("/auth/login", data={"email": customer.email, "password": PASSWORD})
    client.post("/auth/login", data={"email": customer.email, "password": "wrong-pass-123"})
    actions = {l.action for l in AuditLog.query.all()}
    assert {"user.login", "user.login_failed"} <= actions


def test_contact_form_notifies_admin(app, client, admin_user):
    r = client.post("/contact", data={"name": "Visitor", "email": "v@example.com", "subject": "Question", "message": "Hello there team"})
    assert r.status_code == 302 and Notification.query.filter_by(user_id=admin_user.id).count() == 1


def test_admin_application_link_redirects_to_review(admin_client, submitted_id):
    r = admin_client.get(f"/admin/applications/{submitted_id}")
    assert r.status_code == 302 and r.headers["Location"].endswith(f"/staff/applications/{submitted_id}")
    assert admin_client.get(f"/staff/applications/{submitted_id}").status_code == 200


def test_admin_notification_link_opens(app, admin_client, admin_user, submitted_id):
    n = Notification.query.filter_by(user_id=admin_user.id).first()
    r = admin_client.post(f"/notifications/{n.id}/read")
    assert r.status_code == 302
    assert admin_client.get(r.headers["Location"]).status_code == 200
