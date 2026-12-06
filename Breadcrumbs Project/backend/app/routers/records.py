"""
Records, grants and verification — Plane A over HTTP.

The verification endpoint is the one that matters. It builds the Merkle proof
from the off-chain document, hands it to a verifier that recomputes the root
from the disclosure alone, and writes the receipt through chaincode — which
refuses if the grant does not cover the requested field. The scope check is the
contract's, not this file's.
"""

from __future__ import annotations

import datetime as dt
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from model.consortium import DOCUMENT_CHANNEL
from model.merkle import MerkleTree, verify_disclosure

from .. import ledger_service as ledger
from ..auth import CurrentUser, require_capability
from ..db import ReviewConfirmation, StoredDocument, get_session, notify

router = APIRouter(tags=["records"])


def now() -> str:
    """
    A real timestamp, in the format the chaincode compares against.

    Every write used to carry one hardcoded constant, so an entire demo's
    records shared a single commit time and the grant-expiry comparison was
    meaningless. The value still arrives at the contract as an argument — the
    contract itself must never read a clock, or two endorsers would disagree.
    """
    return dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


class CommitRequest(BaseModel):
    record_id: str
    record_type: str
    period: str
    site: str = "Gazipur"
    schema_version: str = "v2.1.0"
    rows: list[dict[str, Any]] = Field(min_length=1)
    attestations: list[dict[str, Any]] | None = None


class GrantRequest(BaseModel):
    record_id: str
    requester_msp: str
    purpose_code: str
    field_name: str
    expires_at: str
    # Optional, and minted below when it is absent. Making the caller invent a
    # unique identifier for a ledger key is a footgun: the contract refuses a
    # duplicate, correctly, and the user sees a collision they had no way to
    # anticipate.
    grant_id: str | None = None


class NewReview(BaseModel):
    """One reviewer's confirmation that one document was reviewed."""

    outcome: str = "accepted"
    # Checked in the handler rather than here. A `min_length` refusal arrives as
    # a pydantic 422 the interface cannot say anything useful about, and the
    # rule this wants is "say something", which is a count of words and not of
    # characters — "it is good" is a finding, and twelve characters of anything
    # is not.
    statement: str = Field(min_length=1)


class VerifyRequest(BaseModel):
    grant_id: str
    record_id: str
    row_index: int = Field(ge=0)
    field_name: str
    receipt_id: str


def _fail(exc: ledger.LedgerError) -> HTTPException:
    code = (
        status.HTTP_403_FORBIDDEN
        if "does not own" in exc.message or "grant covers" in exc.message
        else status.HTTP_400_BAD_REQUEST
    )
    return HTTPException(code, {"message": exc.message, "code": exc.code})


@router.get("/records")
def list_records(user: CurrentUser) -> list[dict]:
    """
    Records this caller is entitled to see. `scoping.py` holds the rule and the
    reasoning; this endpoint no longer keeps a second copy of either.
    """
    require_capability(user, "read_records")
    from ..scoping import scoped_records

    # The rule used to be written out here as well as in `scoping.py`, which is
    # exactly how the two drifted apart before: `/records` and `/records/{id}`
    # answered different questions about who may see what.
    return scoped_records(user)


@router.get("/records/{record_id}")
def get_record(record_id: str, user: CurrentUser, db: Session = Depends(get_session)) -> dict:
    """
    One record, if this caller is entitled to it.

    Scoped through `scoped_records` rather than by fetching the record and
    hoping, because this endpoint was the one hole in an otherwise complete
    rule. `/api/records` filters the listing, `/screen` refuses a document you
    may not read, `/witness-requirement` and `/verify` both 404 and each has a
    test named after the rule — and this one served any record on the channel to
    any signed-in buyer that knew an identifier. The record page is exactly
    where someone would try a URL by hand.

    A record outside scope is a 404, not a 403, and that is the same choice the
    sibling endpoints make: "you may not see this record" and "there is no such
    record" have to be indistinguishable, or the refusal itself confirms the
    document exists.
    """
    require_capability(user, "read_records")
    from ..scoping import scoped_records

    record = next(
        (r for r in scoped_records(user) if r["record_id"] == record_id), None
    )
    if record is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"no record {record_id}")

    stored = db.get(StoredDocument, record_id)
    receipts = ledger.query(
        DOCUMENT_CHANNEL, "doccustody", "list_receipts",
        {"record_id": record_id}, user.role,
    )
    return {
        "record": record,
        "receipts": receipts,
        # Deliberately not the rows. The API never serves a document body; the
        # only way data leaves is one row at a time, through a proof.
        "rows_held_off_chain": len(stored.rows) if stored else 0,
    }


