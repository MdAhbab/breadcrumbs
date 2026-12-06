"""
Enterprise Hybrid Architecture, Stakeholder Sync, CSV Templates, Compliance
Readiness, and Tamper-Evident Audit Log endpoints (`/api/enterprise/*`).

This router makes the split between United Group's Centralized Factory Vault
(off-chain, AES-Fernet encryptable, erasable for privacy) and the Permissioned
Consortium Blockchain (on-chain Merkle roots, period seals, field grants,
witness signatures, RSA accumulator epochs, and Continuity Gate AI decisions)
explicit, queryable, and strictly scoped per stakeholder role.
"""

from __future__ import annotations

import csv
import datetime as dt
import hashlib
import io
import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import JSONResponse, PlainTextResponse
from sqlalchemy.orm import Session

from model.chaincode.doccustody import VALID_TYPES as DOCCUSTODY_VALID_TYPES
from model.consortium import DOCUMENT_CHANNEL, MODEL_CHANNEL

from .. import audit, detector, security
from .. import ledger_service as ledger
from ..auth import CurrentUser, Principal, require_capability
from ..config import CAPABILITIES, settings
from ..db import (
    Attestation,
    AuditEvent,
    BuyerRequest,
    Proposal,
    ReviewConfirmation,
    StoredDocument,
    get_session,
)
from ..scoping import scoped_records, visible_buckets

router = APIRouter(prefix="/enterprise", tags=["enterprise"])


def _now() -> str:
    return dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


# Canonical 5-role Stakeholder Access & Sync Matrix (SWARM_CHARTER §3).
STAKEHOLDER_MATRIX: list[dict[str, str]] = [
    {
        "role": "factory",
        "stakeholder": "United Group Factory (RMG / Spinning Unit)",
        "off_chain_access": "Full read/write to own Factory Vault",
        "on_chain_slice": (
            "Own commitments, seals, incoming requests, issued grants, witness assignments"
        ),
        "sync_mode": "ERP/CSV Push + Real-Time Event Stream",
    },
    {
        "role": "buyer",
        "stakeholder": "International Brand / Buyer (e.g., EU/US/JP Apparel Buyer)",
        "off_chain_access": "Disclosed cell values & salts ONLY for active non-expired grants",
        "on_chain_slice": (
            "Granted commitments, Period Seals (completeness verification), "
            "own verification receipts"
        ),
        "sync_mode": "Scoped REST Delta Sync + EU DPP / PLM JSON Export",
    },
    {
        "role": "auditor",
        "stakeholder": "Accredited Third-Party Auditor (e.g., Bureau Veritas, SGS, RSC)",
        "off_chain_access": "Authorized audit scope rows & salts for verification",
        "on_chain_slice": (
            "Channel commitments, Period Seals, Witness counter-signatures, Batch Attestations"
        ),
        "sync_mode": "Batch Audit Sync + Signed Confirmation Bundle",
    },
    {
        "role": "consortium",
        "stakeholder": "Industry Body (BGMEA / BKMEA Consortium Node)",
        "off_chain_access": "Governance motions & SLA telemetry (no worker PII)",
        "on_chain_slice": (
            "MSP member registry, Continuity Gate AI votes, RSA Accumulator & VDF epochs"
        ),
        "sync_mode": "Consortium Node Replication + DPP Readiness Index",
    },
    {
        "role": "regulator",
        "stakeholder": "Government Regulator (DIFE / Dept. of Labour / Customs)",
        "off_chain_access": (
            "Zero factory documents or worker PII (enforced at API & capability layer)"
        ),
        "on_chain_slice": (
            "Aggregate block headers, member directory, Accumulator roots, "
            "VDF beacons, governance outcomes"
        ),
        "sync_mode": "Read-Only Observer Feed (Tamper & Backdating Check)",
    },
]


# --------------------------------------------------------------------------
# Ready-to-use CSV Templates for ultra-low-learning-curve factory onboarding
# --------------------------------------------------------------------------
def _build_csv(columns: list[dict[str, Any]], sample_rows: list[dict[str, Any]]) -> str:
    fieldnames = [col["name"] for col in columns]
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=fieldnames, lineterminator="\n")
    writer.writeheader()
    for row in sample_rows:
        writer.writerow({k: row.get(k, "") for k in fieldnames})
    return buf.getvalue()


def _make_template(
    *,
    record_type: str,
    label: str,
    category: str,
    description: str,
    erp_mapping_note: str,
    recommended_disclosure_fields: list[str],
    columns: list[dict[str, Any]],
    sample_rows: list[dict[str, Any]],
) -> dict[str, Any]:
    return {
        "record_type": record_type,
        "label": label,
        "category": category,
        "description": description,
        "erp_mapping_note": erp_mapping_note,
        "filename": f"breadcrumbs_template_{record_type}.csv",
        "recommended_disclosure_fields": recommended_disclosure_fields,
        "identity_columns": [c["name"] for c in columns if c["kind"] == "identity"],
        "columns": columns,
        "sample_rows": sample_rows,
        "sample_csv": _build_csv(columns, sample_rows),
    }


