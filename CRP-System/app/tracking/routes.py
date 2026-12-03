from flask import Blueprint, render_template

from ..models import REQUIRED_DOCUMENT_TYPES
from ..utils.permissions import get_accessible_application, role_required

bp = Blueprint("tracking", __name__, url_prefix="/tracking")

STAGES = ["Draft", "Submitted", "Under Review", "Submitted to DRC / e-ROC", "Officially Approved", "Completed"]


@bp.route("/<int:app_id>")
@role_required("customer")
def view(app_id):
    application = get_accessible_application(app_id)
    have = {d.doc_type for d in application.current_documents if d.status != "Rejected"}
    missing = [t for t in REQUIRED_DOCUMENT_TYPES if t not in have]
    stage_index = STAGES.index(application.status) if application.status in STAGES else None
    return render_template("tracking/view.html", application=application, missing=missing,
                           stages=STAGES, stage_index=stage_index)
