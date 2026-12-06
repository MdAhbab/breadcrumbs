"""
Enterprise security primitives: off-chain field envelope encryption,
RFC-6238 TOTP verification, and HTTP security header policy.

Off-chain confidentiality is enforced with authenticated symmetric encryption
(Fernet: AES-128-CBC + HMAC-SHA256) over JSON payloads held in the Factory
Private Vault. When `BREADCRUMBS_FIELD_ENCRYPTION_KEY` is unset, helpers act as
a transparent passthrough so local development and existing demo tests work
without extra setup. When configured, rows and per-row salts are stored only as
authenticated ciphertext envelopes, enabling crypto-shredding erasure by key
rotation or deletion without touching the append-only ledger.

TOTP implements RFC-6238 / RFC-4226 HMAC-SHA1 6-digit codes with constant-time
comparison and a configurable ±1 30-second clock-skew window.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import struct
import time
from typing import Any
from urllib.parse import quote

from cryptography.fernet import Fernet, InvalidToken

from .config import settings

ENVELOPE_MARKER = "__enc__"
ENVELOPE_SCHEME = "fernet-v1"
SHREDDED_MARKER = "__shredded__"

TOTP_DIGITS = 6
TOTP_PERIOD = 30

# Enterprise HTTP security headers applied to every API response.
SECURITY_HEADERS: dict[str, str] = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
}


class EncryptionError(ValueError):
    """Raised when an encrypted off-chain envelope cannot be decrypted."""


# --------------------------------------------------------------------------
# Symmetric authenticated field envelope encryption (Fernet)
# --------------------------------------------------------------------------
def generate_encryption_key() -> str:
    """Mint a fresh URL-safe base64 32-byte Fernet key."""
    return Fernet.generate_key().decode("ascii")


def derive_fernet_key(raw_key: str) -> bytes:
    """
    Normalise an environment-supplied secret into a valid 32-byte Fernet key.

    Accepts either an already-formatted Fernet key (from `Fernet.generate_key()`)
    or an arbitrary passphrase, which is stretched deterministically with SHA-256
    so operators cannot misconfigure key length silently.
    """
    cleaned = raw_key.strip()
    if not cleaned:
        raise EncryptionError("field encryption key is empty")
    raw_bytes = cleaned.encode("utf-8")
    try:
        Fernet(raw_bytes)
        return raw_bytes
    except (ValueError, TypeError):
        digest = hashlib.sha256(raw_bytes).digest()
        return base64.urlsafe_b64encode(digest)


def encryption_enabled(key: str | None = None) -> bool:
    """Whether off-chain field envelope encryption is currently active."""
    effective = settings.field_encryption_key if key is None else key
    return bool(effective and effective.strip())


def is_encrypted_envelope(value: Any) -> bool:
    """Return True if `value` is a Breadcrumbs Fernet ciphertext envelope."""
    return (
        isinstance(value, dict)
        and value.get(ENVELOPE_MARKER) == ENVELOPE_SCHEME
        and isinstance(value.get("ct"), str)
    )


def encrypt_json_field(value: Any, *, key: str | None = None) -> Any:
    """
    Encrypt a JSON-serialisable Python value into a Fernet envelope when active.

    If encryption is disabled (`field_encryption_key` empty) or `value` is None
    or already encrypted, returns `value` unchanged so demo mode stays seamless.
    """
    if value is None or is_encrypted_envelope(value):
        return value
    effective = settings.field_encryption_key if key is None else key
    if not effective or not effective.strip():
        return value

    fernet = Fernet(derive_fernet_key(effective))
    plaintext = json.dumps(value, sort_keys=True, separators=(",", ":")).encode("utf-8")
    token = fernet.encrypt(plaintext).decode("ascii")
    return {ENVELOPE_MARKER: ENVELOPE_SCHEME, "ct": token}


def decrypt_json_field(value: Any, *, key: str | None = None) -> Any:
    """
    Decrypt a Fernet envelope back to its original JSON structure.

    Plaintext JSON values (such as documents written before encryption was
    enabled) pass through transparently. Encrypted envelopes require the
    matching key; missing or mismatched keys raise `EncryptionError`, which is
    also the cryptographic mechanism behind crypto-shredding erasure.
    """
    if value is None:
        return None
    if isinstance(value, dict) and value.get(SHREDDED_MARKER):
        raise EncryptionError("off-chain field payload has been crypto-shredded")
    if not is_encrypted_envelope(value):
        return value

    effective = settings.field_encryption_key if key is None else key
    if not effective or not effective.strip():
        raise EncryptionError(
            "encrypted off-chain payload cannot be decrypted: "
            "BREADCRUMBS_FIELD_ENCRYPTION_KEY is unset or shredded"
        )

    fernet = Fernet(derive_fernet_key(effective))
    try:
        plaintext = fernet.decrypt(value["ct"].encode("ascii"))
    except (InvalidToken, ValueError, TypeError) as exc:
        raise EncryptionError(
            "encrypted off-chain payload failed authentication "
            "(wrong key, tampered ciphertext, or crypto-shredded)"
        ) from exc
    return json.loads(plaintext.decode("utf-8"))


def crypto_shred_marker(reason: str = "erased under privacy request") -> dict[str, Any]:
    """Produce a non-recoverable tombstone replacing shredded off-chain bytes."""
    return {SHREDDED_MARKER: True, "reason": reason}


# --------------------------------------------------------------------------
# RFC-6238 / RFC-4226 HMAC-SHA1 TOTP verification
# --------------------------------------------------------------------------
def generate_totp_secret(num_bytes: int = 20) -> str:
    """Generate a random RFC-3548 base32 secret suitable for authenticator apps."""
    return base64.b32encode(secrets.token_bytes(num_bytes)).decode("ascii").rstrip("=")


def _decode_base32_secret(secret: str) -> bytes:
    cleaned = "".join(secret.strip().replace("-", "").split()).upper()
    if not cleaned:
        raise ValueError("TOTP secret is empty")
    padding = (-len(cleaned)) % 8
    return base64.b32decode(cleaned + ("=" * padding), casefold=True)


def totp_code(
    secret: str,
    *,
    for_time: float | None = None,
    period: int = TOTP_PERIOD,
    digits: int = TOTP_DIGITS,
) -> str:
    """Compute an RFC-6238 HMAC-SHA1 TOTP code for `for_time` (defaults to now)."""
    key = _decode_base32_secret(secret)
    timestamp = time.time() if for_time is None else float(for_time)
    counter = int(timestamp // period)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return f"{code_int % (10**digits):0{digits}d}"


def verify_totp(
    code: str,
    secret: str,
    *,
    for_time: float | None = None,
    window: int = 1,
    period: int = TOTP_PERIOD,
    digits: int = TOTP_DIGITS,
) -> bool:
    """
    Verify a 6-digit RFC-6238 TOTP code in constant time across ±`window` steps.
    """
    candidate = code.strip()
    if len(candidate) != digits or not candidate.isdigit():
        return False
    base_time = time.time() if for_time is None else float(for_time)
    try:
        for step in range(-window, window + 1):
            expected = totp_code(
                secret,
                for_time=base_time + (step * period),
                period=period,
                digits=digits,
            )
            if hmac.compare_digest(candidate, expected):
                return True
    except ValueError:
        return False
    return False


def totp_enforced() -> bool:
    """Whether real RFC-6238 TOTP verification is currently enforced on sign-in."""
    return bool(settings.enforce_totp and settings.totp_secret.strip())


def mfa_mode() -> str:
    """Machine-readable MFA posture exposed by auth and architecture endpoints."""
    return "totp_enforced" if totp_enforced() else "totp_or_pilot_6digit"


def totp_provisioning_uri(account: str, secret: str, issuer: str = "Breadcrumbs") -> str:
    """Standard otpauth:// URI for enrolling authenticator apps."""
    label = quote(f"{issuer}:{account}")
    clean_secret = "".join(secret.strip().replace("-", "").split()).upper()
    return (
        f"otpauth://totp/{label}?secret={clean_secret}"
        f"&issuer={quote(issuer)}&algorithm=SHA1&digits={TOTP_DIGITS}&period={TOTP_PERIOD}"
    )