_TEMPLATE_LIST: list[dict[str, Any]] = [
    _make_template(
        record_type="payroll_register",
        label="Payroll Register",
        category="Labor & Wage Compliance",
        description=(
            "Monthly operator wage, overtime, and deduction register. Worker "
            "identifiers remain strictly inside the Factory Private Vault and "
            "are automatically withheld from buyers and auditors."
        ),
        erp_mapping_note=(
            "Export monthly wage sheet as UTF-8 CSV from SAP HR, PiHR, Tally, or "
            "factory Excel payroll workbook. Map employee code to worker_ref."
        ),
        recommended_disclosure_fields=["net_pay_bdt", "ot_hours", "days_worked"],
        columns=[
            {
                "name": "worker_ref", "label": "Worker", "kind": "identity",
                "required": True, "example": "W-SAMPLE-001",
                "description": "Internal worker reference (private off-chain PII; never disclosed)",
            },
            {
                "name": "grade", "label": "Wage grade", "kind": "sensitive",
                "required": True, "example": "4",
                "description": "Bangladesh RMG statutory minimum-wage grade (1-7)",
            },
            {
                "name": "days_worked", "label": "Days worked", "kind": "sensitive",
                "required": True, "example": "26",
                "description": "Total working days attended in the reporting month",
            },
            {
                "name": "basic_bdt", "label": "Basic pay (BDT)", "kind": "sensitive",
                "required": True, "example": "14800.00",
                "description": "Monthly basic wage in Bangladeshi Taka",
            },
            {
                "name": "ot_hours", "label": "Overtime hours", "kind": "sensitive",
                "required": True, "example": "18.0",
                "description": "Total overtime hours logged in the month",
            },
            {
                "name": "ot_rate_bdt", "label": "Overtime rate (BDT)", "kind": "sensitive",
                "required": True, "example": "142.31",
                "description": "Statutory 2x hourly overtime rate in BDT",
            },
            {
                "name": "ot_pay_bdt", "label": "Overtime pay (BDT)", "kind": "sensitive",
                "required": True, "example": "2561.58",
                "description": "Computed overtime wage (ot_hours * ot_rate_bdt)",
            },
            {
                "name": "attendance_bonus_bdt", "label": "Attendance bonus (BDT)",
                "kind": "sensitive", "required": False, "example": "1000.00",
                "description": "Monthly full-attendance incentive in BDT",
            },
            {
                "name": "deductions_bdt", "label": "Deductions (BDT)", "kind": "sensitive",
                "required": True, "example": "250.00",
                "description": "Statutory provident fund, stamp, or advance deductions",
            },
            {
                "name": "net_pay_bdt", "label": "Net pay (BDT)", "kind": "sensitive",
                "required": True, "example": "18111.58",
                "description": "Net disbursed wage (basic + ot_pay + bonus - deductions)",
            },
            {
                "name": "payment_mode", "label": "Payment mode", "kind": "open",
                "required": True, "example": "mfs",
                "description": "Disbursement rail: bank, mfs (bKash/Nagad/Rocket), or cash",
            },
            {
                "name": "paid_on", "label": "Paid on", "kind": "open",
                "required": True, "example": "2027-02-05",
                "description": "Disbursement date (ISO YYYY-MM-DD)",
            },
        ],
        sample_rows=[
            {
                "worker_ref": "W-SAMPLE-001", "grade": 4, "days_worked": 26,
                "basic_bdt": 14800.00, "ot_hours": 18.0, "ot_rate_bdt": 142.31,
                "ot_pay_bdt": 2561.58, "attendance_bonus_bdt": 1000.00,
                "deductions_bdt": 250.00, "net_pay_bdt": 18111.58,
                "payment_mode": "mfs", "paid_on": "2027-02-05",
            },
            {
                "worker_ref": "W-SAMPLE-002", "grade": 5, "days_worked": 25,
                "basic_bdt": 13500.00, "ot_hours": 12.0, "ot_rate_bdt": 129.81,
                "ot_pay_bdt": 1557.72, "attendance_bonus_bdt": 500.00,
                "deductions_bdt": 150.00, "net_pay_bdt": 15407.72,
                "payment_mode": "bank", "paid_on": "2027-02-05",
            },
        ],
    ),
    _make_template(
        record_type="safety_inspection",
        label="Safety Inspection Log",
        category="Fire, Electrical & Structural Safety (RSC / ISO 45001)",
        description=(
            "Floor-by-floor fire, electrical, and structural safety inspection "
            "register aligned with RSC / Accord and ISO 45001 checklists."
        ),
        erp_mapping_note=(
            "Export EHS / RSC Corrective Action Plan (CAP) tracker rows to CSV. "
            "Map inspector ID to inspector_ref (redacted for external readers)."
        ),
        recommended_disclosure_fields=["certificate_id", "result", "category"],
        columns=[
            {
                "name": "checkpoint_ref", "label": "Checkpoint", "kind": "open",
                "required": True, "example": "CP-FIRE-01",
                "description": "Factory floor safety checkpoint identifier",
            },
            {
                "name": "category", "label": "Category", "kind": "open",
                "required": True, "example": "fire",
                "description": "Inspection domain: fire, electrical, structural, or boiler",
            },
            {
                "name": "certificate_id", "label": "Certificate ID", "kind": "open",
                "required": True, "example": "ISO45001-2700135",
                "description": "Active safety certificate or RSC inspection reference",
            },
            {
                "name": "result", "label": "Result", "kind": "open",
                "required": True, "example": "pass",
                "description": "Inspection outcome: pass, minor_nc, or fail",
            },
            {
                "name": "inspected_on", "label": "Inspected on", "kind": "open",
                "required": True, "example": "2027-02-10",
                "description": "On-site inspection date (ISO YYYY-MM-DD)",
            },
            {
                "name": "signed_on", "label": "Signed on", "kind": "open",
                "required": True, "example": "2027-02-11",
                "description": "Sign-off date by safety lead (ISO YYYY-MM-DD)",
            },
            {
                "name": "remediation_due", "label": "Remediation due", "kind": "open",
                "required": False, "example": "",
                "description": "Target remediation date if non-conformity found",
            },
            {
                "name": "inspector_ref", "label": "Inspector", "kind": "identity",
                "required": True, "example": "INS-SAMPLE-01",
                "description": "Inspector reference (private identity field)",
            },
            {
                "name": "notes", "label": "Notes", "kind": "open",
                "required": False, "example": "Hydrant pressure verified at 6.5 bar",
                "description": "Concise observation or CAP remediation note",
            },
        ],
        sample_rows=[
            {
                "checkpoint_ref": "CP-FIRE-01", "category": "fire",
                "certificate_id": "ISO45001-2700135", "result": "pass",
                "inspected_on": "2027-02-10", "signed_on": "2027-02-11",
                "remediation_due": "", "inspector_ref": "INS-SAMPLE-01",
                "notes": "Hydrant riser pressure verified at 6.5 bar; exits clear",
            },
            {
                "checkpoint_ref": "CP-ELEC-04", "category": "electrical",
                "certificate_id": "ISO45001-2700842", "result": "pass",
                "inspected_on": "2027-02-12", "signed_on": "2027-02-12",
                "remediation_due": "", "inspector_ref": "INS-SAMPLE-02",
                "notes": "Thermographic scan normal across main LT panel",
            },
        ],
    ),
    _make_template(
        record_type="chemical_inventory",
        label="Chemical & ZDHC Inventory",
        category="ZDHC MRSL & REACH Chemical Compliance",
        description=(
            "Monthly dyeing, washing, and finishing chemical mass-balance ledger "
            "tracking CAS numbers, MSDS availability, and ZDHC Gateway listing."
        ),
        erp_mapping_note=(
            "Export monthly dye-house / chemical store stock ledger from ERP or "
            "ZDHC InCheck sheet. Verify closing_kg = opening + received - consumed - disposed."
        ),
        recommended_disclosure_fields=["cas_number", "zdhc_listed", "msds_on_file", "closing_kg"],
        columns=[
            {
                "name": "substance_ref", "label": "Substance", "kind": "open",
                "required": True, "example": "CHM-001",
                "description": "Internal chemical store code",
            },
            {
                "name": "cas_number", "label": "CAS number", "kind": "open",
                "required": True, "example": "7732-18-5",
                "description": "Chemical Abstracts Service registry number",
            },
            {
                "name": "storage_zone", "label": "Storage zone", "kind": "open",
                "required": True, "example": "Zone-A",
                "description": "Bunded chemical warehouse bay identifier",
            },
            {
                "name": "opening_kg", "label": "Opening stock (kg)", "kind": "sensitive",
                "required": True, "example": "420.00",
                "description": "Opening inventory weight in kilograms",
            },
            {
                "name": "received_kg", "label": "Received (kg)", "kind": "sensitive",
                "required": True, "example": "250.00",
                "description": "Weight received from approved suppliers in month",
            },
            {
                "name": "consumed_kg", "label": "Consumed (kg)", "kind": "sensitive",
                "required": True, "example": "310.50",
                "description": "Weight consumed in production batches",
            },
            {
                "name": "disposed_kg", "label": "Disposed (kg)", "kind": "sensitive",
                "required": True, "example": "9.50",
                "description": "Weight sent to approved hazardous waste / ETP disposal",
            },
            {
                "name": "closing_kg", "label": "Closing stock (kg)", "kind": "sensitive",
                "required": True, "example": "350.00",
                "description": "Closing physical stock weight in kilograms",
            },
            {
                "name": "msds_on_file", "label": "Safety sheet on file", "kind": "open",
                "required": True, "example": "true",
                "description": "Whether current SDS/MSDS is posted in storage zone",
            },
            {
                "name": "zdhc_listed", "label": "ZDHC listed", "kind": "open",
                "required": True, "example": "true",
                "description": "Whether formulation is ZDHC MRSL Level 1-3 conformant",
            },
        ],
        sample_rows=[
            {
                "substance_ref": "CHM-DYE-01", "cas_number": "497-19-8",
                "storage_zone": "Zone-A", "opening_kg": 420.00, "received_kg": 250.00,
                "consumed_kg": 310.50, "disposed_kg": 9.50, "closing_kg": 350.00,
                "msds_on_file": True, "zdhc_listed": True,
            },
            {
                "substance_ref": "CHM-AUX-04", "cas_number": "7722-84-1",
                "storage_zone": "Zone-B", "opening_kg": 180.00, "received_kg": 100.00,
                "consumed_kg": 125.00, "disposed_kg": 5.00, "closing_kg": 150.00,
                "msds_on_file": True, "zdhc_listed": True,
            },
        ],
    ),
    _make_template(
        record_type="machine_maintenance",
        label="Machine Maintenance Log",
        category="Equipment Safety & Preventive Maintenance",
        description=(
            "Preventive and corrective maintenance log for sewing, cutting, "
            "spinning, and finishing machinery with downtime tracking."
        ),
        erp_mapping_note=(
            "Export monthly CMMS / engineering maintenance sheet as CSV. Map "
            "maintenance engineer badge to technician_ref (kept private)."
        ),
        recommended_disclosure_fields=["downtime_minutes", "machine_type", "next_due_on"],
        columns=[
            {
                "name": "machine_ref", "label": "Machine", "kind": "open",
                "required": True, "example": "MC-SEW-104",
                "description": "Plant asset tag for the machine",
            },
            {
                "name": "machine_type", "label": "Machine type", "kind": "open",
                "required": True, "example": "lockstitch",
                "description": "Machine category (lockstitch, overlock, cutter, ring_frame)",
            },
            {
                "name": "serviced_on", "label": "Serviced on", "kind": "open",
                "required": True, "example": "2027-02-08",
                "description": "Date maintenance completed (ISO YYYY-MM-DD)",
            },
            {
                "name": "next_due_on", "label": "Next due on", "kind": "open",
                "required": True, "example": "2027-05-08",
                "description": "Next scheduled preventive maintenance date",
            },
            {
                "name": "hours_since_last", "label": "Hours since last", "kind": "sensitive",
                "required": True, "example": "240",
                "description": "Operating hours elapsed since prior service",
            },
            {
                "name": "downtime_minutes", "label": "Downtime (min)", "kind": "sensitive",
                "required": True, "example": "35",
                "description": "Unplanned or scheduled line stoppage duration in minutes",
            },
            {
                "name": "parts_replaced", "label": "Parts replaced", "kind": "open",
                "required": False, "example": "needle bar; belt",
                "description": "Summary of replaced spare components",
            },
            {
                "name": "technician_ref", "label": "Technician", "kind": "identity",
                "required": True, "example": "TCH-SAMPLE-01",
                "description": "Maintenance technician ID (private identity field)",
            },
        ],
        sample_rows=[
            {
                "machine_ref": "MC-SEW-104", "machine_type": "lockstitch",
                "serviced_on": "2027-02-08", "next_due_on": "2027-05-08",
                "hours_since_last": 240, "downtime_minutes": 35,
                "parts_replaced": "needle bar; feed dog", "technician_ref": "TCH-SAMPLE-01",
            },
            {
                "machine_ref": "MC-SPIN-012", "machine_type": "ring_frame",
                "serviced_on": "2027-02-14", "next_due_on": "2027-05-14",
                "hours_since_last": 310, "downtime_minutes": 50,
                "parts_replaced": "spindle tape", "technician_ref": "TCH-SAMPLE-02",
            },
        ],
    ),
    _make_template(
        record_type="production_output",
        label="Production Output Register",
        category="Capacity, Lot Traceability & Anti-Subcontracting",
        description=(
            "Daily line-level garment or spinning output register linking buyer "
            "order codes, headcount, machine hours, and energy consumption."
        ),
        erp_mapping_note=(
            "Export daily IE / sewing-line or spinning-shift summary from ERP "
            "(FastReact, BlueCherry, SAP PP, or Excel IE board) as UTF-8 CSV."
        ),
        recommended_disclosure_fields=["units_produced", "machine_hours", "electricity_kwh"],
        columns=[
            {
                "name": "line_ref", "label": "Production line", "kind": "open",
                "required": True, "example": "L-06",
                "description": "Sewing line, thread line, or spinning frame group",
            },
            {
                "name": "output_date", "label": "Output date", "kind": "open",
                "required": True, "example": "2027-02-15",
                "description": "Production shift date (ISO YYYY-MM-DD)",
            },
            {
                "name": "buyer_code", "label": "Buyer code", "kind": "sensitive",
                "required": True, "example": "BYR-EU-01",
                "description": "Internal anonymized buyer / PO program code",
            },
            {
                "name": "units_produced", "label": "Units produced", "kind": "sensitive",
                "required": True, "example": "1240",
                "description": "Finished pieces or yarn cones passing end-line QC",
            },
            {
                "name": "workers_present", "label": "Workers present", "kind": "sensitive",
                "required": True, "example": "56",
                "description": "Operator headcount assigned to the line that shift",
            },
            {
                "name": "machine_hours", "label": "Machine hours", "kind": "sensitive",
                "required": True, "example": "8.5",
                "description": "Active line runtime hours",
            },
            {
                "name": "electricity_kwh", "label": "Electricity (kWh)", "kind": "sensitive",
                "required": True, "example": "284.5",
                "description": "Sub-metered line electricity usage in kWh",
            },
        ],
        sample_rows=[
            {
                "line_ref": "L-06", "output_date": "2027-02-15", "buyer_code": "BYR-EU-01",
                "units_produced": 1240, "workers_present": 56,
                "machine_hours": 8.5, "electricity_kwh": 284.5,
            },
            {
                "line_ref": "L-07", "output_date": "2027-02-15", "buyer_code": "BYR-JP-02",
                "units_produced": 1185, "workers_present": 54,
                "machine_hours": 8.0, "electricity_kwh": 269.0,
            },
        ],
    ),
    _make_template(
        record_type="esg_utility_log",
        label="LEED / ESG Utility & Solar Log",
        category="LEED Platinum, EU DPP Carbon & ETP Water Proof",
        description=(
            "Live energy, rooftop solar PV, waste-heat steam, water intake, ETP "
            "recycling, and Scope 2 CO2e log proving continuous LEED Platinum "
            "performance for EU DPP and Japanese/EU brand reporting."
        ),
        erp_mapping_note=(
            "Export monthly utility sub-meter, 424 kWp rooftop solar inverter, "
            "UPGD steam meter, and Central ETP flowmeter totals as UTF-8 CSV."
        ),
        recommended_disclosure_fields=[
            "rooftop_solar_kwh",
            "etp_recycled_m3",
            "scope2_co2e_kg",
            "leed_standard",
        ],
        columns=[
            {
                "name": "facility_unit", "label": "Facility unit", "kind": "open",
                "required": True, "example": "Gunze-United-DEPZ",
                "description": "Plant or utility block identifier",
            },
            {
                "name": "meter_ref", "label": "Meter ref", "kind": "open",
                "required": True, "example": "MTR-SOLAR-424",
                "description": "Calibrated utility or solar inverter meter ID",
            },
            {
                "name": "log_date", "label": "Log date", "kind": "open",
                "required": True, "example": "2027-02-28",
                "description": "Meter reading date (ISO YYYY-MM-DD)",
            },
            {
                "name": "grid_electricity_kwh", "label": "Grid electricity (kWh)",
                "kind": "sensitive", "required": True, "example": "48200.0",
                "description": "Grid or captive power intake in kWh",
            },
            {
                "name": "rooftop_solar_kwh", "label": "Rooftop solar (kWh)",
                "kind": "sensitive", "required": True, "example": "44600.0",
                "description": "On-site rooftop solar PV generation in kWh",
            },
            {
                "name": "steam_kg", "label": "WHRB steam (kg)", "kind": "sensitive",
                "required": False, "example": "19500.0",
                "description": "Zero-fossil-boiler waste-heat recovery steam used (kg)",
            },
            {
                "name": "water_intake_m3", "label": "Water intake (m3)",
                "kind": "sensitive", "required": True, "example": "1420.0",
                "description": "Freshwater intake in cubic meters",
            },
            {
                "name": "etp_recycled_m3", "label": "ETP recycled water (m3)",
                "kind": "sensitive", "required": True, "example": "610.0",
                "description": "Treated and recycled ETP effluent volume in cubic meters",
            },
            {
                "name": "scope2_co2e_kg", "label": "Scope 2 CO2e (kg)",
                "kind": "sensitive", "required": True, "example": "25064.0",
                "description": "Market-based Scope 2 emissions in kg CO2e",
            },
            {
                "name": "leed_standard", "label": "LEED rating", "kind": "open",
                "required": False, "example": "LEED-v4.1-Platinum",
                "description": "Applicable green building certification tier",
            },
        ],
        sample_rows=[
            {
                "facility_unit": "Gunze-United-DEPZ", "meter_ref": "MTR-SOLAR-424",
                "log_date": "2027-02-28", "grid_electricity_kwh": 48200.0,
                "rooftop_solar_kwh": 44600.0, "steam_kg": 19500.0,
                "water_intake_m3": 1420.0, "etp_recycled_m3": 610.0,
                "scope2_co2e_kg": 25064.0, "leed_standard": "LEED-v4.1-Platinum",
            },
            {
                "facility_unit": "UG-RMG-Flagship", "meter_ref": "MTR-MAIN-01",
                "log_date": "2027-02-28", "grid_electricity_kwh": 61400.0,
                "rooftop_solar_kwh": 29800.0, "steam_kg": 0.0,
                "water_intake_m3": 980.0, "etp_recycled_m3": 420.0,
                "scope2_co2e_kg": 31928.0, "leed_standard": "LEED-v4.1-Platinum",
            },
        ],
    ),
    _make_template(
        record_type="compliance_certificate",
        label="Compliance Certificate Register",
        category="Certifications, Accreditations & Audit Validity",
        description=(
            "Master register of active factory certifications (LEED Platinum, "
            "ISO 45001, OEKO-TEX, GOTS, GRS, WRAP, BSCI) anchored for instant "
            "buyer validity checks."
        ),
        erp_mapping_note=(
            "Export compliance department certificate renewal tracker as CSV "
            "with ISO YYYY-MM-DD issue and expiry dates."
        ),
        recommended_disclosure_fields=["certificate_id", "standard_name", "expires_on", "status"],
        columns=[
            {
                "name": "certificate_id", "label": "Certificate ID", "kind": "open",
                "required": True, "example": "USGBC-LEED-2026-991",
                "description": "Official accreditation certificate number",
            },
            {
                "name": "standard_name", "label": "Standard", "kind": "open",
                "required": True, "example": "LEED v4.1 O+M Platinum",
                "description": "Certification scheme or audit standard",
            },
            {
                "name": "issuing_body", "label": "Issuing body", "kind": "open",
                "required": True, "example": "USGBC / GBCI",
                "description": "Accredited registrar or certification body",
            },
            {
                "name": "facility_unit", "label": "Facility unit", "kind": "open",
                "required": True, "example": "UG-RMG-Flagship",
                "description": "Covered manufacturing unit",
            },
            {
                "name": "issued_on", "label": "Issued on", "kind": "open",
                "required": True, "example": "2026-06-01",
                "description": "Certificate issue date (ISO YYYY-MM-DD)",
            },
            {
                "name": "expires_on", "label": "Expires on", "kind": "open",
                "required": True, "example": "2029-05-31",
                "description": "Certificate validity expiry date (ISO YYYY-MM-DD)",
            },
            {
                "name": "scope_summary", "label": "Scope summary", "kind": "open",
                "required": True, "example": "Woven & knit export garment facility",
                "description": "Short scope of certified operations",
            },
            {
                "name": "status", "label": "Status", "kind": "open",
                "required": True, "example": "active",
                "description": "Certificate state: active, renewal_in_progress, or expired",
            },
        ],
        sample_rows=[
            {
                "certificate_id": "USGBC-LEED-2026-991",
                "standard_name": "LEED v4.1 O+M Platinum",
                "issuing_body": "USGBC / GBCI",
                "facility_unit": "UG-RMG-Flagship",
                "issued_on": "2026-06-01", "expires_on": "2029-05-31",
                "scope_summary": "Export apparel manufacturing & solar utility plant",
                "status": "active",
            },
            {
                "certificate_id": "OEKOTEX-STeP-2026-441",
                "standard_name": "OEKO-TEX Standard 100 Class I",
                "issuing_body": "Hohenstein",
                "facility_unit": "Gunze-United-DEPZ",
                "issued_on": "2026-08-15", "expires_on": "2027-08-14",
                "scope_summary": "Polyester & core-spun industrial sewing threads",
                "status": "active",
            },
        ],
    ),
]

