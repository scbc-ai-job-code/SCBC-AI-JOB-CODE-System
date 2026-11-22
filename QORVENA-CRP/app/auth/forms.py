from flask_wtf import FlaskForm
from wtforms import BooleanField, PasswordField, StringField
from wtforms.validators import DataRequired, EqualTo, Length, Optional, Regexp, ValidationError

EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
PHONE_PATTERN = r"^\+?[0-9 ()-]{7,20}$"


def strong_password(form, field):
    pw = field.data or ""
    if len(pw) < 10 or not any(c.isalpha() for c in pw) or not any(c.isdigit() for c in pw):
        raise ValidationError("Password must be at least 10 characters and include letters and numbers.")


class RegisterForm(FlaskForm):
    full_name = StringField("Full name", validators=[DataRequired(), Length(2, 120)])
    email = StringField("Email", validators=[DataRequired(), Length(max=190), Regexp(EMAIL_PATTERN, message="Enter a valid email address.")])
    phone = StringField("Phone", validators=[Optional(), Regexp(PHONE_PATTERN, message="Enter a valid phone number.")])
    password = PasswordField("Password", validators=[DataRequired(), strong_password])
    confirm = PasswordField("Confirm password", validators=[DataRequired(), EqualTo("password", message="Passwords do not match.")])


class LoginForm(FlaskForm):
    email = StringField("Email", validators=[DataRequired(), Length(max=190)])
    password = PasswordField("Password", validators=[DataRequired()])
    remember = BooleanField("Keep me signed in")


class ForgotForm(FlaskForm):
    email = StringField("Email", validators=[DataRequired(), Length(max=190)])


class ResetForm(FlaskForm):
    password = PasswordField("New password", validators=[DataRequired(), strong_password])
    confirm = PasswordField("Confirm new password", validators=[DataRequired(), EqualTo("password", message="Passwords do not match.")])


class ProfileForm(FlaskForm):
    full_name = StringField("Full name", validators=[DataRequired(), Length(2, 120)])
    phone = StringField("Phone", validators=[Optional(), Regexp(PHONE_PATTERN, message="Enter a valid phone number.")])
    nic_passport = StringField("NIC / Passport no.", validators=[Optional(), Length(max=30)])
    address = StringField("Address", validators=[Optional(), Length(max=255)])
    city = StringField("City", validators=[Optional(), Length(max=80)])


class ChangePasswordForm(FlaskForm):
    current_password = PasswordField("Current password", validators=[DataRequired()])
    new_password = PasswordField("New password", validators=[DataRequired(), strong_password])
    confirm = PasswordField("Confirm new password", validators=[DataRequired(), EqualTo("new_password", message="Passwords do not match.")])
