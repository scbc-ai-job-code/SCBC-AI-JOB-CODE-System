from ..extensions import db
from ..models import PAYABLE_STATUSES, STATUSES, ApplicationStatusHistory
from .audit import log_action
from .notify import notify

TRANSITIONS = {
    "Draft": ["Submitted"],
    "Submitted": ["Under Review", "Rejected"],
    "Under Review": ["Action Required", "Documents Pending", "Submitted to DRC / e-ROC", "Rejected"],
    "Action Required": ["Under Review"],
    "Documents Pending": ["Under Review"],
    "Submitted to DRC / e-ROC": ["Resubmission Required", "Officially Approved", "Rejected"],
    "Resubmission Required": ["Under Review", "Submitted to DRC / e-ROC"],
    "Officially Approved": ["Completed"],
    "Completed": [],
    "Rejected": [],
}
CUSTOMER_RESUBMIT_FROM = {"Action Required", "Documents Pending", "Resubmission Required"}


def allowed_next(status):
    return TRANSITIONS.get(status, [])


def change_status(application, new_status, user, comment=None):
    """Validate + persist a status change, write history, audit and notify the customer."""
    if new_status not in STATUSES:
        raise ValueError("Unknown status.")
    old = application.status
    if new_status not in allowed_next(old):
        raise ValueError(f"Cannot move an application from '{old}' to '{new_status}'.")
    application.status = new_status
    db.session.add(ApplicationStatusHistory(application_id=application.id, from_status=old,
                                            to_status=new_status, changed_by_id=user.id,
                                            comment=(comment or "")[:500] or None))
    log_action("application.status_change", "application", application.id, f"{old} -> {new_status}",
               user_id=user.id)
    if application.customer_id != user.id:
        notify(application.customer_id, f"Application {application.reference_no}: {new_status}",
               comment, f"/tracking/{application.id}")
    if new_status in PAYABLE_STATUSES and old not in PAYABLE_STATUSES:
        notify(application.customer_id, f"Payment is now open: {application.reference_no}",
               "An officer approved your application. Choose Card, Bank Transfer or Cash at Office.",
               f"/payments/pay/{application.id}")
    db.session.commit()
