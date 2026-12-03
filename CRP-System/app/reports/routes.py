from flask import Blueprint, Response, abort

from ..extensions import db
from ..models import REQUIRED_DOCUMENT_TYPES
from ..utils.audit import log_action
from ..utils.permissions import get_accessible_application, role_required
from . import pdf

bp = Blueprint("reports", __name__, url_prefix="/reports")


def _pdf_response(data, filename):
    return Response(data, mimetype="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="{filename}"'})


@bp.route("/pdf/<kind>/<int:app_id>")
@role_required("customer")
def application_pdf(kind, app_id):
    application = get_accessible_application(app_id)
    builders = {
        "summary": lambda: pdf.application_summary_pdf(application),
        "checklist": lambda: pdf.checklist_pdf(application, REQUIRED_DOCUMENT_TYPES),
    }
    if kind not in builders:
        abort(404)
    log_action("pdf.generate", "application", app_id, kind)
    db.session.commit()
    return _pdf_response(builders[kind](), f"{kind}-{application.reference_no}.pdf")
