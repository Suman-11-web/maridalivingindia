import os
import secrets
import uuid
from io import BytesIO
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.storage import FileSystemStorage
from PIL import Image, UnidentifiedImageError

ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def get_private_storage() -> FileSystemStorage:
    return FileSystemStorage(location=str(settings.PRIVATE_MEDIA_ROOT))


from django.utils.deconstruct import deconstructible


@deconstructible
class RandomizedUploadPath:
    def __init__(self, prefix: str):
        self.prefix = prefix

    def __call__(self, instance, filename):
        ext = os.path.splitext(filename)[1].lower()
        if ext not in ALLOWED_IMAGE_EXTENSIONS:
            ext = ".webp"
        return f"{self.prefix}/{uuid.uuid4().hex}{ext}"


def randomized_upload_path(prefix: str):
    return RandomizedUploadPath(prefix)


def validate_uploaded_image(uploaded_file):
    """Strictly validate uploaded images: size, extension, Pillow decode, and dimensions."""
    if not uploaded_file:
        return
    max_bytes = getattr(settings, "MAX_UPLOAD_IMAGE_BYTES", 5 * 1024 * 1024)
    if uploaded_file.size > max_bytes:
        raise ValidationError(f"Image exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.")

    ext = os.path.splitext(uploaded_file.name)[1].lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError("Only JPEG, PNG, and WebP images are permitted.")

    try:
        pos = uploaded_file.tell()
    except Exception:
        pos = None

    try:
        data = uploaded_file.read()
        with Image.open(BytesIO(data)) as img:
            img.verify()
        with Image.open(BytesIO(data)) as img:
            if img.format not in ALLOWED_IMAGE_FORMATS:
                raise ValidationError("Unsupported or spoofed image file format.")
            max_dim = getattr(settings, "MAX_UPLOAD_IMAGE_DIMENSION", 4500)
            if img.width > max_dim or img.height > max_dim:
                raise ValidationError(f"Image dimensions must not exceed {max_dim}x{max_dim}px.")
    except ValidationError:
        raise
    except (UnidentifiedImageError, OSError, ValueError):
        raise ValidationError("Uploaded file is not a valid image.")
    finally:
        if pos is not None:
            uploaded_file.seek(pos)


def sanitize_csv_cell(value) -> str:
    """Neutralize spreadsheet formula injection (CSV/Excel DDE attacks)."""
    text = "" if value is None else str(value)
    stripped = text.lstrip()
    if stripped and stripped[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + text
    return text


def generate_secure_token(length: int = 32) -> str:
    return secrets.token_urlsafe(length)