@router.get("/record-fields")
def record_fields(user: CurrentUser, db: Session = Depends(get_session)) -> dict:
    """
    What can be asked for, by kind of record.

    The request form used to be a free-text box captioned "e.g. net_pay_bdt",
    which put the burden of knowing the corpus's column names on the one person
    in the story who has never seen the file. A buyer who guessed "net_pay" got
    a grant against a field that does not exist, and found out at proof time.

    The list is read off the documents this node actually holds, so it cannot
    drift from them, and each column arrives with a readable label. Columns that
    identify a person are returned and marked rather than hidden: a buyer should
    be able to see that asking for a worker's name is a thing the system will
    not do, which is more informative than the option quietly not being there.
    """
    require_capability(user, "read_records")
    from ..redaction import classify, columns_of, label_for
    from .enterprise import TEMPLATES_BY_TYPE

    by_type: dict[str, dict[str, dict]] = {}
    for record_type, template in TEMPLATES_BY_TYPE.items():
        fields = by_type.setdefault(record_type, {})
        for col in template.get("columns", []):
            name = col["name"]
            kind = classify(name)
            fields[name] = {
                "name": name,
                "label": label_for(name),
                "kind": kind,
                "requestable": kind != "identity",
            }
    for doc in db.query(StoredDocument).all():
        fields = by_type.setdefault(doc.record_type, {})
        for name in columns_of(doc.rows):
            if name not in fields:
                kind = classify(name)
                fields[name] = {
                    "name": name,
                    "label": label_for(name),
                    "kind": kind,
                    "requestable": kind != "identity",
                }
    return {
        record_type: sorted(fields.values(), key=lambda f: (not f["requestable"], f["label"]))
        for record_type, fields in sorted(by_type.items())
    }


@router.get("/records/{record_id}/preview")
def preview_record(
    record_id: str,
    user: CurrentUser,
    limit: int = 8,
    db: Session = Depends(get_session),
) -> dict:
    """
    A redacted look at the document body.

    The record page could say a payroll register had 48 rows and could not say
    what a row was, so the promise it was making — you are seeing one figure and
    not the other 47 — was one the reader had to take on trust. This shows the
    boundary instead of describing it.

    The scope check is `scoped_records`, the same one `/records/{id}` uses, so a
    record you may not open is a 404 here too and the refusal does not confirm
    the document exists. Within that, `redact` decides column by column, and a
    withheld cell is dropped from the response rather than hidden by the client.

    Nothing here is a disclosure: a value read off this preview carries no proof
    and no receipt, and the ledger has not attested to it. Proving a figure
    still means `/verify`, which is the endpoint the contract polices.
    """
    require_capability(user, "read_records")
    from ..redaction import redact
    from ..scoping import scoped_records

    record = next((r for r in scoped_records(user) if r["record_id"] == record_id), None)
    if record is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"no record {record_id}")

    stored = db.get(StoredDocument, record_id)
    if stored is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            f"the body of {record_id} is not held by this node",
        )

    is_owner = record["owner_msp"] == user.msp_id
    granted: set[str] = set()
    if not is_owner:
        grants = ledger.query(
            DOCUMENT_CHANNEL, "doccustody", "list_grants",
            {"requester_msp": user.msp_id}, user.role,
        )
        granted = {
            g["field_name"]
            for g in grants
            if g["record_id"] == record_id and g["status"] == "active"
        }

    body = redact(
        stored.rows,
        is_owner=is_owner,
        granted_fields=granted,
        # The record page wants a glance; the check page wants the whole
        # document, because you cannot check a figure you cannot see. The cap
        # is here so a caller cannot ask for an unbounded response.
        limit=max(1, min(limit, 500)),
        is_auditor=user.role == "auditor",
    )
    access = (
        "owner" if is_owner
        else "auditor" if user.role == "auditor"
        else "granted" if granted
        else "none"
    )
    return {
        "record_id": record_id,
        "record_type": record["record_type"],
        "access": access,
        "granted_fields": sorted(granted),
        # Opening a file is a read, and a read is not an event. Nothing here
        # touches the chain: no transaction is proposed, no receipt is written,
        # and the ledger cannot tell this call happened. The flag is returned so
        # the interface can say that to the reader in the same breath as it
        # offers the check that *does* write one, rather than leaving somebody
        # to guess which of the two buttons puts their name on the ledger.
        "writes_to_ledger": False,
        **body,
    }