TEMPLATES_BY_TYPE: dict[str, dict[str, Any]] = {
    tpl["record_type"]: tpl for tpl in _TEMPLATE_LIST
}


# --------------------------------------------------------------------------
# Internal helpers
# --------------------------------------------------------------------------
def _safe_query(channel: str, chaincode: str, fn: str, args: dict[str, Any], role: str) -> Any:
    try:
        return ledger.query(channel, chaincode, fn, args, role)
    except Exception:  # noqa: BLE001 - empty or uninstalled channel returns empty
        return None


def _seed_rounds() -> list[dict[str, Any]]:
    """Read commit-reveal witness seed rounds from document-channel world state."""
    try:
        state = ledger.consortium().network.state
        return [val for _k, val in state.range(DOCUMENT_CHANNEL, "seedround:")]
    except Exception:  # noqa: BLE001
        return []


def _persistence_label() -> str:
    return ":memory:" if settings.ledger_path == ":memory:" else "sqlite-persistent"


def _integrity_anchor(user: Principal) -> dict[str, Any]:
    channel_name = (
        MODEL_CHANNEL if user.role in ("regulator", "consortium") else DOCUMENT_CHANNEL
    )
    network = ledger.consortium().network
    ch = network.channels[channel_name]
    anchor_state = _safe_query(DOCUMENT_CHANNEL, "anchor", "get_state", {}, "consortium")
    epoch = int(anchor_state["epoch"]) if anchor_state else 0
    return {
        "channel": channel_name,
        "head_block": ch.height,
        "head_hash": ch.head.block_hash,
        "accumulator_epoch": epoch,
    }


