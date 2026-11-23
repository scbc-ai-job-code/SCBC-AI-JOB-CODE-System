from datetime import date

from flask import Blueprint, abort, flash, redirect, render_template, request, url_for
from flask_login import current_user

from ..extensions import db
from ..models import (
    CUSTOMER_EDITABLE,
    DOCUMENT_TYPES,
    REQUIRED_DOCUMENT_TYPES,
    Application,
    ApplicationStatusHistory,
    Company,
    Service,
    utcnow
)
from ..utils.audit import log_action
from ..utils.notify import notify_role
from ..utils.permissions import get_accessible_application, role_required
from ..utils.refs import ensure_invoice, generate_reference
from ..utils.status import CUSTOMER_RESUBMIT_FROM, change_status

from .steps import (
    PERSON_STEPS,
    STEP_FIELDS,
    STEP_TITLES,
    DS_OFFICES,
    DISTRICT_PROVINCE,
    Field,
    age_on,
    parse_fields,
    validate_application
)

bp = Blueprint("registration", __name__, url_prefix="/registration")

ADDRESS_PERSON_STEPS = (4, 5, 6)  # Director, Shareholder, Secretary


def _attach_ds_choices(fields, district):
    ds_choices = (
        DS_OFFICES.get(district or "", "").split(",")
        if district else []
    )
    return [
        Field(
            f.name,
            f.label,
            f.kind,
            f.required,
            ds_choices if f.name == "ds_office" else f.choices
        )
        for f in fields
    ]


def _validate_address_fields(values, errors):
    district = values.get("district")
    if not district:
        return

    expected = DISTRICT_PROVINCE.get(district)
    if expected and values.get("province") != expected:
        errors["province"] = f"{district} belongs to {expected} Province."

    allowed_offices = [
        o for o in DS_OFFICES.get(district, "").split(",") if o
    ]
    if values.get("ds_office") not in allowed_offices:
        errors["ds_office"] = "Choose a DS Office belonging to the selected district."


@bp.route("/start", methods=["GET", "POST"])
@role_required("customer")
def start():
    """Create a draft and open the registration form directly."""

    services = Service.query.filter_by(
        is_active=True
    ).order_by(Service.price).all()

    if request.method == "POST" and request.form.get("service_id"):
        service = db.session.get(
            Service,
            request.form.get("service_id", type=int) or 0
        )

        if not service or not service.is_active:
            flash("Please choose a valid service.", "error")
            return redirect(url_for("registration.start"))

    else:
        service = next(
            (s for s in services if s.code == "PVT-LTD"),
            services[0] if services else None
        )

    if not service:
        flash(
            "No registration services are available. Please contact the administrator.",
            "error"
        )
        return redirect(url_for("customer.dashboard"))

    company = Company(owner_id=current_user.id)

    application = Application(
        reference_no=generate_reference(),
        customer_id=current_user.id,
        company=company,
        service=service
    )

    db.session.add(application)
    db.session.flush()

    db.session.add(
        ApplicationStatusHistory(
            application_id=application.id,
            from_status=None,
            to_status="Draft",
            changed_by_id=current_user.id,
            comment="Draft created"
        )
    )

    log_action(
        "application.create",
        "application",
        application.id,
        application.reference_no
    )

    db.session.commit()

    flash(
        "Draft created. Your progress is saved automatically when you save a step.",
        "success"
    )

    return redirect(
        url_for("registration.step", app_id=application.id, n=1)
    )


def _own_application(app_id):
    application = get_accessible_application(app_id)

    if application.customer_id != current_user.id:
        abort(404)

    return application


