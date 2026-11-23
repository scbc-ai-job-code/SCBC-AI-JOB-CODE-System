"""QORVENA CRP database models (SQLAlchemy ORM)."""
import re
from datetime import datetime, timezone

from flask_login import UserMixin
from sqlalchemy.orm import validates
from werkzeug.security import check_password_hash, generate_password_hash

from ..extensions import db, login_manager

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class TimestampMixin:
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)


# ---------------------------------------------------------------- constants
STATUSES = [
    "Draft", "Submitted", "Under Review", "Action Required", "Documents Pending",
    "Submitted to DRC / e-ROC", "Resubmission Required", "Officially Approved",
    "Completed", "Rejected",
]
PAYABLE_STATUSES = {"Submitted to DRC / e-ROC", "Officially Approved", "Completed"}  # payment opens after officer approval
CUSTOMER_EDITABLE = {"Draft", "Action Required", "Documents Pending", "Resubmission Required"}
DOCUMENT_TYPES = [
    "Director NIC/Passport", "Shareholder NIC/Passport", "Secretary NIC/Passport",
    "Proof of Registered Office", "Signed Consent / Declaration", "Other",
]
REQUIRED_DOCUMENT_TYPES = [
    "Director NIC/Passport", "Proof of Registered Office", "Signed Consent / Declaration",
]
PAYMENT_METHODS = ["Bank Transfer", "Card (sandbox only)", "Cash at Office"]


# -------------------------------------------------------------------- users
class Role(db.Model):
    __tablename__ = "roles"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(30), unique=True, nullable=False)
    description = db.Column(db.String(200))


class User(UserMixin, TimestampMixin, db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(190), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    full_name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(30))
    role_id = db.Column(db.Integer, db.ForeignKey("roles.id"), nullable=False, index=True)
    is_enabled = db.Column(db.Boolean, default=True, nullable=False)
    last_login_at = db.Column(db.DateTime)

    role = db.relationship("Role")
    customer_profile = db.relationship("CustomerProfile", uselist=False, back_populates="user",
                                       cascade="all, delete-orphan")
    staff_profile = db.relationship("StaffProfile", uselist=False, back_populates="user",
                                    cascade="all, delete-orphan")

    @validates("email")
    def _validate_email(self, key, value):
        value = (value or "").strip().lower()
        if not EMAIL_RE.match(value):
            raise ValueError("Invalid email address")
        return value

    @property
    def is_active(self):  # Flask-Login hook
        return bool(self.is_enabled)

    @property
    def role_name(self):
        return self.role.name if self.role else None

    @property
    def is_admin(self):
        return self.role_name == "admin"

    @property
    def is_staff_member(self):
        return self.role_name == "staff"

    @property
    def is_customer(self):
        return self.role_name == "customer"

    def set_password(self, password):
        self.password_hash = generate_password_hash(password, method="pbkdf2:sha256:600000")

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)


@login_manager.user_loader
def load_user(user_id):
    try:
        user = db.session.get(User, int(user_id))
    except (TypeError, ValueError):
        return None
    return user if user and user.is_enabled else None


class CustomerProfile(TimestampMixin, db.Model):
    __tablename__ = "customer_profiles"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False)
    nic_passport = db.Column(db.String(30))
    address = db.Column(db.String(255))
    city = db.Column(db.String(80))
    country = db.Column(db.String(80), default="Sri Lanka")
    user = db.relationship("User", back_populates="customer_profile")


class StaffProfile(TimestampMixin, db.Model):
    __tablename__ = "staff_profiles"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False)
    employee_code = db.Column(db.String(30), unique=True)
    department = db.Column(db.String(80))
    user = db.relationship("User", back_populates="staff_profile")


class PasswordResetToken(db.Model):
    __tablename__ = "password_reset_tokens"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    token_hash = db.Column(db.String(64), unique=True, nullable=False)
    expires_at = db.Column(db.DateTime, nullable=False)
    used = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    user = db.relationship("User")


