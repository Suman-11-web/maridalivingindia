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
ALLOWED_DOCUMENT_EXTENSIONS = {".pdf"}


def get_private_storage() -> FileSystemStorage:
    return FileSystemStorage(location=str(settings.PRIVATE_MEDIA_ROOT))


from django.utils.deconstruct import deconstructible


@deconstructible
class RandomizedUploadPath:
    def __init__(self, prefix: str):
        self.prefix = prefix

    def __call__(self, instance, filename):
        ext = os.path.splitext(filename)[1].lower()
        if ext in ALLOWED_DOCUMENT_EXTENSIONS:
            return f"{self.prefix}/{uuid.uuid4().hex}{ext}"
        if ext not in ALLOWED_IMAGE_EXTENSIONS:
            ext = ".webp"
        return f"{self.prefix}/{uuid.uuid4().hex}{ext}"


def randomized_upload_path(prefix: str):
    return RandomizedUploadPath(prefix)


def validate_uploaded_pdf(uploaded_file):
    """Strictly validate uploaded catalogue PDFs: size, .pdf extension, and %PDF- magic header."""
    if not uploaded_file:
        return
    max_bytes = getattr(settings, "MAX_UPLOAD_PDF_BYTES", 20 * 1024 * 1024)
    if uploaded_file.size > max_bytes:
        raise ValidationError(f"PDF exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.")

    ext = os.path.splitext(uploaded_file.name or "")[1].lower()
    if ext != ".pdf":
        raise ValidationError("Only PDF (.pdf) files are permitted for catalogues.")

    try:
        pos = uploaded_file.tell()
    except Exception:
        pos = None

    try:
        header = uploaded_file.read(5)
        if header != b"%PDF-":
            raise ValidationError("Uploaded file is not a valid PDF document.")
    finally:
        if pos is not None:
            uploaded_file.seek(pos)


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


from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image, ImageOps, UnidentifiedImageError


def optimize_and_strip_image(uploaded_file, max_edge: int = 2000):
    """
    Validate an uploaded image (size, extension, Pillow verify, format, dimensions),
    strip all EXIF/ICC/GPS metadata by re-encoding clean pixel data, cap oversized
    dimensions without noticeable quality loss, and return an optimized WebP file
    with a safe randomized filename.
    """
    validate_uploaded_image(uploaded_file)
    try:
        pos = uploaded_file.tell()
    except Exception:
        pos = None
    data = uploaded_file.read()
    if pos is not None:
        uploaded_file.seek(pos)

    with Image.open(BytesIO(data)) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGBA" if "A" in img.getbands() else "RGB")
        if max(img.width, img.height) > max_edge:
            img.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
        out = BytesIO()
        # Re-saving without passing exif= strips all camera/GPS metadata cleanly
        img.save(out, format="WEBP", quality=86, method=4)
        out.seek(0)
        safe_name = f"{uuid.uuid4().hex}.webp"
        return SimpleUploadedFile(safe_name, out.read(), content_type="image/webp")


def sanitize_csv_cell(value) -> str:
    """Neutralize spreadsheet formula injection (CSV/Excel DDE attacks)."""
    text = "" if value is None else str(value)
    stripped = text.lstrip()
    if stripped and stripped[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + text
    return text


def generate_secure_token(length: int = 32) -> str:
    return secrets.token_urlsafe(length)