# What "say something" means, in one place, so the screen and the API agree
# about it rather than each keeping its own idea.
MINIMUM_WORDS = 3

OUTCOMES = {
    "accepted": "Accepted. The document was reviewed and nothing was found against it.",
    "qualified": "Accepted with qualifications. The reviewer has noted reservations.",
    "rejected": "Rejected. The reviewer does not accept this document as evidence.",
}


def _capabilities_of(role: str) -> set[str]:
    from ..config import CAPABILITIES

    return CAPABILITIES.get(role, set())


def _reviews_for(db: Session, record_id: str) -> list[ReviewConfirmation]:
    return (
        db.query(ReviewConfirmation)
        .filter(ReviewConfirmation.record_id == record_id)
        .order_by(ReviewConfirmation.signed_at)
        .all()
    )


def _review_dict(row: ReviewConfirmation) -> dict:
    return {
        "id": row.id,
        "record_id": row.record_id,
        "reviewer_msp": row.reviewer_msp,
        "reviewer_name": row.reviewer_name,
        "reviewer_org": row.reviewer_org,
        "reviewer_role": row.reviewer_role,
        "outcome": row.outcome,
        "outcome_note": OUTCOMES.get(row.outcome, ""),
        "statement": row.statement,
        "checks_cited": list(row.checks_cited or []),
        "merkle_root": row.merkle_root,
        "signed_at": row.signed_at,
    }


@router.get("/records/{record_id}/reviews")
def record_reviews(
    record_id: str, user: CurrentUser, db: Session = Depends(get_session)
) -> dict:
    """
    Who has confirmed reading this document, and whether you are one of them.

    Scoped exactly like the record: asking who reviewed a document you may not
    open would confirm that the document exists, which is the leak `/records`
    and `/preview` are both careful to avoid.

    `you` is here so a signing panel can print the name that will go onto the
    confirmation rather than the one the browser happens to be holding. The
    identity that signs is the one the API resolved from the token, and a screen
    showing a different name is making a promise it does not keep.
    """
    require_capability(user, "read_records")
    from ..scoping import scoped_records

    record = next((r for r in scoped_records(user) if r["record_id"] == record_id), None)
    if record is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"no record {record_id}")

    rows = _reviews_for(db, record_id)
    mine = next((r for r in rows if r.reviewer_msp == user.msp_id), None)
    receipts = ledger.query(
        DOCUMENT_CHANNEL, "doccustody", "list_receipts",
        {"record_id": record_id}, user.role,
    ) or []
    return {
        "record_id": record_id,
        "reviews": [_review_dict(r) for r in rows],
        "yours": _review_dict(mine) if mine else None,
        # Whether anybody at all has confirmed this document before. The first
        # confirmation is the one that has to be minted; this is what lets the
        # screen say so before the reviewer commits to signing.
        "reviewed_before": bool(rows),
        "checks_you_ran": [
            r["receipt_id"] for r in receipts if r["verifier_msp"] == user.msp_id
        ],
        "may_confirm": "write_reviews" in _capabilities_of(user.role),
        # Whether a check is even available on this document. An auditor reads
        # every document on the channel and can prove only what a factory has
        # released to it, so most documents it opens carry no check at all —
        # and a panel that says "you have not checked any row yet" is then
        # telling somebody to press a button that is not on the page.
        "may_check": (
            "verify_records" in _capabilities_of(user.role)
            and any(
                g["record_id"] == record_id and g["status"] == "active"
                for g in ledger.query(
                    DOCUMENT_CHANNEL, "doccustody", "list_grants",
                    {"requester_msp": user.msp_id}, user.role,
                ) or []
            )
        ),
        "you": {
            "msp_id": user.msp_id,
            "name": user.person,
            "org": user.org,
            "role": user.role,
            "label": user.label,
        },
    }


