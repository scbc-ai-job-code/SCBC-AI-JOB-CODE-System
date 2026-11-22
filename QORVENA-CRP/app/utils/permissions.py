from functools import wraps

from flask import abort
from flask_login import current_user

from ..extensions import db, login_manager
from ..models import Application, Document, StaffAssignment


def role_required(*roles):
    def deco(f):
        @wraps(f)
        def wrapped(*args, **kwargs):
            if not current_user.is_authenticated:
                return login_manager.unauthorized()
            if current_user.role_name not in roles:
                abort(403)
            return f(*args, **kwargs)
        return wrapped
    return deco


def can_access_application(user, application):
    if not user.is_authenticated:
        return False
    if user.is_admin:
        return True
    if user.is_customer:
        return application.customer_id == user.id
    if user.is_staff_member:
        return StaffAssignment.query.filter_by(application_id=application.id, staff_id=user.id,
                                               is_active=True).first() is not None
    return False


def get_accessible_application(app_id):
    """Fetch an application the current user may see; otherwise 404 (hides existence)."""
    application = db.session.get(Application, app_id)
    if application is None or not can_access_application(current_user, application):
        abort(404)
    return application


def get_accessible_document(doc_id):
    document = db.session.get(Document, doc_id)
    if document is None or not can_access_application(current_user, document.application):
        abort(404)
    return document


def home_url_for(user):
    from flask import url_for
    return url_for({"admin": "admin.dashboard", "staff": "staff.dashboard"}.get(user.role_name, "customer.dashboard"))
