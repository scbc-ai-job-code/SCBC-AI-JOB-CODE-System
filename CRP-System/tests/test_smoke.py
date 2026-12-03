from app.extensions import db
from app.models import Application, BeneficialOwner


def test_root_opens_new_registration(client):
    r = client.get("/")
    assert r.status_code == 302 and "/registration/start" in r.headers["Location"]
    r = client.get("/registration/start")
    assert r.status_code == 302 and "/step/1" in r.headers["Location"]
    page = client.get(r.headers["Location"])
    assert b"Company Registration" in page.data


def test_removed_pages_are_gone(client):
    for path in ("/auth/login", "/auth/register", "/admin/dashboard", "/payments/pay/1", "/services", "/payment"):
        assert client.get(path).status_code == 404


def test_nav_links(client):
    html = client.get("/about").data.decode()
    for label in ("New Registration", "About", "Resources", "FAQ", "Contact"):
        assert label in html
    for label in ("Login", "Sign in", "Services", "Payment", "Admin"):
        assert f">{label}<" not in html


def test_resources_checklist(client):
    html = client.get("/resources").data.decode()
    for t in ("Company Registration", "Directors", "Stakeholders", "Company Secretary",
              "Beneficial Ownership", "Registered Office", "Document Upload", "Review"):
        assert t in html


def test_beneficial_owner_address(client):
    client.get("/registration/start")
    app_id = Application.query.first().id
    r = client.post(f"/registration/{app_id}/step/7", data={
        "action": "add", "full_name": "Anna", "nic_passport": "199012345678", "nationality": "Sri Lankan",
        "address": "1 Main St", "province": "Western", "district": "Colombo",
        "ds_office": "Colombo", "ownership_percent": "60", "control_type": "Direct shareholding"})
    assert r.status_code == 302
    bo = BeneficialOwner.query.one()
    assert (bo.province, bo.district, bo.ds_office) == ("Western", "Colombo", "Colombo")
    bad = client.post(f"/registration/{app_id}/step/7", data={
        "action": "add", "full_name": "B", "nic_passport": "199012345679", "nationality": "Sri Lankan",
        "address": "x", "province": "Southern", "district": "Colombo", "ds_office": "Colombo",
        "ownership_percent": "10", "control_type": "Direct shareholding"})
    assert bad.status_code == 400


def test_each_visitor_gets_own_draft(app):
    a, b = app.test_client(), app.test_client()
    a.get("/registration/start"); b.get("/registration/start")
    assert Application.query.count() == 2
    assert Application.query.first().customer_id != Application.query.all()[1].customer_id
