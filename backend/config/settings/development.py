import os
from .base import *  # noqa: F401, F403

DEBUG = os.environ.get("DJANGO_DEBUG", "1").lower() in ("true", "1", "yes")
ALLOWED_HOSTS = ["localhost", "testserver"]
CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:4173",
]
CSRF_TRUSTED_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:4173",
]
