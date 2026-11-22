import pytest

from tests.conftest import assign


@pytest.mark.parametrize("kind", ["summary", "checklist", "receipt"])
def test_owner_can_generate_pdfs(cust_client, submitted_id, kind):
    r = cust_client.get(f"/reports/pdf/{kind}/{submitted_id}")
    assert r.status_code == 200 and r.mimetype == "application/pdf" and r.data.startswith(b"%PDF")


def test_invoice_pdf(cust_client, cust2_client, submitted_id):
    from app.models import Invoice
    inv = Invoice.query.one()
    r = cust_client.get(f"/reports/pdf/invoice/{inv.id}")
    assert r.status_code == 200 and r.data.startswith(b"%PDF")
    assert cust2_client.get(f"/reports/pdf/invoice/{inv.id}").status_code == 404


def test_internal_report_is_staff_only(cust_client, admin_client, staff_client, staff_user, admin_user, submitted_id):
    assert cust_client.get(f"/reports/pdf/internal/{submitted_id}").status_code == 403
    r = admin_client.get(f"/reports/pdf/internal/{submitted_id}")
    assert r.status_code == 200 and r.data.startswith(b"%PDF")
    assign(submitted_id, staff_user, admin_user)
    assert staff_client.get(f"/reports/pdf/internal/{submitted_id}").status_code == 200


def test_unknown_kind_and_draft_receipt(cust_client, draft_id):
    assert cust_client.get(f"/reports/pdf/nope/{draft_id}").status_code == 404
    assert cust_client.get(f"/reports/pdf/receipt/{draft_id}").status_code == 404
    assert cust_client.get(f"/reports/pdf/summary/{draft_id}").status_code == 200


def test_special_characters_do_not_break_pdf(app, cust_client, draft_id):
    from app.extensions import db
    from app.models import Application
    db.session.get(Application, draft_id).company.business_activity = "R&D <b>unclosed & more"
    db.session.commit()
    assert cust_client.get(f"/reports/pdf/summary/{draft_id}").status_code == 200