@router.post("/records/{record_id}/reviews", status_code=status.HTTP_201_CREATED)
def confirm_review(
    record_id: str, body: NewReview, user: CurrentUser,
    db: Session = Depends(get_session),
) -> dict:
    """
    Confirm, individually, that this document was reviewed.

    An auditor's batch attestation covers everything it checked that day and
    names no document, so a factory asked to show that one register had been
    examined had nothing to hand over. This mints the missing half: one
    confirmation, one document, its own reference, the receipts it rests on
    copied into it, and the root those receipts were checked against.

    One is generated only where this reviewer has not confirmed this document
    already. A second confirmation of the same document by the same organisation
    is not a second review, it is the same claim with a later date on it, which
    is how a signature stops meaning anything. A different reviewer is a
    different matter and gets its own: two reviewers agreeing is a fact worth
    being able to show.

    Off-chain on purpose. What is on the ledger is each verification receipt
    this cites, and those are the part a third party can check.
    """
    require_capability(user, "write_reviews")
    from ..scoping import scoped_records

    if body.outcome not in OUTCOMES:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"unknown outcome {body.outcome}; expected one of {', '.join(OUTCOMES)}",
        )

    if len(body.statement.split()) < MINIMUM_WORDS:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            {
                "code": "NO_STATEMENT",
                "message": (
                    "Say what you concluded, in at least "
                    f"{MINIMUM_WORDS} words. The confirmation is handed to people "
                    "who cannot open the document themselves, and a signature with "
                    "nothing behind it tells them nothing."
                ),
            },
        )

    record = next((r for r in scoped_records(user) if r["record_id"] == record_id), None)
    if record is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"no record {record_id}")

    existing = next(
        (r for r in _reviews_for(db, record_id) if r.reviewer_msp == user.msp_id), None
    )
    if existing is not None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            {
                "code": "ALREADY_REVIEWED",
                "message": (
                    f"{user.org} confirmed a review of this document on "
                    f"{existing.signed_at[:10]}, as {existing.id}. A second "
                    "confirmation of the same document would not be a second review."
                ),
                "review_id": existing.id,
            },
        )

    receipts = ledger.query(
        DOCUMENT_CHANNEL, "doccustody", "list_receipts",
        {"record_id": record_id}, user.role,
    ) or []
    cited = [r["receipt_id"] for r in receipts if r["verifier_msp"] == user.msp_id]

    count = db.query(ReviewConfirmation).count()
    row = ReviewConfirmation(
        id=f"rv-{count + 1:03d}",
        record_id=record_id,
        reviewer_msp=user.msp_id,
        reviewer_name=user.person,
        reviewer_org=user.org,
        reviewer_role=user.role,
        outcome=body.outcome,
        statement=body.statement.strip(),
        checks_cited=cited,
        merkle_root=record["merkle_root"],
        signed_at=now(),
    )
    db.add(row)
    # The owner is told, because a confirmation naming its document is the one
    # thing a factory can hand somebody who asks whether anyone has looked.
    notify(
        db,
        record["owner_msp"],
        "record_reviewed",
        f"{user.org} confirmed a review of {record_id} ({body.outcome}), as {row.id}",
    )
    db.commit()
    return _review_dict(row)


@router.get("/reviews")
def my_reviews(user: CurrentUser, db: Session = Depends(get_session)) -> list[dict]:
    """
    Every review confirmation this caller is a party to.

    A reviewer sees what it signed; anyone else sees what was signed about
    documents they may open, which for a factory is its own. Nobody sees a
    confirmation about a document they could not have opened in the first place.
    """
    require_capability(user, "read_records")
    from ..scoping import scoped_records

    rows = db.query(ReviewConfirmation).order_by(ReviewConfirmation.signed_at.desc()).all()
    if user.role in ("auditor", "buyer"):
        kept = [r for r in rows if r.reviewer_msp == user.msp_id]
    else:
        visible = {r["record_id"] for r in scoped_records(user)}
        kept = [r for r in rows if r.record_id in visible]
    return [_review_dict(r) for r in kept]


