"""Settings and the five roles the interface is built around."""

from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    app_name: str = "Breadcrumbs"
    # Development default. Set BREADCRUMBS_SECRET_KEY in any real deployment;
    # the app refuses to start with this value when debug is off.
    secret_key: str = "dev-only-not-a-secret"
    algorithm: str = "HS256"
    token_ttl_minutes: int = 480
    # Absolute by default, resolved from this file rather than from the working
    # directory. A relative path meant the API wrote a different database
    # depending on where it was launched from, and a process manager that starts
    # it from the repository root would silently create an empty second store.
    database_url: str = f"sqlite:///{_BACKEND / 'breadcrumbs.db'}"
    # The ledger is rebuilt on every boot when ledger_path is ":memory:".
    #
    # `model/ledger/network.py` persists world state to SQLite but keeps the
    # block list in memory. Pointing this at a file therefore restored the
    # *state* across a restart while losing the *history*: the API would serve
    # 688 records over a chain reporting height 1, and the block explorer, which
    # is the screen a sceptic reaches for first, would be empty while every other
    # screen was full. For a system whose entire claim is that the history is the
    # evidence, keeping the state and discarding the history is the wrong half to
    # save. Set BREADCRUMBS_LEDGER_PATH to a file only if you have taught the
    # network to reload its blocks too.
    ledger_path: str = ":memory:"
    # The report specifies 3072. The seed uses a smaller modulus so a cold start
    # is not a minute of prime search; the API reports the real bit length, so a
    # 1024-bit development ceremony says 1024 on screen rather than claiming the
    # production figure.
    anchor_modulus_bits: int = 1024
    # The delay work one epoch must carry. 2**18 squarings takes about 2.3
    # seconds to produce and 1.9 ms to check, which is the whole point of a
    # verifiable delay function and small enough that a cold start stays quick.
    #
    # Scope note: `publish_beacon` reads this minimum out of the submitted
    # arguments rather than out of channel configuration when no channel floor
    # is configured; the API enforces the floor consistently across beacon calls.
    anchor_minimum_iterations: int = 1 << 18
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
    ]
    # Optional symmetric field-envelope key for encrypting off-chain document
    # rows & salts at rest (Fernet AES-128-CBC + HMAC-SHA256). Empty leaves the
    # evaluation store as plaintext JSON; setting a key enables transparent at-rest
    # encryption and supports GDPR/labor right-to-erasure via crypto-shredding.
    field_encryption_key: str = ""
    # Optional base32 RFC-6238 TOTP shared secret and enforcement toggle. When
    # both enforce_totp is True and totp_secret is configured, POST /api/auth/verify
    # requires a live 6-digit HMAC-SHA1 TOTP code (±1 30-second window).
    totp_secret: str = ""
    enforce_totp: bool = False
    debug: bool = True

    model_config = SettingsConfigDict(env_prefix="BREADCRUMBS_")


settings = Settings()

# Which organisation each role signs in as, and where it lands. This mirrors the
# login screen in the design specification.
ROLES: dict[str, dict[str, str]] = {
    "factory": {
        "label": "Factory Compliance Staff",
        "msp_id": "ApexTextileMSP",
        "org": "Apex Textile Ltd",
        "person": "Compliance Officer",
        "identity": "fatema.begum",
        "landing": "/factory/dashboard",
        "summary": "Upload documents, decide who may see them, and close each month.",
    },
    "buyer": {
        "label": "Buyer / Brand",
        "msp_id": "PrimarkSourcingMSP",
        "org": "Primark Sourcing Ltd",
        "person": "Sourcing Reviewer",
        "identity": "james.holloway",
        "landing": "/buyer/portal",
        "summary": "Ask a factory for specific figures, then check they are genuine.",
    },
    "auditor": {
        "label": "Auditor",
        "msp_id": "BVCertificationMSP",
        "org": "BV Certification",
        "person": "Lead Compliance Auditor",
        "identity": "meera.nair",
        "landing": "/auditor/workspace",
        "summary": "Open any document, check a whole batch, and sign off on it.",
    },
    "consortium": {
        "label": "Consortium Administrator",
        "msp_id": "BGMEAConsortiumMSP",
        "org": "BGMEA Consortium",
        "person": "Consortium Administrator",
        "identity": "rafiqul.islam",
        "landing": "/governance",
        "summary": "Vote on members and rules, and approve updates to the shared AI model.",
    },
    "regulator": {
        "label": "Regulator (Observer)",
        "msp_id": "DOLBangladeshMSP",
        "org": "Dept. of Labour, Bangladesh",
        "person": "Regulatory Inspector",
        "identity": "aziz",
        "landing": "/regulator",
        "summary": "Watch votes and totals, and check that nothing has been altered.",
    },
}

