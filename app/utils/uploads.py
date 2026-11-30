import hashlib
import os
import uuid

from flask import current_app
from werkzeug.utils import secure_filename

MAGIC = {
    "pdf": (b"%PDF-",),
    "png": (b"\x89PNG\r\n\x1a\n",),
    "jpg": (b"\xff\xd8\xff",),
    "jpeg": (b"\xff\xd8\xff",),
}
MIME = {"pdf": "application/pdf", "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg"}


def validate_and_read(file_storage):
    """Return (ext, original_name, data, error). Checks extension, size and file signature."""
    if not file_storage or not file_storage.filename:
        return None, None, None, "Please choose a file to upload."
    original = secure_filename(file_storage.filename)
    ext = original.rsplit(".", 1)[-1].lower() if "." in original else ""
    if ext not in current_app.config["ALLOWED_EXTENSIONS"]:
        return None, None, None, "Only PDF, PNG and JPG files are allowed."
    data = file_storage.stream.read(current_app.config["MAX_CONTENT_LENGTH"] + 1)
    if not data:
        return None, None, None, "The file is empty."
    if len(data) > current_app.config["MAX_CONTENT_LENGTH"]:
        return None, None, None, f"File is larger than {current_app.config['MAX_UPLOAD_MB']} MB."
    if not any(data.startswith(sig) for sig in MAGIC[ext]):
        return None, None, None, "File content does not match its extension."
    return ext, original, data, None


def store_file(application_id, ext, data):
    """Write to the private upload folder (outside static/). Returns (stored_name, sha256)."""
    stored = f"{uuid.uuid4().hex}.{ext}"
    folder = os.path.join(current_app.config["UPLOAD_FOLDER"], str(application_id))
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, stored), "wb") as fh:
        fh.write(data)
    return stored, hashlib.sha256(data).hexdigest()


def document_path(document):
    base = os.path.realpath(current_app.config["UPLOAD_FOLDER"])
    path = os.path.realpath(os.path.join(base, str(document.application_id), document.stored_filename))
    if not path.startswith(base + os.sep):
        raise ValueError("Invalid path")
    return path