# ----------------------------------------------------------------- services
class Service(TimestampMixin, db.Model):
    __tablename__ = "services"
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(40), unique=True, nullable=False)
    name = db.Column(db.String(150), nullable=False)
    description = db.Column(db.String(500))
    price = db.Column(db.Numeric(12, 2), nullable=False)
    currency = db.Column(db.String(3), default="LKR", nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    __table_args__ = (db.CheckConstraint("price >= 0", name="ck_service_price"),)


# ------------------------------------------------------ company + application
class Company(TimestampMixin, db.Model):
    __tablename__ = "companies"
    id = db.Column(db.Integer, primary_key=True)
    owner_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    company_type = db.Column(db.String(60))
    applicant_name = db.Column(db.String(150))
    name_sinhala = db.Column(db.String(255))
    name_tamil = db.Column(db.String(255))
    abbreviation_expansion = db.Column(db.Text)
    province = db.Column(db.String(60))
    ds_office = db.Column(db.String(100))
    mail_address = db.Column(db.String(255))
    share_investment = db.Column(db.Numeric(16, 2))
    proposed_name_1 = db.Column(db.String(150), index=True)
    proposed_name_2 = db.Column(db.String(150))
    proposed_name_3 = db.Column(db.String(150))
    business_activity = db.Column(db.String(255))
    description = db.Column(db.Text)
    authorized_capital = db.Column(db.Numeric(16, 2))
    contact_email = db.Column(db.String(190))
    contact_phone = db.Column(db.String(30))
    address_line1 = db.Column(db.String(255))
    address_line2 = db.Column(db.String(255))
    city = db.Column(db.String(80))
    district = db.Column(db.String(60))
    postal_code = db.Column(db.String(12))

    owner = db.relationship("User")
    application = db.relationship("Application", uselist=False, back_populates="company")
    directors = db.relationship("Director", back_populates="company", cascade="all, delete-orphan")
    shareholders = db.relationship("Shareholder", back_populates="company", cascade="all, delete-orphan")
    secretaries = db.relationship("Secretary", back_populates="company", cascade="all, delete-orphan")
    beneficial_owners = db.relationship("BeneficialOwner", back_populates="company",
                                        cascade="all, delete-orphan")


class Application(TimestampMixin, db.Model):
    __tablename__ = "applications"
    id = db.Column(db.Integer, primary_key=True)
    reference_no = db.Column(db.String(30), unique=True, nullable=False, index=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    company_id = db.Column(db.Integer, db.ForeignKey("companies.id"), unique=True, nullable=False)
    service_id = db.Column(db.Integer, db.ForeignKey("services.id"), nullable=False)
    status = db.Column(db.String(40), default="Draft", nullable=False, index=True)
    current_step = db.Column(db.Integer, default=1, nullable=False)
    submitted_at = db.Column(db.DateTime)

    customer = db.relationship("User", foreign_keys=[customer_id])
    company = db.relationship("Company", back_populates="application")
    service = db.relationship("Service")
    documents = db.relationship("Document", back_populates="application", cascade="all, delete-orphan",
                                order_by="Document.created_at.desc()")
    history = db.relationship("ApplicationStatusHistory", back_populates="application",
                              cascade="all, delete-orphan",
                              order_by="ApplicationStatusHistory.created_at.desc()")
    payments = db.relationship("Payment", back_populates="application", cascade="all, delete-orphan")
    invoices = db.relationship("Invoice", back_populates="application", cascade="all, delete-orphan")
    assignments = db.relationship("StaffAssignment", back_populates="application",
                                  cascade="all, delete-orphan")
    comments = db.relationship("ApplicationComment", back_populates="application",
                               cascade="all, delete-orphan", order_by="ApplicationComment.created_at")

    @property
    def is_editable(self):
        return self.status in CUSTOMER_EDITABLE

    @property
    def is_payable(self):
        return self.status in PAYABLE_STATUSES

    @property
    def payment_state(self):
        """none | paid | rejected | pending | locked | due"""
        if self.status == "Draft":
            return "none"
        if any(i.status == "Paid" for i in self.invoices):
            return "paid"
        if self.status == "Rejected":
            return "rejected"
        if any(p.status == "Pending" for p in self.payments):
            return "pending"
        return "due" if self.is_payable else "locked"

    @property
    def next_step(self):
        s, ps = self.status, self.payment_state
        if s == "Draft":
            return "Finish all steps and submit your application."
        if s in ("Action Required", "Documents Pending", "Resubmission Required"):
            return "Update your application as requested, then resubmit."
        if s == "Rejected":
            return "This application was rejected. See the messages for the reason."
        if s == "Completed":
            return "All done. Your application is completed."
        if ps == "due":
            return "Approved by an officer. Pay now to continue."
        if ps == "pending":
            return "Your payment is awaiting verification by our team."
        if ps == "locked":
            return "An officer is reviewing your application. Payment opens after approval."
        return "Payment received. Our team is processing your application."

    @property
    def display_name(self):
        return (self.company.proposed_name_1 if self.company else None) or "Unnamed company"

    @property
    def current_documents(self):
        return [d for d in self.documents if d.is_current]

    @property
    def assigned_staff(self):
        return [a.staff for a in self.assignments if a.is_active]


class _Person:
    full_name = db.Column(db.String(150), nullable=False)
    nic_passport = db.Column(db.String(30), nullable=False)
    address = db.Column(db.String(255))


class Director(_Person, TimestampMixin, db.Model):
    __tablename__ = "directors"

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(
        db.Integer,
        db.ForeignKey("companies.id"),
        nullable=False,
        index=True
    )

    nationality = db.Column(db.String(60))
    date_of_birth = db.Column(db.Date)

    # Director residential address details
    city = db.Column(db.String(80))
    province = db.Column(db.String(60))
    district = db.Column(db.String(60))
    ds_office = db.Column(db.String(100))

    email = db.Column(db.String(190))
    phone = db.Column(db.String(30))

    company = db.relationship("Company", back_populates="directors")


class Shareholder(_Person, TimestampMixin, db.Model):
    __tablename__ = "shareholders"
    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey("companies.id"), nullable=False, index=True)
    nationality = db.Column(db.String(60))
    shares_count = db.Column(db.Integer, nullable=False)
    share_type = db.Column(db.String(30), default="Ordinary")

    # Shareholder address details
    city = db.Column(db.String(80))
    province = db.Column(db.String(60))
    district = db.Column(db.String(60))
    ds_office = db.Column(db.String(100))

    company = db.relationship("Company", back_populates="shareholders")
    __table_args__ = (db.CheckConstraint("shares_count > 0", name="ck_shares_positive"),)


class Secretary(_Person, TimestampMixin, db.Model):
    __tablename__ = "secretaries"
    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey("companies.id"), nullable=False, index=True)
    email = db.Column(db.String(190))
    phone = db.Column(db.String(30))
    registration_no = db.Column(db.String(40))

    # Secretary address details
    city = db.Column(db.String(80))
    province = db.Column(db.String(60))
    district = db.Column(db.String(60))
    ds_office = db.Column(db.String(100))

    company = db.relationship("Company", back_populates="secretaries")