# The regulator sees aggregates and governance events, never factory records.
# Enforced in the dependency, not merely in the interface.
READ_ONLY_ROLES = {"regulator"}

# What each role may do, named as capabilities rather than checked ad hoc at
# each handler. A new endpoint has to choose a capability, which makes forgetting
# the check a visible omission rather than a silent one.
#
# Note what the regulator does NOT have: read_records and read_grants. Its screen
# promises it sees no factory data, and this table is where that becomes true.
CAPABILITIES: dict[str, set[str]] = {
    "factory": {
        "read_records", "write_records", "read_grants", "write_grants",
        "read_model", "read_ledger", "read_directory", "read_activity",
        "read_requests",
        # Seals its own periods; sees whose counter-signature was assigned;
        # reads the accumulator and verifies against it. It may not run an
        # epoch: folding the batch is a consortium act.
        "read_seals", "write_seals", "read_witness", "contribute_seed",
        "read_anchor", "verify_anchor",
        "read_sync", "read_audit",
    },
    "buyer": {
        "read_records", "read_grants", "write_requests", "verify_records",
        # Counter-signing a document it was given. A buyer's signature is a
        # commercial acknowledgement rather than an audit opinion, and the
        # confirmation says which, but both are statements an authorized role makes
        # about a named document and neither belongs only to the auditor.
        "write_reviews",
        "read_model", "read_ledger", "read_directory", "read_activity", "read_queue",
        "read_requests",
        # The completeness check is the buyer's instrument, and read_seals is
        # what gates it. Scoping to the periods it holds a grant in is done in
        # scoping.py, not here: this table says what, that module says whose.
        "read_seals", "read_witness", "read_anchor", "verify_anchor",
        "read_sync",
    },
    "auditor": {
        "read_records", "read_grants", "verify_records", "write_attestations",
        "write_reviews",
        "read_model", "read_ledger", "read_directory", "read_activity", "read_queue",
        "read_requests",
        "read_seals", "read_witness", "contribute_seed",
        "read_anchor", "verify_anchor",
        "read_sync", "read_audit",
    },
    "consortium": {
        "read_records", "read_grants", "read_model", "write_model",
        "read_governance", "write_governance", "read_sla", "read_ledger",
        "read_directory", "read_activity",
        "read_seals", "read_witness", "write_seed_rounds", "contribute_seed",
        "read_anchor", "write_anchor", "verify_anchor",
        "read_sync", "read_audit",
    },
    "regulator": {
        "read_governance", "read_sla", "read_ledger", "read_model",
        # Membership is a governance fact, not factory data: an observer that
        # cannot see who the members are cannot observe anything useful. It gets
        # no read_activity: that feed is scoped to an organisation's own
        # transactions, and the regulator has none.
        "read_directory",
        # The accumulator state, its epochs and its digests are consortium-wide
        # facts about the ledger, not factory data, so the observer may read
        # them. It gets no read_seals and no read_witness: both are answers
        # about a named factory's documents.
        "read_anchor",
        # Scoped observer sync (aggregate governance, anchor epochs, chain headers
        # only, zero factory documents or PII) and tamper-evident audit chain.
        "read_sync", "read_audit",
    },
}