@router.post("/records", status_code=status.HTTP_201_CREATED)
def commit_record(
    body: CommitRequest, user: CurrentUser, db: Session = Depends(get_session)
) -> dict:
    """Hash the rows, commit the root, keep the body off-chain."""
    require_capability(user, "write_records")
    tree = MerkleTree(body.rows)
    ts = now()
    args: dict[str, Any] = {
        "record_id": body.record_id,
        "merkle_root": tree.root,
        "record_type": body.record_type,
        "period": body.period,
        "site": body.site,
        "row_count": len(body.rows),
        "schema_version": body.schema_version,
        "timestamp": ts,
    }
    if body.attestations:
        args["attestations"] = body.attestations
    try:
        result = ledger.invoke(
            DOCUMENT_CHANNEL, "doccustody", "commit_record",
            args,
            role=user.role, timestamp=ts,
        )
    except ledger.LedgerError as exc:
        raise _fail(exc) from exc

    db.merge(
        StoredDocument(
            record_id=body.record_id, owner_msp=user.msp_id, record_type=body.record_type,
            period=body.period, site=body.site, schema_version=body.schema_version,
            merkle_root=tree.root, rows=body.rows, salts=tree.salts, committed_at=ts,
        )
    )
    db.commit()
    return {
        "record_id": body.record_id,
        "merkle_root": tree.root,
        "row_count": len(body.rows),
        "tx_id": result["tx_id"],
        "block": result["block"],
    }


@router.post("/records/{record_id}/screen")
def screen_record(
    record_id: str, user: CurrentUser, db: Session = Depends(get_session)
) -> dict:
    """
    Run the detector over one committed record.

    This is the only place in the product where the model is actually executed.
    Everything else about the learning plane is governance — which benchmark was
    sealed, who signed what, whether the gate promoted it — and none of that
    scores a document.

    Scoped exactly like reading the record, and for the same reason: a score is
    a statement about a document's contents, so being able to obtain one for a
    document you may not read would be a disclosure with extra steps.

    The response is deliberately not just a number. It carries the threshold,
    the measured false-positive rate at that threshold, and a sentence saying
    what the score is not, because a bare probability beside a cryptographic
    proof invites a reader to treat the two as the same kind of fact. They are
    not: the proof is checkable and the score is an opinion.
    """
    require_capability(user, "read_records")
    from .. import detector
    from ..scoping import scoped_records

    if not any(r["record_id"] == record_id for r in scoped_records(user)):
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"no record {record_id}")

    stored = db.get(StoredDocument, record_id)
    if stored is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            {
                "code": "NO_BODY",
                "message": (
                    f"{record_id} is committed on the ledger but its rows are not in "
                    "this store. The detector reads the document, so there is nothing "
                    "for it to score."
                ),
            },
        )

    return {
        "record_id": record_id,
        **detector.screen(stored.record_type, stored.rows, period=stored.period),
    }


@router.get("/grants")
def list_grants(user: CurrentUser) -> list[dict]:
    """
    Grants, from whichever end the caller stands at.

    A buyer or auditor sees what it holds; a factory sees what it has issued.
    The consortium sees the channel, and that is not a widening of scope: a grant
    is on-chain metadata naming two organisations, a purpose code and a field
    name, with no personal data in it, and the consortium is a member of the
    channel it is written on. Filtering the consortium by `owner_msp` returned
    nothing — BGMEA owns no records — which made the network view state that
    every member held no grants at all. An empty list is a claim, and that one
    was false.
    """
    require_capability(user, "read_grants")
    if user.role == "consortium":
        args: dict[str, str] = {}
    elif user.role in ("buyer", "auditor"):
        args = {"requester_msp": user.msp_id}
    else:
        args = {"owner_msp": user.msp_id}
    return ledger.query(DOCUMENT_CHANNEL, "doccustody", "list_grants", args, user.role)


@router.post("/grants", status_code=status.HTTP_201_CREATED)
def grant_access(
    body: GrantRequest, user: CurrentUser, db: Session = Depends(get_session)
) -> dict:
    """
    Disclose one field of one record to one organisation, directly.

    The other way in is answering a buyer's request, which is the usual path.
    This is the one a factory needs when it is looking at a period it has
    already sealed and can see a record it never released — there is no request
    to answer there, and without this the shortfall was visible and not
    actionable.
    """
    require_capability(user, "write_grants")
    from .workspace import require_document_member

    require_document_member(body.requester_msp, "hold a grant")
    args = body.model_dump()
    args["grant_id"] = body.grant_id or _next_grant_id(user)
    try:
        result = ledger.invoke(
            DOCUMENT_CHANNEL, "doccustody", "grant_access",
            {**args, "timestamp": now()}, role=user.role, timestamp=now(),
        )
    except ledger.LedgerError as exc:
        raise _fail(exc) from exc

    notify(
        db,
        body.requester_msp,
        "access_granted",
        f"{user.org} disclosed {body.field_name} on {body.record_id} to you "
        f"until {body.expires_at[:10]}",
    )
    db.commit()
    return result


