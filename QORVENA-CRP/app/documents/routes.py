from flask import Blueprint, abort, flash, redirect, render_template, request, send_file, url_for
from flask_login import current_user

from ..auth.routes import _is_safe_next
from ..extensions import db
from ..models import DOCUMENT_TYPES, Document, DocumentReview
from ..utils.audit import log_action
from ..utils.notify import notify
from ..utils.permissions import get_accessible_application, get_accessible_document, role_required
from ..utils.uploads import MIME, document_path, store_file, validate_and_read

bp = Blueprint("documents", __name__, url_prefix="/documents")


def _back(default_endpoint="customer.documents", **kw):
    nxt = request.form.get("next")
    return redirect(nxt if _is_safe_next(nxt) else url_for(default_endpoint, **kw))


def _save_document(application, doc_type, file_storage, replaces=None):
    ext, original, data, error = validate_and_read(file_storage)
    if error:
        return None, error
    stored, digest = store_file(application.id, ext, data)
    doc = Document(application_id=application.id, uploaded_by_id=current_user.id, doc_type=doc_type,
                   original_filename=original[:255], stored_filename=stored, mime_type=MIME[ext],
                   size_bytes=len(data), sha256=digest)
    if replaces is not None:
        replaces.is_current = False
        replaces.status = "Replaced"
    db.session.add(doc)
    db.session.flush()
    for staff in application.assigned_staff:
        notify(staff.id, f"New document on {application.reference_no}", f"{doc_type}: {original[:80]}",
               f"/staff/applications/{application.id}")
    return doc, None


@bp.route("/upload", methods=["POST"])
@role_required("customer")
def upload():
    application = get_accessible_application(request.form.get("application_id", type=int) or 0)
    doc_type = request.form.get("doc_type")
    if not application.is_editable:
        flash("Documents cannot be changed while the application is being processed.", "error")
    elif doc_type not in DOCUMENT_TYPES:
        flash("Please select a valid document type.", "error")
    else:
        doc, error = _save_document(application, doc_type, request.files.get("file"))
        if error:
            flash(error, "error")
        else:
            log_action("document.upload", "document", doc.id, f"{doc_type} for {application.reference_no}")
            db.session.commit()
            flash("Document uploaded securely.", "success")
    return _back()


@bp.route("/<int:doc_id>/replace", methods=["POST"])
@role_required("customer")
def replace(doc_id):
    old = get_accessible_document(doc_id)
    if not old.application.is_editable or not old.is_current:
        flash("This document cannot be replaced now.", "error")
        return _back()
    doc, error = _save_document(old.application, old.doc_type, request.files.get("file"), replaces=old)
    if error:
        flash(error, "error")
    else:
        log_action("document.replace", "document", doc.id, f"replaces #{old.id}")
        db.session.commit()
        flash("Document replaced.", "success")
    return _back()


@bp.route("/<int:doc_id>/download")
@role_required("customer", "staff", "admin")
def download(doc_id):
    doc = get_accessible_document(doc_id)
    inline = request.args.get("inline") == "1"
    try:
        path = document_path(doc)
    except ValueError:
        abort(404)
    log_action("document.view" if inline else "document.download", "document", doc.id)
    db.session.commit()
    return send_file(path, mimetype=doc.mime_type, as_attachment=not inline, download_name=doc.original_filename)


@bp.route("/<int:doc_id>/preview")
@role_required("customer", "staff", "admin")
def preview(doc_id):
    return render_template("documents/preview.html", doc=get_accessible_document(doc_id))


@bp.route("/<int:doc_id>/review", methods=["POST"])
@role_required("staff", "admin")
def review(doc_id):
    doc = get_accessible_document(doc_id)
    decision = request.form.get("decision")
    comment = (request.form.get("comment") or "").strip()[:500]
    if decision not in ("Approved", "Rejected") or not doc.is_current:
        flash("Invalid review request.", "error")
    elif decision == "Rejected" and not comment:
        flash("Please add a comment explaining why the document was rejected.", "error")
    else:
        doc.status = decision
        db.session.add(DocumentReview(document_id=doc.id, reviewer_id=current_user.id, decision=decision,
                                      comment=comment or None))
        log_action("document.review", "document", doc.id, decision)
        notify(doc.application.customer_id, f"Document {decision.lower()}: {doc.doc_type}",
               comment or None, f"/tracking/{doc.application_id}")
        db.session.commit()
        flash(f"Document marked {decision.lower()}.", "success")
    return redirect(request.form.get("next") if _is_safe_next(request.form.get("next"))
                    else url_for("staff.review", app_id=doc.application_id))
