import pytest

from tests.conftest import assign


@pytest.mark.parametrize("url", ["/portal/dashboard", "/staff/dashboard", "/admin/dashboard", "/notifications/",
                                 "/registration/start", "/auth/profile"])
def test_anonymous_redirected_to_login(client, url):
    r = client.get(url)
    assert r.status_code == 302 and "/auth/login" in r.headers["Location"]


def test_customer_cannot_use_staff_or_admin(cust_client):
    for url in ("/admin/dashboard", "/admin/customers", "/admin/audit", "/staff/dashboard", "/reports/export/payments.csv"):
        assert cust_client.get(url).status_code == 403


def test_staff_cannot_use_admin_or_customer_portal(staff_client):
    for url in ("/admin/dashboard", "/admin/staff", "/portal/dashboard", "/registration/start"):
        assert staff_client.get(url).status_code == 403


def test_admin_can_open_admin_pages(admin_client):
    for url in ("/admin/dashboard", "/admin/customers", "/admin/staff", "/admin/applications", "/admin/documents",
                "/admin/payments", "/admin/reports", "/admin/analytics", "/admin/notifications", "/admin/audit",
                "/admin/settings"):
        assert admin_client.get(url).status_code == 200, url


def test_customer_cannot_see_other_customers_application(cust2_client, submitted_id):
    assert cust2_client.get(f"/tracking/{submitted_id}").status_code == 404
    assert cust2_client.get(f"/registration/{submitted_id}/step/1").status_code == 404
    assert cust2_client.get(f"/reports/pdf/summary/{submitted_id}").status_code == 404
    assert cust2_client.post(f"/registration/{submitted_id}/submit").status_code == 404
    assert cust2_client.get(f"/payments/pay/{submitted_id}").status_code == 404


def test_staff_only_sees_assigned_applications(app, staff_client, staff_user, admin_user, submitted_id):
    assert staff_client.get(f"/staff/applications/{submitted_id}").status_code == 404
    assign(submitted_id, staff_user, admin_user)
    assert staff_client.get(f"/staff/applications/{submitted_id}").status_code == 200


def test_security_headers_present(client):
    r = client.get("/")
    assert r.headers["X-Content-Type-Options"] == "nosniff"
    assert "default-src 'self'" in r.headers["Content-Security-Policy"]
    assert r.status_code == 200


def test_error_pages(client):
    assert client.get("/does-not-exist").status_code == 404


def test_public_pages_load(client):
    for url in ("/", "/about", "/services", "/payment", "/resources", "/faq", "/contact", "/privacy", "/terms",
                "/auth/login", "/auth/register", "/auth/forgot-password"):
        assert client.get(url).status_code == 200, url