@bp.route("/<int:app_id>/step/<int:n>", methods=["GET", "POST"])
@role_required("customer")
def step(app_id, n):

    application = _own_application(app_id)

    if n not in STEP_TITLES:
        abort(404)

    if not application.is_editable:
        flash(
            "This application can no longer be edited while it is being processed.",
            "info"
        )
        return redirect(url_for("tracking.view", app_id=app_id))

    company = application.company

    ctx = dict(
        application=application,
        n=n,
        titles=STEP_TITLES,
        errors={},
        data={}
    )

    # -------------------------------------------------
    # COMPANY REGISTRATION
    # -------------------------------------------------

    if n in STEP_FIELDS:

        fields = list(STEP_FIELDS[n])

        if n == 1:
            district = (
                request.form.get("district")
                if request.method == "POST"
                else company.district
            )
            fields = _attach_ds_choices(fields, district)

        ctx["fields"] = fields

        if request.method == "POST":

            values, errors = parse_fields(fields, request.form)

            if errors:
                ctx.update(errors=errors, data=request.form)
                return render_template(
                    "registration/step.html",
                    **ctx
                ), 400

            # Validate company district, province and DS Office
            if n == 1 and values.get("district"):
                addr_errors = {}
                _validate_address_fields(values, addr_errors)
                if addr_errors:
                    ctx.update(errors=addr_errors, data=request.form)
                    return render_template(
                        "registration/step.html",
                        **ctx
                    ), 400

            for k, v in values.items():
                setattr(company, k, v)

            if n == 1 and values.get("company_type"):

                service_codes = {
                    "Private": "PVT-LTD",
                    "Private Limited": "PVT-LTD",
                    "Private Limited Company": "PVT-LTD",
                    "Public": "PUBLIC-LTD",
                    "Public Limited": "PUBLIC-LTD",
                    "Public Limited Company": "PUBLIC-LTD",
                    "Company Limited by Guarantee": "GUARANTEE",
                    "Overseas Company": "OVERSEAS"
                }

                matching_service = Service.query.filter_by(
                    code=service_codes.get(values["company_type"]),
                    is_active=True
                ).first()

                if matching_service:
                    application.service = matching_service

            application.current_step = max(
                application.current_step,
                min((4 if n == 1 else n + 1), 10)
            )

            log_action(
                "application.step_save",
                "application",
                application.id,
                f"step {n}"
            )

            db.session.commit()

            if request.form.get("nav") == "next":
                return redirect(
                    url_for(
                        "registration.step",
                        app_id=app_id,
                        n=(4 if n == 1 else n + 1)
                    )
                )

            flash("Draft saved.", "success")

            return redirect(
                url_for("registration.step", app_id=app_id, n=n)
            )

        ctx["data"] = {
            f.name: getattr(company, f.name)
            for f in fields
        }

        if n == 1 and not ctx["data"].get("applicant_name"):
            ctx["data"]["applicant_name"] = current_user.full_name

    # -------------------------------------------------
    # DIRECTORS, SHAREHOLDERS, SECRETARIES, OWNERS
    # -------------------------------------------------

    elif n in PERSON_STEPS:

        attr, model, label, fields = PERSON_STEPS[n]

        fields = list(fields)

        # DS Office dropdown choices for Director, Shareholder, and Secretary
        if n in ADDRESS_PERSON_STEPS:
            district = (
                request.form.get("district")
                if request.method == "POST"
                else ""
            )
            fields = _attach_ds_choices(fields, district)

        ctx.update(
            fields=fields,
            label=label,
            items=getattr(company, attr)
        )

        if request.method == "POST":

            action = request.form.get("action")

            # Delete person
            if action == "delete":

                item = next(
                    (
                        i for i in getattr(company, attr)
                        if i.id == request.form.get("item_id", type=int)
                    ),
                    None
                )

                if item:

                    db.session.delete(item)

                    log_action(
                        "application.person_remove",
                        "application",
                        application.id,
                        f"{label} #{item.id}"
                    )

                    db.session.commit()

                    flash(f"{label} removed.", "success")

                return redirect(
                    url_for("registration.step", app_id=app_id, n=n)
                )

            # Add person
            if action == "add":

                values, errors = parse_fields(
                    fields,
                    request.form
                )

                # Director age validation
                if (
                    n == 4
                    and "date_of_birth" not in errors
                    and values.get("date_of_birth")
                ):

                    if (
                        values["date_of_birth"] > date.today()
                        or age_on(values["date_of_birth"]) < 18
                    ):

                        errors["date_of_birth"] = (
                            "A director must be at least 18 years old."
                        )

                # Province and DS Office validation for Director, Shareholder, and Secretary
                if n in ADDRESS_PERSON_STEPS and values.get("district"):
                    _validate_address_fields(values, errors)

                if errors:

                    ctx.update(
                        errors=errors,
                        data=request.form
                    )

                    return render_template(
                        "registration/step.html",
                        **ctx
                    ), 400

                # Save person details into database
                db.session.add(
                    model(
                        company_id=company.id,
                        **values
                    )
                )

                application.current_step = max(
                    application.current_step,
                    min(n + 1, 10)
                )

                log_action(
                    "application.person_add",
                    "application",
                    application.id,
                    label
                )

                db.session.commit()

                flash(f"{label} added.", "success")

                return redirect(
                    url_for("registration.step", app_id=app_id, n=n)
                )

            abort(400)

    # -------------------------------------------------
    # DOCUMENT UPLOAD
    # -------------------------------------------------

    elif n == 9:

        ctx.update(
            doc_types=DOCUMENT_TYPES,
            required=REQUIRED_DOCUMENT_TYPES,
            docs=application.current_documents
        )

    # -------------------------------------------------
    # REVIEW AND SUBMIT
    # -------------------------------------------------

    elif n == 10:

        ctx["problems"] = validate_application(application)

        ctx["is_resubmission"] = (
            application.status in CUSTOMER_RESUBMIT_FROM
        )

    return render_template(
        "registration/step.html",
        **ctx
    )


# -------------------------------------------------
# SUBMIT APPLICATION
# -------------------------------------------------

@bp.route("/<int:app_id>/submit", methods=["POST"])
@role_required("customer")
def submit(app_id):

    application = _own_application(app_id)

    if not application.is_editable:

        flash(
            "This application has already been submitted.",
            "info"
        )

        return redirect(
            url_for("tracking.view", app_id=app_id)
        )

    problems = validate_application(application)

    if problems:

        flash(
            "Please fix the items listed below before submitting.",
            "error"
        )

        return redirect(
            url_for("registration.step", app_id=app_id, n=10)
        )

    if application.status == "Draft":

        application.submitted_at = utcnow()

        change_status(
            application,
            "Submitted",
            current_user,
            "Application submitted by customer"
        )

        ensure_invoice(application)

        notify_role(
            "admin",
            f"New application {application.reference_no}",
            f"{application.display_name} submitted.",
            f"/staff/applications/{application.id}"
        )

        log_action(
            "application.submit",
            "application",
            application.id
        )

        db.session.commit()

        flash(
            "Application submitted. An officer will review it. Payment opens after approval and we will notify you.",
            "success"
        )

        return redirect(
            url_for("payments.pay", app_id=app_id)
        )

    else:

        change_status(
            application,
            "Under Review",
            current_user,
            "Customer resubmitted updated information"
        )

        for s in application.assigned_staff:

            from ..utils.notify import notify

            notify(
                s.id,
                f"Resubmission on {application.reference_no}",
                None,
                f"/staff/applications/{application.id}"
            )

        db.session.commit()

        flash(
            "Updated application resubmitted for review.",
            "success"
        )

    return redirect(
        url_for("tracking.view", app_id=app_id)
    )