def _next_grant_id(user) -> str:
    """
    The next free `g-NNNN`, continuing the scheme the world was seeded with.

    Derived from what is on the chain rather than from a counter somebody has to
    remember to keep, so it stays correct across a restart that rebuilds the
    ledger.
    """
    existing = {
        g["grant_id"]
        for g in ledger.query(
            DOCUMENT_CHANNEL, "doccustody", "list_grants", {}, user.role
        ) or []
    }
    n = len(existing) + 1
    while f"g-{n:04d}" in existing:
        n += 1
    return f"g-{n:04d}"


@router.post("/grants/{grant_id}/revoke")
def revoke_access(
    grant_id: str, reason: str, user: CurrentUser, db: Session = Depends(get_session)
) -> dict:
    """
    End a grant, permanently, with the reason on the chain.

    The reason is required and is not decoration: it is written into the grant,
    it is shown to the organisation whose access it ends, and it cannot be
    edited afterwards. The interface used to send a fixed string naming the
    screen the button was on, which records where it was done rather than why.

    Revocation is not reversible, by design — see the contract. Access can be
    granted again, and that is a new grant with its own identifier, visible as
    a new grant rather than as the old one quietly coming back.
    """
    require_capability(user, "write_grants")
    if not reason.strip():
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            {
                "code": "NO_REASON",
                "message": (
                    "Say why. The reason goes on the ledger with your identity and "
                    "is shown to the organisation whose access this ends."
                ),
            },
        )
    grants = ledger.query(
        DOCUMENT_CHANNEL, "doccustody", "list_grants", {"owner_msp": user.msp_id}, user.role
    )
    grant = next((g for g in grants if g["grant_id"] == grant_id), None)
    try:
        result = ledger.invoke(
            DOCUMENT_CHANNEL, "doccustody", "revoke_access",
            {"grant_id": grant_id, "reason": reason.strip(), "timestamp": now()},
            role=user.role, timestamp=now(),
        )
    except ledger.LedgerError as exc:
        raise _fail(exc) from exc

    if grant is not None:
        notify(
            db,
            grant["requester_msp"],
            "grant_revoked",
            f"{user.org} withdrew your access to {grant['field_name']} on "
            f"{grant['record_id']} — {reason.strip()}",
        )
        db.commit()
    return result


@router.post("/verify")
def verify_one_row(
    body: VerifyRequest, user: CurrentUser, db: Session = Depends(get_session)
) -> dict:
    """
    Prove one row against the committed root.

    Everything a verifier needs is in the response and nothing else is: the
    disclosed value, its salt, the sibling hashes, and the root already on the
    ledger. The other rows are not sent and cannot be recovered from what is.
    """
    require_capability(user, "verify_records")
    stored = db.get(StoredDocument, body.record_id)
    if stored is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"no record {body.record_id}")
    if body.row_index >= len(stored.rows):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"row {body.row_index} is outside this record's {len(stored.rows)} rows",
        )

    tree = MerkleTree(stored.rows, stored.salts)
    disclosure = tree.prove(body.row_index, body.record_id, body.field_name)
    ok, computed, trace = verify_disclosure(disclosure, stored.merkle_root)

    # The contract decides whether this verification was in scope, including
    # verifying that the grant actually covers `body.record_id` and `body.field_name`.
    ts = now()
    try:
        receipt = ledger.invoke(
            DOCUMENT_CHANNEL, "doccustody", "record_verification",
            {
                "receipt_id": body.receipt_id,
                "grant_id": body.grant_id,
                "record_id": body.record_id,
                "field_name": body.field_name,
                "result": "match" if ok else "no_match",
                "computed_root": computed,
                "timestamp": ts,
            },
            role=user.role, timestamp=ts,
        )
    except ledger.LedgerError as exc:
        raise _fail(exc) from exc

    return {
        "verified": ok,
        "verdict": (
            "Checked. This value is real."
            if ok
            else "The check failed. Do not rely on this record."
        ),
        "disclosed": {
            "field_name": body.field_name,
            "value": disclosure.value.get(body.field_name, disclosure.value),
        },
        "proof": {
            "computed_root": computed,
            "on_chain_root": stored.merkle_root,
            "match": ok,
            "steps": [s.to_dict() for s in disclosure.path],
            "ladder": trace,
            "rows_in_record": len(stored.rows),
            "rows_disclosed": 1,
        },
        "receipt": receipt["response"],
        "tx_id": receipt["tx_id"],
        "block": receipt["block"],
    }
