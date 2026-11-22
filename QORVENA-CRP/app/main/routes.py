from flask import Blueprint, current_app, flash, redirect, render_template, url_for
from flask_login import current_user
from flask_wtf import FlaskForm
from wtforms import StringField, TextAreaField
from wtforms.validators import DataRequired, Length, Regexp

from ..extensions import db, limiter
from ..models import Service
from ..utils.audit import log_action
from ..utils.notify import notify_role

bp = Blueprint("main", __name__)

FAQS = [
    ("Is Company Registration Portal a government service?", "No. Company Registration Portal is a private service provider that prepares and submits company registration applications on your behalf. Approval is decided only by the relevant government authority."),
    ("Do I receive a certificate from Company Registration Portal?", "No. Official certificates are issued only by the relevant authority. Company Registration Portal never issues or imitates government certificates."),
    ("How do I track my application?", "Sign in and open My Applications. Every status change is recorded with a date and comment."),
    ("Which documents are needed?", "Typically identity documents for directors, shareholders and the secretary, proof of the registered office, and signed consent forms. Staff confirm the exact list for your case."),
    ("Can I save my application and finish later?", "Yes. The registration wizard saves your progress as a draft."),
    ("How do I pay?", "Payment opens after an officer approves your application. You can then choose Card, Bank Transfer or Cash at Office. Staff verify the payment before your invoice is marked paid. Online card processing is not connected yet in this version."),
    ("Are my documents safe?", "Documents are stored in a private location, are never served as public files, and can only be opened by you and the staff assigned to your application."),
]


class ContactForm(FlaskForm):
    name = StringField("Your name", validators=[DataRequired(), Length(2, 120)])
    email = StringField("Email", validators=[DataRequired(), Length(max=190), Regexp(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", message="Enter a valid email address.")])
    subject = StringField("Subject", validators=[DataRequired(), Length(3, 120)])
    message = TextAreaField("Message", validators=[DataRequired(), Length(10, 1000)])


@bp.route("/")
def index():
    return render_template("public/index.html")


@bp.route("/about")
def about():
    return render_template("public/about.html")


@bp.route("/services")
def services():
    return render_template("public/services.html", services=Service.query.filter_by(is_active=True).order_by(Service.price).all())


def _active_services():
    try:
        return Service.query.filter_by(is_active=True).order_by(Service.price).all()
    except Exception:  # keep the page usable, but never hide the problem
        db.session.rollback()
        current_app.logger.exception("Could not load services")
        return []


@bp.route("/payment")
def payment():
    return render_template("public/payment.html", services=_active_services())


@bp.route("/resources")
def resources():
    return render_template("public/resources.html")


@bp.route("/faq")
def faq():
    return render_template("public/faq.html", faqs=FAQS)


@bp.route("/contact", methods=["GET", "POST"])
@limiter.limit("5 per hour", methods=["POST"])
def contact():
    form = ContactForm()
    if form.validate_on_submit():
        notify_role("admin", f"Contact: {form.subject.data}",
                    f"{form.name.data} <{form.email.data}>: {form.message.data}"[:500])
        log_action("contact.message", details=f"from {form.email.data[:80]}", user_id=current_user.id if current_user.is_authenticated else None)
        db.session.commit()
        flash("Thank you. Your message has been sent to our team.", "success")
        return redirect(url_for("main.contact"))
    return render_template("public/contact.html", form=form)


@bp.route("/privacy")
def privacy():
    return render_template("public/privacy.html")


@bp.route("/terms")
def terms():
    return render_template("public/terms.html")