def _regulator_safe_proposal_summary(p: Proposal) -> str:
    """
    Summarise a governance proposal for the read-only regulator without
    repeating site names tied to private factory periods.
    """
    kind_label = p.kind.replace("_", " ").title()
    tally = f"{len(p.endorsers)}/{p.required} endorsements"
    if p.kind == "suspension":
        return f"Governance motion ({kind_label}): completeness referral ({p.status}, {tally})"
    return f"Governance motion ({kind_label}): {p.title} ({p.status}, {tally})"


def _build_sync_slice(user: Principal, db: Session) -> dict[str, Any]:
    """
    Build the full authorized stakeholder sync slice for `user`.

    Shared by `/sync/slice` and `/sync/export` so both endpoints enforce the
    exact same role boundary by construction:
      * `regulator`: aggregate governance, Continuity Gate decisions, anchor
        epochs, and model-channel block headers ONLY (zero factory document IDs,
        zero site names tied to private records, zero row values).
      * `buyer`: granted commitments, seals in granted buckets, and own receipts.
      * `auditor`: channel commitments, period seals, batch attestations, witness
        assignments, and own verification receipts.
      * `factory`: own commitments, own seals, issued grants, incoming requests,
        and verification receipts on own records.
      * `consortium`: governance proposals, AI model promotions, anchor epochs,
        and MSP member directory.
    """
    items: list[dict[str, Any]] = []

    if user.role == "regulator":
        scope_summary = (
            "Read-only observer slice: aggregate governance motions, Continuity Gate "
            "decisions, RSA accumulator & VDF epochs, and model-channel block headers only. "
            "Zero factory documents, sites, or worker PII."
        )
        epochs = _safe_query(DOCUMENT_CHANNEL, "anchor", "list_digests", {}, "consortium") or []
        for ep in epochs:
            beacon_state = "VDF beacon verified" if ep.get("beacon") else "VDF beacon pending"
            items.append(
                {
                    "kind": "epoch",
                    "id": f"epoch-{ep['epoch']}",
                    "period": None,
                    "site": None,
                    "record_type": None,
                    "summary": (
                        f"Accumulator epoch {ep['epoch']}: {ep.get('element_count', 0)} elements "
                        f"accumulated (cumulative size {ep.get('size', 0)}; {beacon_state})"
                    ),
                    "on_chain_proof": ep.get("digest", ""),
                    "timestamp": ep.get("sealed_at", ""),
                }
            )
        for p in db.query(Proposal).all():
            items.append(
                {
                    "kind": "governance",
                    "id": p.id,
                    "period": None,
                    "site": None,
                    "record_type": None,
                    "summary": _regulator_safe_proposal_summary(p),
                    "on_chain_proof": p.executed_tx or f"proposal:{p.id}:{p.status}",
                    "timestamp": p.opened_at,
                }
            )
        models = _safe_query(MODEL_CHANNEL, "fedmodel", "list_models", {}, user.role) or []
        for m in models:
            items.append(
                {
                    "kind": "governance",
                    "id": m["model_id"],
                    "period": None,
                    "site": None,
                    "record_type": None,
                    "summary": (
                        f"Continuity Gate model {m['model_id']} ({m['status']}) "
                        f"for task {m.get('new_task', 'shared')}"
                    ),
                    "on_chain_proof": m.get("candidate_hash", ""),
                    "timestamp": m.get("decided_at", ""),
                }
            )
        # Header-only block summaries on MODEL_CHANNEL (never private tx payloads).
        for blk in ledger.blocks(MODEL_CHANNEL, limit=15):
            items.append(
                {
                    "kind": "governance",
                    "id": f"{MODEL_CHANNEL}:block-{blk['number']}",
                    "period": None,
                    "site": None,
                    "record_type": None,
                    "summary": (
                        f"Chain block #{blk['number']} on {MODEL_CHANNEL} "
                        f"({blk['transaction_count']} tx; proposer {blk['proposer']})"
                    ),
                    "on_chain_proof": blk["block_hash"],
                    "timestamp": blk["timestamp"],
                }
            )

    elif user.role == "buyer":
        scope_summary = (
            "Authorized slice: only commitments with active grants, associated "
            "period seals, and your verification receipts."
        )
        records = scoped_records(user)
        records_by_id = {r["record_id"]: r for r in records}
        allowed_buckets = visible_buckets(user) or set()

        for r in records:
            items.append(
                {
                    "kind": "commitment",
                    "id": r["record_id"],
                    "period": r["period"],
                    "site": r["site"],
                    "record_type": r["record_type"],
                    "summary": (
                        f"Granted {r['record_type'].replace('_', ' ')} commitment "
                        f"from {r['owner_msp'].replace('MSP', '')} ({r['row_count']} rows)"
                    ),
                    "on_chain_proof": r["merkle_root"],
                    "timestamp": r["committed_at"],
                }
            )
        seals = _safe_query(DOCUMENT_CHANNEL, "doccustody", "list_seals", {}, user.role) or []
        for s in seals:
            if s["bucket"] not in allowed_buckets:
                continue
            items.append(
                {
                    "kind": "seal",
                    "id": s["bucket"],
                    "period": s["period"],
                    "site": s["site"],
                    "record_type": s["record_type"],
                    "summary": (
                        f"Period seal ({s['status']}): {s['record_count']} records sealed, "
                        f"{len(s.get('amendments', []))} amendments"
                    ),
                    "on_chain_proof": s.get("records_root") or s.get("seal_root") or "",
                    "timestamp": s.get("sealed_at", ""),
                }
            )
        receipts = _safe_query(DOCUMENT_CHANNEL, "doccustody", "list_receipts", {}, user.role) or []
        for rc in receipts:
            if rc["verifier_msp"] != user.msp_id:
                continue
            rec = records_by_id.get(rc["record_id"])
            if rec is None:
                continue
            items.append(
                {
                    "kind": "receipt",
                    "id": rc["receipt_id"],
                    "period": rec["period"],
                    "site": rec["site"],
                    "record_type": rec["record_type"],
                    "summary": (
                        f"Verified {rc['field_name']} on {rc['record_id']}: {rc['result']}"
                    ),
                    "on_chain_proof": rc["computed_root"],
                    "timestamp": rc["verified_at"],
                }
            )

    elif user.role == "auditor":
        scope_summary = (
            "Authorized audit slice: channel commitments, period seals, batch "
            "attestations, and witness counter-signature assignments."
        )
        records = scoped_records(user)
        records_by_id = {r["record_id"]: r for r in records}
        allowed_buckets = visible_buckets(user)

        for r in records:
            items.append(
                {
                    "kind": "commitment",
                    "id": r["record_id"],
                    "period": r["period"],
                    "site": r["site"],
                    "record_type": r["record_type"],
                    "summary": (
                        f"Committed {r['record_type'].replace('_', ' ')} "
                        f"({r['row_count']} rows; {len(r.get('witnesses', []))} witness sigs)"
                    ),
                    "on_chain_proof": r["merkle_root"],
                    "timestamp": r["committed_at"],
                }
            )
            if user.msp_id in (r.get("witnesses") or []):
                att_codes = [
                    a.get("check_code", "attested")
                    for a in (r.get("attestations") or [])
                    if a.get("witness_msp") == user.msp_id
                ]
                code_label = att_codes[0] if att_codes else "attested"
                items.append(
                    {
                        "kind": "witness",
                        "id": f"witness:{r['record_id']}",
                        "period": r["period"],
                        "site": r["site"],
                        "record_type": r["record_type"],
                        "summary": (
                            f"Witness counter-signature ({code_label}) on {r['record_id']}"
                        ),
                        "on_chain_proof": r["merkle_root"],
                        "timestamp": r["committed_at"],
                    }
                )
        for rnd in _seed_rounds():
            items.append(
                {
                    "kind": "witness",
                    "id": f"seedround:{rnd['round_id']}",
                    "period": None,
                    "site": None,
                    "record_type": None,
                    "summary": (
                        f"Commit-reveal witness seed round {rnd['round_id']} "
                        f"({rnd['status']}, {rnd['sample_percent']}% sampling)"
                    ),
                    "on_chain_proof": rnd.get("seed") or f"round:{rnd['round_id']}:{rnd['status']}",
                    "timestamp": rnd.get("opened_at", ""),
                }
            )
        seals = _safe_query(DOCUMENT_CHANNEL, "doccustody", "list_seals", {}, user.role) or []
        for s in seals:
            if allowed_buckets is not None and s["bucket"] not in allowed_buckets:
                continue
            items.append(
                {
                    "kind": "seal",
                    "id": s["bucket"],
                    "period": s["period"],
                    "site": s["site"],
                    "record_type": s["record_type"],
                    "summary": (
                        f"Period seal ({s['status']}): {s['record_count']} records, "
                        f"{len(s.get('amendments', []))} amendments"
                    ),
                    "on_chain_proof": s.get("records_root") or s.get("seal_root") or "",
                    "timestamp": s.get("sealed_at", ""),
                }
            )
        for att in db.query(Attestation).filter(Attestation.auditor_msp == user.msp_id).all():
            att_digest = hashlib.sha256(
                f"{att.id}:{att.claim_code}:{att.signed_at}".encode()
            ).hexdigest()
            items.append(
                {
                    "kind": "attestation",
                    "id": att.id,
                    "period": None,
                    "site": None,
                    "record_type": None,
                    "summary": (
                        f"Signed attestation {att.claim_code} ({att.status}): "
                        f"{att.evidence_scope}"
                    ),
                    "on_chain_proof": att_digest,
                    "timestamp": att.signed_at,
                }
            )
        receipts = _safe_query(DOCUMENT_CHANNEL, "doccustody", "list_receipts", {}, user.role) or []
        for rc in receipts:
            if rc["verifier_msp"] != user.msp_id:
                continue
            rec = records_by_id.get(rc["record_id"])
            items.append(
                {
                    "kind": "receipt",
                    "id": rc["receipt_id"],
                    "period": rec["period"] if rec else None,
                    "site": rec["site"] if rec else None,
                    "record_type": rec["record_type"] if rec else None,
                    "summary": (
                        f"Audit verification receipt {rc['receipt_id']} on "
                        f"{rc['field_name']}: {rc['result']}"
                    ),
                    "on_chain_proof": rc["computed_root"],
                    "timestamp": rc["verified_at"],
                }
            )

    elif user.role == "factory":
        scope_summary = (
            "Authorized factory slice: your own document commitments, monthly "
            "period seals, issued field grants, buyer requests, and verification receipts."
        )
        records = scoped_records(user)
        records_by_id = {r["record_id"]: r for r in records}

        for r in records:
            items.append(
                {
                    "kind": "commitment",
                    "id": r["record_id"],
                    "period": r["period"],
                    "site": r["site"],
                    "record_type": r["record_type"],
                    "summary": (
                        f"Committed {r['record_type'].replace('_', ' ')} "
                        f"({r['row_count']} rows; vault body private)"
                    ),
                    "on_chain_proof": r["merkle_root"],
                    "timestamp": r["committed_at"],
                }
            )
        seals = _safe_query(DOCUMENT_CHANNEL, "doccustody", "list_seals", {}, user.role) or []
        for s in seals:
            if s["owner_msp"] != user.msp_id:
                continue
            items.append(
                {
                    "kind": "seal",
                    "id": s["bucket"],
                    "period": s["period"],
                    "site": s["site"],
                    "record_type": s["record_type"],
                    "summary": (
                        f"Monthly period seal ({s['status']}): {s['record_count']} records, "
                        f"{len(s.get('amendments', []))} amendments"
                    ),
                    "on_chain_proof": s.get("records_root") or s.get("seal_root") or "",
                    "timestamp": s.get("sealed_at", ""),
                }
            )
        grants = _safe_query(
            DOCUMENT_CHANNEL, "doccustody", "list_grants", {"owner_msp": user.msp_id}, user.role
        ) or []
        for g in grants:
            rec = records_by_id.get(g["record_id"])
            items.append(
                {
                    "kind": "grant",
                    "id": g["grant_id"],
                    "period": rec["period"] if rec else None,
                    "site": rec["site"] if rec else None,
                    "record_type": rec["record_type"] if rec else None,
                    "summary": (
                        f"Field grant ({g['status']}): {g['field_name']} to "
                        f"{g['requester_msp'].replace('MSP', '')} ({g['purpose_code']})"
                    ),
                    "on_chain_proof": rec["merkle_root"] if rec else g["record_id"],
                    "timestamp": g.get("granted_at", ""),
                }
            )
        reqs = (
            db.query(BuyerRequest)
            .filter(BuyerRequest.supplier_msp == user.msp_id)
            .all()
        )
        for req in reqs:
            items.append(
                {
                    "kind": "request",
                    "id": req.id,
                    "period": req.period,
                    "site": None,
                    "record_type": req.record_type,
                    "summary": (
                        f"Buyer request ({req.status}): "
                        f"{req.requester_msp.replace('MSP', '')} requested "
                        f"{req.field_name} ({req.purpose_code})"
                    ),
                    "on_chain_proof": req.grant_id or "off-chain-pending",
                    "timestamp": req.requested_at,
                }
            )
        receipts = _safe_query(DOCUMENT_CHANNEL, "doccustody", "list_receipts", {}, user.role) or []
        for rc in receipts:
            rec = records_by_id.get(rc["record_id"])
            if rec is None:
                continue
            items.append(
                {
                    "kind": "receipt",
                    "id": rc["receipt_id"],
                    "period": rec["period"],
                    "site": rec["site"],
                    "record_type": rec["record_type"],
                    "summary": (
                        f"{rc['verifier_msp'].replace('MSP', '')} verified "
                        f"{rc['field_name']}: {rc['result']}"
                    ),
                    "on_chain_proof": rc["computed_root"],
                    "timestamp": rc["verified_at"],
                }
            )

    else:  # consortium
        scope_summary = (
            "Consortium governance slice: governance proposals, Continuity Gate AI "
            "model promotions, RSA accumulator & VDF epochs, and MSP member directory."
        )
        for p in db.query(Proposal).all():
            items.append(
                {
                    "kind": "governance",
                    "id": p.id,
                    "period": None,
                    "site": None,
                    "record_type": None,
                    "summary": (
                        f"{p.kind.replace('_', ' ').title()}: {p.title} "
                        f"({p.status}, {len(p.endorsers)}/{p.required} endorsements)"
                    ),
                    "on_chain_proof": p.executed_tx or f"proposal:{p.id}:{p.status}",
                    "timestamp": p.opened_at,
                }
            )
        models = _safe_query(MODEL_CHANNEL, "fedmodel", "list_models", {}, user.role) or []
        for m in models:
            items.append(
                {
                    "kind": "governance",
                    "id": m["model_id"],
                    "period": None,
                    "site": None,
                    "record_type": None,
                    "summary": (
                        f"Continuity Gate {m['model_id']} ({m['status']}) "
                        f"on {m.get('new_task', 'shared tasks')}"
                    ),
                    "on_chain_proof": m.get("candidate_hash", ""),
                    "timestamp": m.get("decided_at", ""),
                }
            )
        epochs = _safe_query(DOCUMENT_CHANNEL, "anchor", "list_digests", {}, user.role) or []
        for ep in epochs:
            beacon_state = "VDF beacon verified" if ep.get("beacon") else "VDF beacon pending"
            items.append(
                {
                    "kind": "epoch",
                    "id": f"epoch-{ep['epoch']}",
                    "period": None,
                    "site": None,
                    "record_type": None,
                    "summary": (
                        f"Accumulator epoch {ep['epoch']}: {ep.get('element_count', 0)} elements "
                        f"(cumulative {ep.get('size', 0)}; {beacon_state})"
                    ),
                    "on_chain_proof": ep.get("digest", ""),
                    "timestamp": ep.get("sealed_at", ""),
                }
            )
        members = _safe_query(MODEL_CHANNEL, "membership", "list_members", {}, user.role) or []
        for mem in members:
            items.append(
                {
                    "kind": "governance",
                    "id": f"member:{mem['msp_id']}",
                    "period": None,
                    "site": None,
                    "record_type": None,
                    "summary": (
                        f"Member {mem['name']} ({mem['msp_id']}, {mem['kind']}, "
                        f"{mem['status']})"
                    ),
                    "on_chain_proof": mem.get("proposal_id") or "founding-charter",
                    "timestamp": mem.get("admitted_at", ""),
                }
            )

    # Deterministic newest-first ordering so page 1 immediately surfaces recent
    # epochs, seals, receipts, and governance events alongside commitments.
    items.sort(key=lambda item: (item["timestamp"] or "", item["kind"], item["id"]), reverse=True)
    numbered = [{**item, "seq": idx} for idx, item in enumerate(items, start=1)]

    return {
        "role": user.role,
        "msp_id": user.msp_id,
        "org": user.org,
        "scope_summary": scope_summary,
        "integrity_anchor": _integrity_anchor(user),
        "items": numbered,
    }


