from flask import Blueprint, current_app, flash, redirect, render_template, url_for
from flask_wtf import FlaskForm
from wtforms import StringField, TextAreaField
from wtforms.validators import DataRequired, Length, Regexp

from ..extensions import db, limiter
from ..utils.audit import log_action

bp = Blueprint("main", __name__)

FAQS = [
    ("Is Company Registration Portal a government service?", "No. Company Registration Portal is a private service provider that prepares and submits company registration applications on your behalf. Approval is decided only by the relevant government authority."),
    ("Do I receive a certificate from Company Registration Portal?", "No. Official certificates are issued only by the relevant authority. Company Registration Portal never issues or imitates government certificates."),
    ("How do I check my application?", "After you submit, you are taken to a status page for your application that shows its current stage and history."),
    ("Which documents are needed?", "Typically identity documents for directors, stakeholders and the secretary, proof of the registered office, and signed consent forms. See the Resources page for the full checklist."),
    ("Can I save my application and finish later?", "Yes. The registration wizard saves your progress as a draft, and opening New Registration again on the same device takes you back to your draft."),
    ("Are my documents safe?", "Documents are stored in a private location, are never served as public files, and can only be opened from your own application."),
]


class ContactForm(FlaskForm):
    name = StringField("Your name", validators=[DataRequired(), Length(2, 120)])
    email = StringField("Email", validators=[DataRequired(), Length(max=190), Regexp(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", message="Enter a valid email address.")])
    subject = StringField("Subject", validators=[DataRequired(), Length(3, 120)])
    message = TextAreaField("Message", validators=[DataRequired(), Length(10, 1000)])


@bp.route("/")
def index():
    """No home page: go straight into New Registration."""
    return redirect(url_for("registration.start"))


@bp.route("/about")
def about():
    return render_template("public/about.html")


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
        current_app.logger.info("CONTACT MESSAGE | %s <%s> | %s | %s", form.name.data, form.email.data,
                                form.subject.data, form.message.data)
        log_action("contact.message", details=f"from {form.email.data[:80]}")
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
