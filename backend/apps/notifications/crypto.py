"""
Authenticated encryption utilities for SMTP App Passwords stored at rest.

- Reads the encryption key from the dedicated `EMAIL_CREDENTIALS_ENCRYPTION_KEY`
  environment variable (separate from the database and from DJANGO_SECRET_KEY).
- Uses `cryptography.fernet.Fernet` (AES-128-CBC + HMAC-SHA256) whenever
  `cryptography` is installed (recommended in production via requirements.txt).
- Falls back to a pure-stdlib Encrypt-then-MAC authenticated cipher
  (independent HKDF-SHA256 encryption & MAC keys, 128-bit CSPRNG nonce,
  SHA-256 CTR keystream, constant-time HMAC-SHA256 tag verification) if
  `cryptography` is unavailable in an offline local environment.
- Never logs or returns plaintext secrets or raw key material.
"""
import base64
import hashlib
import hmac
import os
import secrets
from django.conf import settings

try:
    from cryptography.fernet import Fernet, InvalidToken as FernetInvalidToken

    HAS_CRYPTOGRAPHY = True
except ImportError:  # pragma: no cover - exercised when cryptography is absent
    Fernet = None
    FernetInvalidToken = Exception
    HAS_CRYPTOGRAPHY = False

FERNET_PREFIX = "enc:fernet:v1:"
ETM_PREFIX = "enc:etm:v1:"


class CredentialEncryptionError(Exception):
    """Raised when credentials cannot be encrypted or decrypted safely."""


def is_encryption_key_explicitly_configured() -> bool:
    raw = (os.environ.get("EMAIL_CREDENTIALS_ENCRYPTION_KEY") or "").strip()
    return len(raw) >= 32


def _get_master_key_bytes() -> bytes:
    """
    Returns 32-byte master key derived from EMAIL_CREDENTIALS_ENCRYPTION_KEY.
    In production (DEBUG=False), EMAIL_CREDENTIALS_ENCRYPTION_KEY is strictly
    required unless running under Django's test runner.
    """
    raw = (os.environ.get("EMAIL_CREDENTIALS_ENCRYPTION_KEY") or "").strip()
    if raw:
        if len(raw) < 32:
            raise CredentialEncryptionError(
                "EMAIL_CREDENTIALS_ENCRYPTION_KEY must be at least 32 characters long."
            )
        return hashlib.sha256(raw.encode("utf-8")).digest()

    # Allow dev/test fallback ONLY when DEBUG=True or running under test runner
    is_testing = bool(getattr(settings, "TESTING", False)) or (
        getattr(settings, "EMAIL_BACKEND", "").endswith(("locmem.EmailBackend", "dummy.EmailBackend"))
    )
    if getattr(settings, "DEBUG", False) or is_testing:
        seed = f"mrida-dev-email-key-v1:{settings.SECRET_KEY}".encode("utf-8")
        return hashlib.sha256(seed).digest()

    raise CredentialEncryptionError(
        "EMAIL_CREDENTIALS_ENCRYPTION_KEY environment variable is not configured on the server."
    )


def _derive_fernet_key(master: bytes) -> bytes:
    subkey = hmac.new(master, b"mrida-fernet-key-v1", hashlib.sha256).digest()
    return base64.urlsafe_b64encode(subkey)


def _etm_keystream(enc_key: bytes, nonce: bytes, length: int) -> bytes:
    out = bytearray()
    counter = 0
    while len(out) < length:
        block = hashlib.sha256(enc_key + nonce + counter.to_bytes(4, "big")).digest()
        out.extend(block)
        counter += 1
    return bytes(out[:length])


def _encrypt_etm(plaintext_bytes: bytes, master: bytes) -> str:
    enc_key = hmac.new(master, b"mrida-etm-enc-v1", hashlib.sha256).digest()
    mac_key = hmac.new(master, b"mrida-etm-mac-v1", hashlib.sha256).digest()
    nonce = secrets.token_bytes(16)
    stream = _etm_keystream(enc_key, nonce, len(plaintext_bytes))
    ciphertext = bytes(a ^ b for a, b in zip(plaintext_bytes, stream))
    mac_input = b"v1|" + nonce + ciphertext
    tag = hmac.new(mac_key, mac_input, hashlib.sha256).digest()
    payload = base64.urlsafe_b64encode(nonce + tag + ciphertext).decode("ascii")
    return f"{ETM_PREFIX}{payload}"


def _decrypt_etm(token_body: str, master: bytes) -> bytes:
    try:
        raw = base64.urlsafe_b64decode(token_body.encode("ascii"))
    except Exception as exc:
        raise CredentialEncryptionError("Stored credential token is malformed.") from exc
    if len(raw) < 48:
        raise CredentialEncryptionError("Stored credential token is truncated.")
    nonce = raw[:16]
    tag = raw[16:48]
    ciphertext = raw[48:]
    enc_key = hmac.new(master, b"mrida-etm-enc-v1", hashlib.sha256).digest()
    mac_key = hmac.new(master, b"mrida-etm-mac-v1", hashlib.sha256).digest()
    expected_tag = hmac.new(mac_key, b"v1|" + nonce + ciphertext, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected_tag):
        raise CredentialEncryptionError("Stored credential failed integrity verification.")
    stream = _etm_keystream(enc_key, nonce, len(ciphertext))
    return bytes(a ^ b for a, b in zip(ciphertext, stream))


def encrypt_secret(plaintext: str) -> str:
    """Encrypts a secret string using authenticated encryption."""
    if not plaintext:
        return ""
    master = _get_master_key_bytes()
    data = plaintext.encode("utf-8")
    if HAS_CRYPTOGRAPHY and Fernet is not None:
        f = Fernet(_derive_fernet_key(master))
        token = f.encrypt(data).decode("ascii")
        return f"{FERNET_PREFIX}{token}"
    return _encrypt_etm(data, master)


def decrypt_secret(stored_token: str) -> str:
    """Decrypts an authenticated credential token back to plaintext."""
    if not stored_token:
        return ""
    master = _get_master_key_bytes()
    if stored_token.startswith(FERNET_PREFIX):
        if not HAS_CRYPTOGRAPHY or Fernet is None:
            raise CredentialEncryptionError(
                "Stored credential requires the cryptography package to decrypt."
            )
        token_body = stored_token[len(FERNET_PREFIX):]
        try:
            f = Fernet(_derive_fernet_key(master))
            return f.decrypt(token_body.encode("ascii")).decode("utf-8")
        except FernetInvalidToken as exc:
            raise CredentialEncryptionError("Stored credential could not be decrypted.") from exc
    if stored_token.startswith(ETM_PREFIX):
        token_body = stored_token[len(ETM_PREFIX):]
        return _decrypt_etm(token_body, master).decode("utf-8")
    raise CredentialEncryptionError("Unsupported credential encryption format.")