# --------------------------------------------------------------------------
# 1. GET /api/enterprise/architecture
# --------------------------------------------------------------------------
@router.get("/architecture")
def enterprise_architecture(
    user: CurrentUser,
    db: Session = Depends(get_session),
) -> dict[str, Any]:
    """
    Live Centralized Factory Vault vs. Decentralized Blockchain split,
    enterprise security posture, and 5-role Stakeholder Access Matrix.
    """
    require_capability(user, "read_sync")

    doc_count = db.query(StoredDocument).count()
    req_count = db.query(BuyerRequest).count()
    review_count = db.query(ReviewConfirmation).count()
    attestation_count = db.query(Attestation).count()
    audit_count = db.query(AuditEvent).count()

    records = _safe_query(DOCUMENT_CHANNEL, "doccustody", "list_records", {}, "consortium") or []
    seals = _safe_query(DOCUMENT_CHANNEL, "doccustody", "list_seals", {}, "consortium") or []
    grants = _safe_query(DOCUMENT_CHANNEL, "doccustody", "list_grants", {}, "consortium") or []
    receipts = _safe_query(DOCUMENT_CHANNEL, "doccustody", "list_receipts", {}, "consortium") or []
    epochs = _safe_query(DOCUMENT_CHANNEL, "anchor", "list_digests", {}, "consortium") or []
    models = _safe_query(MODEL_CHANNEL, "fedmodel", "list_models", {}, "consortium") or []
    seed_round_count = len(_seed_rounds())

    enc_enabled = security.encryption_enabled()
    totp_is_enforced = security.totp_enforced()

    return {
        "centralized_plane": {
            "name": "Factory Private Vault (Off-Chain)",
            "storage_engine": "SQLite / PostgreSQL + Optional AES-Fernet Field Envelope",
            "encryption_at_rest": enc_enabled,
            "erasable_for_privacy": True,
            "stored_entities": [
                {
                    "entity": "Raw Document Rows & Worker PII",
                    "location": "documents.rows",
                    "count": doc_count,
                    "reason": "Speed, GDPR/labor privacy, zero competitor leakage",
                },
                {
                    "entity": "Per-Row Cryptographic Salts",
                    "location": "documents.salts",
                    "count": doc_count,
                    "reason": "Selective single-column Merkle disclosure",
                },
                {
                    "entity": "Buyer Narrow-Scope Requests",
                    "location": "buyer_requests",
                    "count": req_count,
                    "reason": "Commercial negotiation workflow before grant",
                },
                {
                    "entity": "Signed Review Confirmations & Attestations",
                    "location": "review_confirmations / attestations",
                    "count": review_count + attestation_count,
                    "reason": "Contains named human reviewers; erasable",
                },
                {
                    "entity": "Security & Access Audit Log",
                    "location": "audit_events",
                    "count": audit_count,
                    "reason": "High-frequency operational security telemetry",
                },
            ],
        },
        "decentralized_plane": {
            "name": "Permissioned Consortium Blockchain (On-Chain)",
            "consensus_and_identity": "Execute-Order-Validate · X.509 RSA-3072 MSP Identities",
            "block_persistence": "SQLite Block & WorldState Store (Configurable)",
            "anchored_entities": [
                {
                    "entity": "Document Commitments (Merkle Roots)",
                    "chaincode": "doccustody",
                    "count": len(records),
                    "guarantee": "Proves no row was altered after filing",
                },
                {
                    "entity": "Monthly Period Seals & Amendment Counts",
                    "chaincode": "doccustody",
                    "count": len(seals),
                    "guarantee": "Proves zero records were withheld from a closed month",
                },
                {
                    "entity": "Field-Level Access Grants & Revocations",
                    "chaincode": "doccustody",
                    "count": len(grants),
                    "guarantee": "Non-repudiable disclosure permission with expiry",
                },
                {
                    "entity": "Verification Receipts",
                    "chaincode": "doccustody",
                    "count": len(receipts),
                    "guarantee": "Immutable record of who verified which figure",
                },
                {
                    "entity": "Commit-Reveal Witness Assignments",
                    "chaincode": "doccustody",
                    "count": seed_round_count,
                    "guarantee": "Unpredictable 2nd-party counter-signature selection",
                },
                {
                    "entity": "RSA Accumulator & VDF Delay Epochs",
                    "chaincode": "anchor",
                    "count": len(epochs),
                    "guarantee": "O(1) batch proof, non-membership proof, anti-backdating",
                },
                {
                    "entity": "Continuity-Gated AI Model Promotions",
                    "chaincode": "fedmodel",
                    "count": len(models),
                    "guarantee": "Multi-org signed bound against catastrophic forgetting",
                },
            ],
        },
        "security_posture": {
            "mfa_mode": security.mfa_mode(),
            "totp_enforced": totp_is_enforced,
            "field_encryption_enabled": enc_enabled,
            "ledger_persistence_mode": _persistence_label(),
            "capability_rbac_roles": len(CAPABILITIES),
            "audit_chain_ok": audit.audit_chain_ok(db),
        },
        "stakeholder_matrix": STAKEHOLDER_MATRIX,
    }


