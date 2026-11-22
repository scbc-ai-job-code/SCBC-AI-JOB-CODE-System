from app.auth.routes import create_reset_token
from app.extensions import db
from app.models import User
from tests.conftest import PASSWORD


def test_register_creates_hashed_customer(client):
    r = client.post("/auth/register", data={"full_name": "New Person", "email": "New@Example.com",
                                            "password": PASSWORD, "confirm": PASSWORD})
    assert r.status_code == 302
    user = User.query.filter_by(email="new@example.com").one()
    assert user.role_name == "customer"
    assert user.password_hash != PASSWORD and user.password_hash.startswith("pbkdf2:")


def test_register_rejects_duplicate_and_weak_password(client, customer):
    r = client.post("/auth/register", data={"full_name": "Dup", "email": customer.email,
                                            "password": PASSWORD, "confirm": PASSWORD})
    assert r.status_code == 200 and b"already exists" in r.data
    r = client.post("/auth/register", data={"full_name": "Weak", "email": "weak@example.com",
                                            "password": "short", "confirm": "short"})
    assert r.status_code == 200 and User.query.filter_by(email="weak@example.com").first() is None


def test_login_redirects_by_role(app, client, customer, staff_user, admin_user):
    for user, target in [(customer, "/portal/dashboard"), (staff_user, "/staff/dashboard"), (admin_user, "/admin/dashboard")]:
        c = app.test_client()
        r = c.post("/auth/login", data={"email": user.email, "password": PASSWORD})
        assert r.status_code == 302 and r.headers["Location"].endswith(target)


def test_login_failures(client, customer):
    r = client.post("/auth/login", data={"email": customer.email, "password": "wrong-password-1"})
    assert r.status_code == 200 and b"Invalid email or password" in r.data
    customer.is_enabled = False
    db.session.commit()
    r = client.post("/auth/login", data={"email": customer.email, "password": PASSWORD})
    assert r.status_code == 200


def test_login_does_not_follow_external_redirects(client, customer):
    r = client.post("/auth/login?next=//evil.example.com", data={"email": customer.email, "password": PASSWORD})
    assert r.status_code == 302 and "evil.example.com" not in r.headers["Location"]


def test_logout_requires_post(cust_client):
    assert cust_client.get("/auth/logout").status_code == 405
    assert cust_client.post("/auth/logout").status_code == 302
    assert cust_client.get("/portal/dashboard").status_code == 302


def test_password_reset_flow_and_single_use(app, client, customer):
    token = create_reset_token(customer)
    assert client.get(f"/auth/reset-password/{token}").status_code == 200
    new_pw = "Another0Passw0rd"
    r = client.post(f"/auth/reset-password/{token}", data={"password": new_pw, "confirm": new_pw})
    assert r.status_code == 302
    assert client.post("/auth/login", data={"email": customer.email, "password": new_pw}).status_code == 302
    r = client.get(f"/auth/reset-password/{token}")
    assert r.status_code == 302  # token already used
    assert client.get("/auth/reset-password/not-a-real-token").status_code == 302


def test_forgot_password_is_generic(client, customer):
    a = client.post("/auth/forgot-password", data={"email": customer.email}, follow_redirects=True)
    b = client.post("/auth/forgot-password", data={"email": "nobody@example.com"}, follow_redirects=True)
    assert b"reset link has been issued" in a.data and b"reset link has been issued" in b.data


def test_profile_update(cust_client, customer):
    r = cust_client.post("/auth/profile", data={"full_name": "Updated Name", "phone": "0771234567",
                                                "nic_passport": "199012345678", "address": "Somewhere", "city": "Jaffna"})
    assert r.status_code == 302
    assert db.session.get(User, customer.id).full_name == "Updated Name"
    assert db.session.get(User, customer.id).customer_profile.city == "Jaffna"


def test_change_password(cust_client, customer):
    r = cust_client.post("/auth/settings", data={"current_password": "bad", "new_password": "Brand0NewPass1", "confirm": "Brand0NewPass1"})
    assert r.status_code == 200
    r = cust_client.post("/auth/settings", data={"current_password": PASSWORD, "new_password": "Brand0NewPass1", "confirm": "Brand0NewPass1"})
    assert r.status_code == 302
    assert db.session.get(User, customer.id).check_password("Brand0NewPass1")
