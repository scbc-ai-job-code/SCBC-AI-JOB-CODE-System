from flask import has_request_context, request
from flask_login import current_user

from ..extensions import db
from ..models import AuditLog


def log_action(action, entity_type=None, entity_id=None, details=None, user_id=None):
    """Add an audit entry to the session (caller commits)."""
    if user_id is None and current_user and current_user.is_authenticated:
        user_id = current_user.id
    ip = request.remote_addr if has_request_context() else None
    db.session.add(AuditLog(user_id=user_id, action=action, entity_type=entity_type,
                            entity_id=entity_id, details=(details or "")[:500], ip_address=ip))