# --------------------------------------------------------------------------
# 2. GET /api/enterprise/sync/slice
# --------------------------------------------------------------------------
@router.get("/sync/slice")
def sync_slice(
    user: CurrentUser,
    cursor: int = Query(0, ge=0),
    limit: int = Query(25, ge=1, le=200),
    db: Session = Depends(get_session),
) -> dict[str, Any]:
    """
    Cursor-paginated Stakeholder Delta Sync feed strictly scoped to the
    caller's role and MSP.
    """
    require_capability(user, "read_sync")
    full = _build_sync_slice(user, db)
    all_items = full["items"]
    total = len(all_items)
    page = all_items[cursor : cursor + limit]
    next_cursor = (cursor + len(page)) if (cursor + len(page) < total) else None

    audit.record_event(
        db,
        actor_role=user.role,
        actor_msp=user.msp_id,
        action="sync.slice",
        resource_kind="sync_slice",
        resource_id=f"role:{user.role}",
        outcome="allowed",
        detail=f"cursor={cursor} limit={limit} returned={len(page)} total={total}",
    )

    return {
        "role": full["role"],
        "msp_id": full["msp_id"],
        "org": full["org"],
        "scope_summary": full["scope_summary"],
        "cursor": cursor,
        "next_cursor": next_cursor,
        "total_events": total,
        "integrity_anchor": full["integrity_anchor"],
        "items": page,
    }