class BeneficialOwner(_Person, TimestampMixin, db.Model):
    __tablename__ = "beneficial_owners"
    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey("companies.id"), nullable=False, index=True)
    nationality = db.Column(db.String(60))
    ownership_percent = db.Column(db.Numeric(5, 2), nullable=False)
    control_type = db.Column(db.String(60))
    company = db.relationship("Company", back_populates="beneficial_owners")
    __table_args__ = (db.CheckConstraint("ownership_percent > 0 AND ownership_percent <= 100",
                                         name="ck_ownership_pct"),)


# ---------------------------------------------------------------- documents
class Document(TimestampMixin, db.Model):
    __tablename__ = "documents"
    id = db.Column(db.Integer, primary_key=True)
    application_id = db.Column(db.Integer, db.ForeignKey("applications.id"), nullable=False, index=True)
    uploaded_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    doc_type = db.Column(db.String(60), nullable=False, index=True)
    original_filename = db.Column(db.String(255), nullable=False)
    stored_filename = db.Column(db.String(80), unique=True, nullable=False)
    mime_type = db.Column(db.String(60), nullable=False)
    size_bytes = db.Column(db.Integer, nullable=False)
    sha256 = db.Column(db.String(64), nullable=False)
    status = db.Column(db.String(20), default="Pending", nullable=False, index=True)
    is_current = db.Column(db.Boolean, default=True, nullable=False)

    application = db.relationship("Application", back_populates="documents")
    uploaded_by = db.relationship("User")
    reviews = db.relationship("DocumentReview", back_populates="document", cascade="all, delete-orphan",
                              order_by="DocumentReview.created_at.desc()")


