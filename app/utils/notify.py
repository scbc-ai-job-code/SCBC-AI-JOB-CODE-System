from ..extensions import db
from ..models import Notification, Role, User


def notify(user_id, title, message=None, link=None):
    db.session.add(Notification(user_id=user_id, title=title[:150],
                                message=(message or "")[:500], link=link))


def notify_role(role_name, title, message=None, link=None):
    users = User.query.join(Role).filter(Role.name == role_name, User.is_enabled.is_(True)).all()
    for u in users:
        notify(u.id, title, message, link)