# --------------------------------------------------------------------------
# 3. GET /api/enterprise/sync/export
# --------------------------------------------------------------------------
@router.get("/sync/export")
def sync_export(
    user: CurrentUser,
    db: Session = Depends(get_session),
) -> JSONResponse:
    """
    Downloadable SHA-256-stamped JSON Stakeholder Sync & Compliance Passport
    strictly scoped to the caller's role.
    """
    require_capability(user, "read_sync")
    full = _build_sync_slice(user, db)
    all_items = full["items"]

    body_for_hash = {
        "schema_version": "breadcrumbs-sync-passport-v1",
        "exported_at": _now(),
        "stakeholder": {
            "role": user.role,
            "msp_id": user.msp_id,
            "org": user.org,
            "person": user.person,
            "label": user.label,
        },
        "scope_summary": full["scope_summary"],
        "integrity_anchor": full["integrity_anchor"],
        "item_count": len(all_items),
        "items": all_items,
    }
    canonical = json.dumps(body_for_hash, sort_keys=True, separators=(",", ":")).encode("utf-8")
    bundle_sha256 = hashlib.sha256(canonical).hexdigest()

    passport = {
        **body_for_hash,
        "bundle_sha256": bundle_sha256,
        "verification_note": (
            "Compute SHA-256 over canonical JSON (sort_keys=True, compact separators) "
            "of this document excluding 'bundle_sha256' and 'verification_note' to "
            "verify that no item was altered after export."
        ),
    }

    audit.record_event(
        db,
        actor_role=user.role,
        actor_msp=user.msp_id,
        action="sync.export",
        resource_kind="sync_export",
        resource_id=f"role:{user.role}",
        outcome="allowed",
        detail=f"sha256={bundle_sha256[:16]} items={len(all_items)}",
    )

    return JSONResponse(
        content=passport,
        headers={
            "Content-Disposition": (
                f'attachment; filename="breadcrumbs-sync-passport-{user.role}.json"'
            ),
            "X-Breadcrumbs-Bundle-SHA256": bundle_sha256,
        },
    )


# --------------------------------------------------------------------------
# 4. GET /api/enterprise/templates & /templates/{record_type}
# --------------------------------------------------------------------------
@router.get("/templates")
def list_templates(user: CurrentUser) -> dict[str, Any]:
    """
    Ready-to-use CSV templates, column descriptions, and ERP mapping notes for
    all enterprise RMG & textile compliance register schemas.
    """
    require_capability(user, "read_sync")
    return {
        "count": len(_TEMPLATE_LIST),
        "supported_record_types": [t["record_type"] for t in _TEMPLATE_LIST],
        "templates": _TEMPLATE_LIST,
    }


@router.get("/templates/{record_type}")
def get_template(
    record_type: str,
    user: CurrentUser,
    format: str = Query("json", pattern="^(json|csv)$"),
) -> Any:
    """
    Fetch one compliance CSV template in JSON metadata form (`format=json`) or
    as a directly downloadable `.csv` file (`format=csv`).
    """
    require_capability(user, "read_sync")
    template = TEMPLATES_BY_TYPE.get(record_type)
    if template is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            {
                "code": "UNKNOWN_TEMPLATE",
                "message": (
                    f"No template for record type '{record_type}'. "
                    f"Available: {', '.join(TEMPLATES_BY_TYPE)}."
                ),
            },
        )
    if format == "csv":
        return PlainTextResponse(
            content=template["sample_csv"],
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="{template["filename"]}"',
            },
        )
    return template


