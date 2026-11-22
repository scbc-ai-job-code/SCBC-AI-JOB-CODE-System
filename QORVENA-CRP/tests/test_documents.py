import os

from app.extensions import db
from app.models import Application, Document
from tests.conftest import PDF, assign, build_application, upload


def test_upload_valid_pdf_is_stored_privately(app, cust_client, draft_id):
    r = upload(cust_client, draft_id, "Director NIC/Passport")
    assert r.status_code == 302
    d = Document.query.one()
    assert d.status == "Pending" and len(d.sha256) == 64 and d.stored_filename != "doc.pdf"
    path = os.path.join(app.config["UPLOAD_FOLDER"], str(draft_id), d.stored_filename)
    assert os.path.isfile(path) and "static" not in path
    assert cust_client.get(f"/static/{d.stored_filename}").status_code == 404


def test_upload_rejects_bad_files(app, cust_client, draft_id):
    upload(cust_client, draft_id, "Director NIC/Passport", b"MZ\x90\x00 fake exe", "evil.exe")
    upload(cust_client, draft_id, "Director NIC/Passport", b"not really a pdf", "fake.pdf")
    upload(cust_client, draft_id, "Director NIC/Passport", b"", "empty.pdf")
    upload(cust_client, draft_id, "Bogus Type", PDF, "ok.pdf")
    assert Document.query.count() == 0


def test_upload_size_limit(app, cust_client, draft_id):
    app.config["MAX_CONTENT_LENGTH"] = 1024
    r = upload(cust_client, draft_id, "Director NIC/Passport", PDF + b"0" * 4096)
    assert r.status_code == 413 and Document.query.count() == 0


def test_download_ownership(cust_client, cust2_client, draft_id):
    upload(cust_client, draft_id, "Director NIC/Passport")
    d = Document.query.one()
    r = cust_client.get(f"/documents/{d.id}/download")
    assert r.status_code == 200 and r.data == PDF and "attachment" in r.headers["Content-Disposition"]
    assert cust_client.get(f"/documents/{d.id}/preview").status_code == 200
    assert cust2_client.get(f"/documents/{d.id}/download").status_code == 404
    assert cust2_client.get(f"/documents/{d.id}/preview").status_code == 404


def test_replace_document(cust_client, draft_id):
    import io
    upload(cust_client, draft_id, "Director NIC/Passport")
    old = Document.query.one()
    r = cust_client.post(f"/documents/{old.id}/replace", content_type="multipart/form-data",
                         data={"file": (io.BytesIO(PDF + b"v2"), "new.pdf")})
    assert r.status_code == 302
    db.session.expire_all()
    assert db.session.get(Document, old.id).status == "Replaced"
    assert [d.original_filename for d in db.session.get(Application, draft_id).current_documents] == ["new.pdf"]


def test_upload_blocked_while_under_review(app, cust_client, submitted_id):
    a = db.session.get(Application, submitted_id)
    a.status = "Under Review"
    db.session.commit()
    before = Document.query.count()
    upload(cust_client, submitted_id, "Other")
    assert Document.query.count() == before


def test_staff_review_documents(app, cust_client, staff_client, staff_user, admin_user, submitted_id):
    assign(submitted_id, staff_user, admin_user)
    d = Document.query.first()
    r = staff_client.post(f"/documents/{d.id}/review", data={"decision": "Rejected", "comment": ""})
    assert db.session.get(Document, d.id).status == "Pending"
    staff_client.post(f"/documents/{d.id}/review", data={"decision": "Rejected", "comment": "Blurry scan"})
    assert db.session.get(Document, d.id).status == "Rejected"
    assert d.reviews[0].comment == "Blurry scan"
    staff_client.post(f"/documents/{d.id}/review", data={"decision": "Approved"})
    assert db.session.get(Document, d.id).status == "Approved"
    assert cust_client.post(f"/documents/{d.id}/review", data={"decision": "Approved"}).status_code == 403


def test_missing_document_notification(app, staff_client, staff_user, admin_user, customer, cust_client):
    app_id = build_application(cust_client)
    upload(cust_client, app_id, "Director NIC/Passport")
    a = db.session.get(Application, app_id)
    a.status = "Under Review"
    db.session.commit()
    assign(app_id, staff_user, admin_user)
    staff_client.post(f"/staff/applications/{app_id}/request-documents")
    db.session.expire_all()
    assert db.session.get(Application, app_id).status == "Documents Pending"
    from app.models import Notification
    assert any("Proof of Registered Office" in (n.message or "") for n in Notification.query.filter_by(user_id=customer.id))
