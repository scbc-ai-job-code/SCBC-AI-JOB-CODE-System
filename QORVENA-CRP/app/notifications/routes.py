from flask import Blueprint, abort, redirect, render_template, request, url_for
from flask_login import current_user, login_required

from ..auth.routes import _is_safe_next
from ..extensions import db
from ..models import Notification

bp = Blueprint("notifications", __name__, url_prefix="/notifications")


@bp.route("/")
@login_required
def list():
    page = request.args.get("page", 1, type=int)
    pager = (Notification.query.filter_by(user_id=current_user.id)
             .order_by(Notification.created_at.desc()).paginate(page=page, per_page=20, error_out=False))
    return render_template("notifications/list.html", pager=pager)


@bp.route("/<int:note_id>/read", methods=["POST"])
@login_required
def read(note_id):
    note = db.session.get(Notification, note_id)
    if note is None or note.user_id != current_user.id:
        abort(404)
    note.is_read = True
    db.session.commit()
    return redirect(note.link if note.link and _is_safe_next(note.link) else url_for("notifications.list"))


@bp.route("/read-all", methods=["POST"])
@login_required
def read_all():
    Notification.query.filter_by(user_id=current_user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return redirect(url_for("notifications.list"))