# --------------------------------------------------------------------------
# 5. GET /api/enterprise/readiness
# --------------------------------------------------------------------------
@router.get("/readiness")
def enterprise_readiness(
    user: CurrentUser,
    db: Session = Depends(get_session),
) -> dict[str, Any]:
    """
    Operational & compliance readiness metrics: period sealing rate, witness
    coverage, CPU detector status, chaincode schema readiness, and EU DPP /
    LEED Platinum compliance checklist. Strictly scoped so regulator receives
    aggregate non-factory-identifying totals only.
    """
    require_capability(user, "read_sync")

    all_records = _safe_query(
        DOCUMENT_CHANNEL, "doccustody", "list_records", {}, "consortium"
    ) or []
    all_seals = _safe_query(
        DOCUMENT_CHANNEL, "doccustody", "list_seals", {}, "consortium"
    ) or []

    if user.role == "buyer":
        scope_label = "granted_buyer"
        scope_records = scoped_records(user)
        allowed_buckets = visible_buckets(user) or set()
        scope_seals = [s for s in all_seals if s["bucket"] in allowed_buckets]
        scope_buckets = {r["bucket"] for r in scope_records} | {s["bucket"] for s in scope_seals}
    elif user.role == "factory":
        scope_label = "factory_org"
        scope_records = [r for r in all_records if r["owner_msp"] == user.msp_id]
        scope_seals = [s for s in all_seals if s["owner_msp"] == user.msp_id]
        scope_buckets = {r["bucket"] for r in scope_records} | {s["bucket"] for s in scope_seals}
    elif user.role == "regulator":
        scope_label = "aggregate_observer"
        scope_records = all_records
        scope_seals = all_seals
        scope_buckets = {r["bucket"] for r in all_records} | {s["bucket"] for s in all_seals}
    elif user.role == "auditor":
        scope_label = "channel_audit"
        scope_records = all_records
        scope_seals = all_seals
        scope_buckets = {r["bucket"] for r in all_records} | {s["bucket"] for s in all_seals}
    else:
        scope_label = "consortium_wide"
        scope_records = all_records
        scope_seals = all_seals
        scope_buckets = {r["bucket"] for r in all_records} | {s["bucket"] for s in all_seals}

    sealed_count = sum(1 for s in scope_seals if s.get("status") == "sealed")
    reopened_count = sum(1 for s in scope_seals if s.get("status") == "reopened")
    sealed_bucket_keys = {s["bucket"] for s in scope_seals}
    open_count = len(scope_buckets - sealed_bucket_keys)
    total_periods = len(scope_buckets)
    sealing_rate_pct = (
        round(100.0 * sealed_count / total_periods, 1) if total_periods else 0.0
    )

    witnessed_records = sum(1 for r in scope_records if r.get("witnesses"))
    total_records = len(scope_records)
    witness_coverage_pct = (
        round(100.0 * witnessed_records / total_records, 1) if total_records else 0.0
    )
    seed_rounds = _seed_rounds()
    witness_rule_in_force = any(rnd.get("status") == "closed" for rnd in seed_rounds)

    det = detector.status()
    det_summary = {
        "trained": bool(det.get("trained")),
        "arm": det.get("arm"),
        "parameters": det.get("parameters"),
        "weights_bytes": det.get("weights_bytes"),
        "roc_auc": (det.get("measured") or {}).get("roc_auc") if det.get("trained") else None,
        "cpu_only": True,
    }

    valid_types = sorted(DOCCUSTODY_VALID_TYPES)
    prod_supported = "production_output" in valid_types
    esg_supported = "esg_utility_log" in valid_types

    anchor_state = _safe_query(DOCUMENT_CHANNEL, "anchor", "get_state", {}, "consortium")
    anchor_group = _safe_query(DOCUMENT_CHANNEL, "anchor", "get_group", {}, "consortium")
    anchor_digests = _safe_query(DOCUMENT_CHANNEL, "anchor", "list_digests", {}, "consortium") or []
    beacons_published = sum(1 for d in anchor_digests if d.get("beacon"))
    modulus_bits = None
    if anchor_group and isinstance(anchor_group.get("params"), dict):
        params = anchor_group["params"]
        if isinstance(params.get("modulus_bits"), int):
            modulus_bits = params["modulus_bits"]
        else:
            n_hex = params.get("modulus_hex") or params.get("n_hex")
            if isinstance(n_hex, str) and n_hex:
                modulus_bits = int(n_hex, 16).bit_length()

    chain_ok = audit.audit_chain_ok(db)
    enc_enabled = security.encryption_enabled()
    totp_is_enforced = security.totp_enforced()

    checklist = [
        {
            "id": "anti-withholding-seals",
            "framework": "Anti-Withholding Completeness (Period Seals)",
            "control": "Monthly period seals locking committed register counts",
            "status": (
                "ready"
                if total_periods > 0 and sealing_rate_pct >= 80.0 and reopened_count == 0
                else "partial"
                if sealed_count > 0
                else "action_needed"
            ),
            "evidence": (
                f"{sealed_count} of {total_periods} periods sealed "
                f"({sealing_rate_pct}%); {open_count} open, {reopened_count} reopened"
            ),
        },
        {
            "id": "witness-counter-signatures",
            "framework": "Two-Party Capture Integrity (Assigned Witnesses)",
            "control": "Commit-reveal random witness assignment & counter-signatures",
            "status": (
                "ready"
                if witness_rule_in_force and witnessed_records > 0
                else "partial"
                if witness_rule_in_force
                else "action_needed"
            ),
            "evidence": (
                f"Witness rule {'active' if witness_rule_in_force else 'inactive'}; "
                f"{witnessed_records} of {total_records} records carry witness signatures "
                f"({witness_coverage_pct}%)"
            ),
        },
        {
            "id": "eu-dpp-passport",
            "framework": "EU ESPR / Digital Product Passport (2027-2028)",
            "control": "O(1) RSA accumulator epochs, VDF beacons, and signed JSON Sync Passport",
            "status": (
                "ready"
                if anchor_state is not None and beacons_published > 0 and prod_supported
                else "partial"
                if anchor_state is not None
                else "action_needed"
            ),
            "evidence": (
                f"Epoch {anchor_state['epoch'] if anchor_state else 0} anchored with "
                f"{beacons_published} VDF beacon(s); production_output schema "
                f"{'enabled' if prod_supported else 'pending chaincode rollout'}"
            ),
        },
        {
            "id": "leed-esg-logging",
            "framework": "LEED Platinum & ZDHC Chemical / Utility Proof",
            "control": "Continuous ESG utility/solar & ZDHC chemical mass-balance templates",
            "status": "ready" if esg_supported else "partial",
            "evidence": (
                f"7 CSV onboarding templates active; esg_utility_log chaincode schema "
                f"{'enabled' if esg_supported else 'ready via template (pending chaincode upgrade)'}"
            ),
        },
        {
            "id": "privacy-erasure-vault",
            "framework": "GDPR & Bangladesh PDPA 2026 Data Residency / Erasure",
            "control": "Off-chain Factory Private Vault with AES-Fernet field envelope encryption",
            "status": "ready" if enc_enabled else "partial",
            "evidence": (
                "AES-Fernet envelope encryption active at rest (crypto-shredding enabled)"
                if enc_enabled
                else (
                    "Off-chain Vault separates worker PII from ledger; set "
                    "BREADCRUMBS_FIELD_ENCRYPTION_KEY for production AES-Fernet encryption"
                )
            ),
        },
        {
            "id": "enterprise-mfa-audit",
            "framework": "Enterprise Access Control & Tamper-Evident Audit Chain",
            "control": "5-role capability RBAC, RFC-6238 TOTP MFA, hash-chained audit_events",
            "status": (
                "action_needed"
                if not chain_ok
                else "ready"
                if totp_is_enforced
                else "partial"
            ),
            "evidence": (
                f"Audit hash chain {'verified intact' if chain_ok else 'BROKEN'}; "
                f"MFA mode: {security.mfa_mode()}"
            ),
        },
    ]

    score_map = {"ready": 1.0, "partial": 0.6, "action_needed": 0.0}
    readiness_score_pct = round(
        100.0 * sum(score_map[item["status"]] for item in checklist) / len(checklist),
        1,
    )

    return {
        "role": user.role,
        "scope": scope_label,
        "readiness_score_pct": readiness_score_pct,
        "period_sealing": {
            "total_periods": total_periods,
            "sealed_periods": sealed_count,
            "reopened_periods": reopened_count,
            "open_periods": open_count,
            "sealing_rate_pct": sealing_rate_pct,
        },
        "witness_coverage": {
            "rule_in_force": witness_rule_in_force,
            "witnessed_records": witnessed_records,
            "total_records": total_records,
            "coverage_pct": witness_coverage_pct,
        },
        "detector": det_summary,
        "schema_readiness": {
            "chaincode_valid_types": valid_types,
            "template_types": [t["record_type"] for t in _TEMPLATE_LIST],
            "production_output_supported": prod_supported,
            "esg_utility_log_supported": esg_supported,
        },
        "anchor_readiness": {
            "installed": anchor_state is not None,
            "epoch": int(anchor_state["epoch"]) if anchor_state else 0,
            "modulus_bits": modulus_bits,
            "vdf_beacons_published": beacons_published,
        },
        "security": {
            "audit_chain_ok": chain_ok,
            "field_encryption_enabled": enc_enabled,
            "totp_enforced": totp_is_enforced,
            "mfa_mode": security.mfa_mode(),
        },
        "checklist": checklist,
    }


# --------------------------------------------------------------------------
# 6. GET /api/enterprise/audit-log
# --------------------------------------------------------------------------
@router.get("/audit-log")
def enterprise_audit_log(
    user: CurrentUser,
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_session),
) -> dict[str, Any]:
    """
    Role-scoped tamper-evident operational audit log with live hash-chain
    verification (`chain_ok`). Available to factory, auditor, consortium,
    and regulator (not buyer).
    """
    require_capability(user, "read_audit")
    chain_ok, chain_detail, total_events = audit.verify_audit_chain(db)
    events = audit.list_scoped_events(db, user, limit=limit)
    return {
        "role": user.role,
        "msp_id": user.msp_id,
        "chain_ok": chain_ok,
        "chain_detail": chain_detail,
        "total_chain_events": total_events,
        "returned_events": len(events),
        "events": events,
    }
