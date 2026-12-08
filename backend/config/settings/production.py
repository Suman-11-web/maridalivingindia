import os
from .base import *  # noqa: F401, F403

DEBUG = False

_env_secret = (os.environ.get("DJANGO_SECRET_KEY") or "").strip()
if not _env_secret or len(_env_secret) < 32 or _env_secret.startswith("django-insecure-"):
    raise RuntimeError("DJANGO_SECRET_KEY must be explicitly configured (32+ chars) in production.")
SECRET_KEY = _env_secret

SECURE_SSL_REDIRECT = os.environ.get("SECURE_SSL_REDIRECT", "True").lower() == "true"
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"

# Required for cross-site Vercel -> PythonAnywhere HTTPS session cookies
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SESSION_COOKIE_SAMESITE = os.environ.get("SESSION_COOKIE_SAMESITE", "None")
CSRF_COOKIE_SAMESITE = os.environ.get("CSRF_COOKIE_SAMESITE", "None")
