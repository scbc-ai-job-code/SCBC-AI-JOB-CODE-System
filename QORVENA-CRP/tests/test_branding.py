import pytest

SITE = b"Company Registration Portal"


@pytest.mark.parametrize("url", ["/", "/about", "/services", "/payment", "/faq", "/contact", "/privacy", "/terms",
                                 "/auth/login", "/auth/register"])
def test_site_name_in_title_navbar_footer(client, url):
    html = client.get(url).data
    assert b"| Company Registration Portal</title>" in html
    assert html.count(SITE) >= 3  # title + navbar brand + footer
    assert b"QORVENA" not in html


def test_homepage_is_not_described_as_government(client):
    html = client.get("/").data.lower()
    assert b"not a government" in html and b"official government" not in html


def test_login_page_elements(client):
    html = client.get("/auth/login").data.decode()
    for needle in ('name="email"', 'name="password"', 'type="password"', "data-toggle-password",
                   "Forgot password?", ">Login</button>", "Remember", "Show</button>"):
        assert needle in html, needle


def test_dashboards_show_site_name(cust_client, staff_client, admin_client):
    for c, url in [(cust_client, "/portal/dashboard"), (staff_client, "/staff/dashboard"), (admin_client, "/admin/dashboard")]:
        html = c.get(url).data
        assert html.count(SITE) >= 2 and b"| Company Registration Portal</title>" in html


def test_login_still_works_after_redesign(client, customer):
    from tests.conftest import PASSWORD
    assert client.post("/auth/login", data={"email": customer.email, "password": PASSWORD}).status_code == 302


def test_payment_replaces_pricing(client):
    import glob
    html = client.get("/").data
    assert b">Payment</a>" in html and b"ricing" not in html
    assert client.get("/payment").status_code == 200 and client.get("/pricing").status_code == 404
    for path in glob.glob("app/templates/**/*.html", recursive=True):
        assert "pricing" not in open(path, encoding="utf-8").read().lower(), path


def test_payment_page_content(client):
    html = client.get("/payment").data.decode()
    for needle in ("Submit Application", "Officer Review", "Pay After Approval", "Card", "Bank Transfer", "Cash at Office"):
        assert needle in html, needle
    assert "skyline" not in html  # background comes from CSS, not markup
    css = client.get("/static/css/qorvena.css").data.decode()
    assert "skyline.svg" in css
    assert client.get("/static/images/skyline.svg").status_code == 200
