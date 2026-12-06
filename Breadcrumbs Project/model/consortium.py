"""
The Breadcrumbs consortium, assembled.

Building the network is fiddly and every demo, test and API call needs the same
one, so it lives here once. The membership matches the report and the frontend
designs exactly: three factories, one buyer, one auditor, the industry body and
the regulator.

Two channels, because confidentiality is structural rather than a permission
flag. A document channel is shared by one factory and one buyer, so a second
buyer holds no copy of that data at all. The model channel is shared by everyone,
because a promoted model version is a consortium-wide fact.

Endorsement policies are the important part of this file. Note in particular that
fedmodel requires three organisations including the consortium: no single
participant, and no pair of factories, can promote a model.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from .chaincode import anchor, doccustody, fedmodel, membership, reputation
from .ledger import (
    AND,
    MSP,
    OR,
    CertificateAuthority,
    Identity,
    Network,
    NOutOf,
    OrderingService,
    WorldState,
    devkeys,
)

DOCUMENT_CHANNEL = "documents-apex-primark"
MODEL_CHANNEL = "model-channel"

ORGS: list[tuple[str, str, str, str]] = [
    # msp_id,                 legal name,                     kind,         country
    ("ApexTextileMSP", "Apex Textile Ltd", "factory", "BD"),
    ("NoorGarmentsMSP", "Noor Garments Ltd", "factory", "BD"),
    ("CrescentFashionMSP", "Crescent Fashion Ltd", "factory", "BD"),
    ("PrimarkSourcingMSP", "Primark Sourcing Ltd", "buyer", "IE"),
    ("BVCertificationMSP", "BV Certification", "auditor", "FR"),
    ("BGMEAConsortiumMSP", "BGMEA Consortium", "consortium", "BD"),
    ("DOLBangladeshMSP", "Dept. of Labour, Bangladesh", "regulator", "BD"),
]

# The people who appear in the interface.
MEMBERS: list[tuple[str, str, str]] = [
    ("ApexTextileMSP", "fatema.begum", "operator"),
    ("ApexTextileMSP", "apex.admin", "admin"),
    ("NoorGarmentsMSP", "noor.operator", "operator"),
    ("CrescentFashionMSP", "crescent.operator", "operator"),
    ("PrimarkSourcingMSP", "james.holloway", "operator"),
    ("BVCertificationMSP", "meera.nair", "operator"),
    ("BGMEAConsortiumMSP", "rafiqul.islam", "admin"),
    ("DOLBangladeshMSP", "aziz", "reader"),
]

FACTORIES = [o[0] for o in ORGS if o[2] == "factory"]
GATE_ORGS = FACTORIES + ["BVCertificationMSP", "BGMEAConsortiumMSP"]


@dataclass
class Consortium:
    """A fully wired network plus a directory of identities."""

    network: Network
    msp: MSP
    authorities: dict[str, CertificateAuthority]
    identities: dict[str, Identity] = field(default_factory=dict)

    def who(self, name: str) -> Identity:
        """Look up an identity by its common name, e.g. 'fatema.begum'."""
        return self.identities[name]

    def org_identity(self, msp_id: str) -> Identity:
        """The first identity belonging to an organisation. Used as an endorser."""
        for ident in self.identities.values():
            if ident.msp_id == msp_id:
                return ident
        raise KeyError(msp_id)

    def endorsers(self, msp_ids: list[str]) -> list[Identity]:
        return [self.org_identity(m) for m in msp_ids]


def build(
    db_path: str = ":memory:",
    timestamp: str = "2026-03-01T00:00:00Z",
    anchor_minimum_iterations: int | None = None,
) -> Consortium:
    """Stand up the whole consortium: CAs, identities, channels, chaincode."""
    # Rewind the development key pool so each consortium draws keys 0..n and the
    # suite stays fast. Keys are distinct WITHIN a consortium, which is the
    # property that matters; two separately built consortia are independent
    # simulated worlds and their reuse of the same pool is harmless. Anything
    # built after this call — a rogue CA in an attack test, say — draws fresh
    # keys from further down the pool and never collides with a real member.
    devkeys.reset()

    msp = MSP()
    authorities: dict[str, CertificateAuthority] = {}
    for msp_id, name, kind, country in ORGS:
        ca = CertificateAuthority(msp_id, name, kind, country)  # type: ignore[arg-type]
        authorities[msp_id] = ca
        msp.register(ca)

    identities: dict[str, Identity] = {}
    for msp_id, common_name, role in MEMBERS:
        identities[common_name] = authorities[msp_id].issue(common_name, role)  # type: ignore[arg-type]

    # Five ordering nodes: a majority of three is needed to accept a write.
    orderer = OrderingService(
        ["orderer0.bgmea", "orderer1.bgmea", "orderer2.apex", "orderer3.noor", "orderer4.bv"],
        max_batch=1,
    )
    network = Network(msp, orderer, WorldState(db_path))

    # BGMEA is on the document channel as the custodian of the shared accumulator
    # parameters, not as a reader of records: the capability table in
    # `backend/app/config.py` gives the consortium no read_records capability.
    doc_config_extra = (
        {"anchor_params": {"minimum_iterations": int(anchor_minimum_iterations)}}
        if anchor_minimum_iterations is not None
        else None
    )
    network.create_channel(
        DOCUMENT_CHANNEL,
        ["ApexTextileMSP", "PrimarkSourcingMSP", "BVCertificationMSP", "BGMEAConsortiumMSP"],
        timestamp,
        config_extra=doc_config_extra,
    )
    network.create_channel(MODEL_CHANNEL, [o[0] for o in ORGS], timestamp)

    # doccustody: the owning factory and one counterparty must both endorse, so a
    # factory cannot unilaterally rewrite what a buyer relies on.
    network.install(
        "doccustody",
        doccustody,
        AND("ApexTextileMSP", "BVCertificationMSP"),
        ["ApexTextileMSP", "BVCertificationMSP"],
    )

    # anchor: the factory and the auditor both endorse every accumulator advance.
    # An epoch that only the factory attested to would let a factory choose which
    # of its own records became provable, which is most of the guarantee gone.
    network.install(
        "anchor",
        anchor,
        AND("ApexTextileMSP", "BVCertificationMSP"),
        ["ApexTextileMSP", "BVCertificationMSP"],
    )

    # fedmodel: three of the five model-channel organisations. This is the policy
    # that makes "no single participant can promote a model" true.
    network.install("fedmodel", fedmodel, NOutOf(3, GATE_ORGS), GATE_ORGS)

    # reputation: the consortium writes, but never alone — BGMEA must be joined by
    # either the factory or the auditor. The original policy named the factory
    # specifically, which had an awkward consequence once falsification findings
    # arrived: slashing a member would have required that member to endorse its own
    # penalty. Widening the second signature to "factory OR auditor" keeps the
    # property that mattered (BGMEA cannot downgrade anyone unilaterally) while
    # letting an auditor co-sign a finding the accused would obviously refuse.
    network.install(
        "reputation",
        reputation,
        AND("BGMEAConsortiumMSP", OR("ApexTextileMSP", "BVCertificationMSP")),
        ["BGMEAConsortiumMSP", "ApexTextileMSP", "BVCertificationMSP"],
    )

    # membership: who is in the consortium at all.
    #
    # Three of the five model-channel organisations, the same policy the gate
    # uses, and for the same reason. Admitting a member was previously a row in
    # a SQL table that the consortium administrator could flip alone, which made
    # the governance screen's central claim — that no single participant decides
    # who is in — false on the one page that asserted it.
    network.install("membership", membership, NOutOf(3, GATE_ORGS), GATE_ORGS)

    consortium = Consortium(
        network=network, msp=msp, authorities=authorities, identities=identities
    )
    _seed_register(consortium, timestamp)
    return consortium


def _seed_register(consortium: Consortium, timestamp: str) -> None:
    """
    Put the founding members on the ledger.

    The register has to start somewhere, and the founders were not admitted by a
    motion because there was no consortium yet to carry one. `seed_member`
    records exactly that rather than inventing a proposal id for them.
    """
    endorsers = consortium.endorsers(GATE_ORGS[:3])
    for msp_id, name, kind, country in ORGS:
        existing, _ = consortium.network.state.get(MODEL_CHANNEL, f"member:{msp_id}")
        if existing is not None:
            continue
        consortium.network.invoke(
            MODEL_CHANNEL,
            "membership",
            "seed_member",
            {
                "msp_id": msp_id,
                "name": name,
                "kind": kind,
                "country": country,
                "timestamp": timestamp,
            },
            consortium.org_identity("BGMEAConsortiumMSP"),
            endorsers,
            timestamp,
        )