class DocumentReview(db.Model):
    __tablename__ = "document_reviews"
    id = db.Column(db.Integer, primary_key=True)
    document_id = db.Column(db.Integer, db.ForeignKey("documents.id"), nullable=False, index=True)
    reviewer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    decision = db.Column(db.String(20), nullable=False)
    comment = db.Column(db.String(500))
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    document = db.relationship("Document", back_populates="reviews")
    reviewer = db.relationship("User")


# ------------------------------------------------- tracking, staff, comments
class ApplicationStatusHistory(db.Model):
    __tablename__ = "application_status_history"
    id = db.Column(db.Integer, primary_key=True)
    application_id = db.Column(db.Integer, db.ForeignKey("applications.id"), nullable=False, index=True)
    from_status = db.Column(db.String(40))
    to_status = db.Column(db.String(40), nullable=False)
    changed_by_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    comment = db.Column(db.String(500))
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    application = db.relationship("Application", back_populates="history")
    changed_by = db.relationship("User")


class StaffAssignment(db.Model):
    __tablename__ = "staff_assignments"
    id = db.Column(db.Integer, primary_key=True)
    application_id = db.Column(db.Integer, db.ForeignKey("applications.id"), nullable=False, index=True)
    staff_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    assigned_by_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    application = db.relationship("Application", back_populates="assignments")
    staff = db.relationship("User", foreign_keys=[staff_id])
    assigned_by = db.relationship("User", foreign_keys=[assigned_by_id])
    __table_args__ = (db.UniqueConstraint("application_id", "staff_id", name="uq_assignment"),)


class ApplicationComment(db.Model):
    __tablename__ = "application_comments"
    id = db.Column(db.Integer, primary_key=True)
    application_id = db.Column(db.Integer, db.ForeignKey("applications.id"), nullable=False, index=True)
    author_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    body = db.Column(db.String(1000), nullable=False)
    visible_to_customer = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    application = db.relationship("Application", back_populates="comments")
    author = db.relationship("User")


# ----------------------------------------------------------------- payments
class Invoice(TimestampMixin, db.Model):
    __tablename__ = "invoices"
    id = db.Column(db.Integer, primary_key=True)
    invoice_no = db.Column(db.String(30), unique=True, nullable=False)
    application_id = db.Column(db.Integer, db.ForeignKey("applications.id"), nullable=False, index=True)
    amount = db.Column(db.Numeric(12, 2), nullable=False)
    currency = db.Column(db.String(3), default="LKR", nullable=False)
    status = db.Column(db.String(20), default="Unpaid", nullable=False)
    paid_at = db.Column(db.DateTime)
    application = db.relationship("Application", back_populates="invoices")
    payments = db.relationship("Payment", back_populates="invoice")


class Payment(TimestampMixin, db.Model):
    __tablename__ = "payments"
    id = db.Column(db.Integer, primary_key=True)
    application_id = db.Column(db.Integer, db.ForeignKey("applications.id"), nullable=False, index=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    invoice_id = db.Column(db.Integer, db.ForeignKey("invoices.id"), index=True)
    amount = db.Column(db.Numeric(12, 2), nullable=False)
    currency = db.Column(db.String(3), default="LKR", nullable=False)
    method = db.Column(db.String(30), nullable=False)
    reference = db.Column(db.String(60))
    status = db.Column(db.String(20), default="Pending", nullable=False, index=True)
    verified_by_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    verified_at = db.Column(db.DateTime)
    note = db.Column(db.String(300))
    application = db.relationship("Application", back_populates="payments")
    customer = db.relationship("User", foreign_keys=[customer_id])
    verified_by = db.relationship("User", foreign_keys=[verified_by_id])
    invoice = db.relationship("Invoice", back_populates="payments")


# ------------------------------------------------- notifications and audit
class Notification(db.Model):
    __tablename__ = "notifications"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    title = db.Column(db.String(150), nullable=False)
    message = db.Column(db.String(500))
    link = db.Column(db.String(255))
    is_read = db.Column(db.Boolean, default=False, nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    user = db.relationship("User")


class AuditLog(db.Model):
    __tablename__ = "audit_logs"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), index=True)
    action = db.Column(db.String(60), nullable=False, index=True)
    entity_type = db.Column(db.String(40))
    entity_id = db.Column(db.Integer)
    details = db.Column(db.String(500))
    ip_address = db.Column(db.String(45))
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False, index=True)
    user = db.relationship("User")