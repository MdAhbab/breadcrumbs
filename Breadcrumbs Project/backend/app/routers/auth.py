"""Sign-in: role picker, then RFC-6238 TOTP or pilot 6-digit verification."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import audit, security
from ..auth import CurrentUser, issue_token
from ..config import ROLES, settings
from ..db import get_session

router = APIRouter(prefix="/auth", tags=["auth"])


class RoleOption(BaseModel):
    role: str
    label: str
    org: str
    person: str
    summary: str
    landing: str
    mfa_mode: str = "totp_or_pilot_6digit"
    quick_login_enabled: bool = True


class QuickLoginRequest(BaseModel):
    role: str


class VerifyRequest(BaseModel):
    role: str
    # Deliberately unconstrained here so that *every* bad code gets the same
    # helpful sentence from the handler below. A Pydantic length rule would
    # return a generic 422 for an empty field and the handler's 400 for a
    # five-digit one, which is two different experiences for one mistake.
    code: str = Field(default="", max_length=32)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    org: str
    person: str
    landing: str
    mfa_mode: str = "totp_or_pilot_6digit"


@router.get("/roles", response_model=list[RoleOption])
def roles() -> list[RoleOption]:
    mode = security.mfa_mode()
    quick = not security.totp_enforced()
    return [
        RoleOption(
            role=key, label=v["label"], org=v["org"], person=v["person"],
            summary=v["summary"], landing=v["landing"],
            mfa_mode=mode, quick_login_enabled=quick,
        )
        for key, v in ROLES.items()
    ]


@router.post("/quick-login", response_model=TokenResponse)
def quick_login(
    body: QuickLoginRequest,
    db: Session = Depends(get_session),
) -> TokenResponse:
    """
    Frictionless 1-click role sign-in for pilot and executive evaluation.

    Automatically disabled (HTTP 403) when production RFC-6238 TOTP enforcement
    (`BREADCRUMBS_ENFORCE_TOTP=true` + `BREADCRUMBS_TOTP_SECRET`) is active.
    """
    if body.role not in ROLES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"unknown role {body.role}")
    profile = ROLES[body.role]
    if security.totp_enforced():
        audit.record_event(
            db,
            actor_role=body.role,
            actor_msp=profile["msp_id"],
            action="auth.quick_login",
            resource_kind="auth",
            resource_id=f"role:{body.role}",
            outcome="denied",
            detail="quick login disabled while TOTP MFA is enforced",
        )
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "TOTP MFA is enforced on this deployment. Sign in via /api/auth/verify with your authenticator code.",
        )

    mode = security.mfa_mode()
    audit.record_event(
        db,
        actor_role=body.role,
        actor_msp=profile["msp_id"],
        action="auth.quick_login",
        resource_kind="auth",
        resource_id=f"role:{body.role}",
        outcome="allowed",
        detail=f"passwordless evaluation sign-in ({mode})",
    )
    return TokenResponse(
        access_token=issue_token(body.role), role=body.role,
        org=profile["org"], person=profile["person"], landing=profile["landing"],
        mfa_mode=mode,
    )


@router.post("/verify", response_model=TokenResponse)
def verify(
    body: VerifyRequest,
    db: Session = Depends(get_session),
) -> TokenResponse:
    """
    Verify MFA code and issue a scoped role JWT.

    When `BREADCRUMBS_ENFORCE_TOTP=true` and `BREADCRUMBS_TOTP_SECRET` are set,
    validates a real RFC-6238 HMAC-SHA1 6-digit TOTP code (±1 30s step).
    Otherwise preserves the 6-digit pilot verification flow for local demos.
    """
    if body.role not in ROLES:
        audit.record_event(
            db,
            actor_role="anonymous",
            actor_msp="unknown",
            action="auth.verify",
            resource_kind="auth",
            resource_id=f"role:{body.role}",
            outcome="denied",
            detail="unrecognised role requested",
        )
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"unknown role {body.role}")

    profile = ROLES[body.role]
    digits = body.code.strip()
    if not (len(digits) == 6 and digits.isdigit()):
        audit.record_event(
            db,
            actor_role=body.role,
            actor_msp=profile["msp_id"],
            action="auth.verify",
            resource_kind="auth",
            resource_id=f"role:{body.role}",
            outcome="denied",
            detail="malformed verification code (expected 6 digits)",
        )
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Invalid code. Enter a 6-digit verification code.",
        )

    mode = security.mfa_mode()
    if security.totp_enforced():
        if not security.verify_totp(digits, settings.totp_secret):
            audit.record_event(
                db,
                actor_role=body.role,
                actor_msp=profile["msp_id"],
                action="auth.verify",
                resource_kind="auth",
                resource_id=f"role:{body.role}",
                outcome="denied",
                detail="RFC-6238 TOTP verification failed",
            )
            raise HTTPException(
                status.HTTP_401_UNAUTHORIZED,
                "Invalid authenticator code. Check your TOTP app and try again.",
            )

    audit.record_event(
        db,
        actor_role=body.role,
        actor_msp=profile["msp_id"],
        action="auth.verify",
        resource_kind="auth",
        resource_id=f"role:{body.role}",
        outcome="allowed",
        detail=f"sign-in verified ({mode})",
    )
    return TokenResponse(
        access_token=issue_token(body.role), role=body.role,
        org=profile["org"], person=profile["person"], landing=profile["landing"],
        mfa_mode=mode,
    )


@router.get("/me")
def me(user: CurrentUser) -> dict:
    return user.model_dump()
