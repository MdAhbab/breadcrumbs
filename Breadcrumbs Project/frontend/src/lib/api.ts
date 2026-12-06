/*
 * The API client, and the only place the frontend knows a network exists.
 *
 * Every interface below is the shape the backend actually returns, checked
 * against live responses rather than transcribed from a design. Where a field
 * can be null the type says so — `uptime_pct: number | null` is not defensive
 * programming, it is the API reporting that this prototype does not measure
 * uptime, and a screen that types it as `number` will quietly render a zero
 * instead of saying "not measured".
 *
 * There are no fixtures here. The previous version of this app shipped its
 * whole world as literals in `data.ts`, which meant every screen was a drawing
 * of a system rather than a view of one.
 */

const BASE: string = (import.meta.env.VITE_API_URL as string | undefined)
  ?? 'http://localhost:8000';

const TOKEN_KEY = 'breadcrumbs.token';
const ROLE_KEY = 'breadcrumbs.role';

/* -- credentials ---------------------------------------------------------- */
/*
 * Held here rather than in the React tree so a plain `api()` call from an event
 * handler carries the session without threading a token through every prop.
 */
function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    // Private window, or site data blocked. Not an error — just no session.
    return null;
  }
}

let token: string | null = readStored(TOKEN_KEY);

export function setCredentials(nextToken: string, roleId: string): void {
  token = nextToken;
  try {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(ROLE_KEY, roleId);
  } catch {
    /* the session lives for this page only */
  }
}

export function clearCredentials(): void {
  token = null;
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
  } catch {
    /* nothing to do */
  }
}

export const storedRole = (): string | null => readStored(ROLE_KEY);
export const hasToken = (): boolean => token !== null;

/* -- transport ------------------------------------------------------------ */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** True when the caller is signed in but not entitled — a scoping refusal. */
  get denied(): boolean {
    return this.status === 403;
  }

  get missing(): boolean {
    return this.status === 404;
  }
}

/**
 * Pull the contract's own sentence out of whatever envelope it arrived in.
 *
 * FastAPI wraps `HTTPException` detail, the chaincode handler returns a bare
 * `{code, message}`, and a validation error returns a list. The interface shows
 * the reason — "grant covers net_pay_bdt, not national_id" tells a user what to
 * do and "400 Bad Request" does not — so it is worth unwrapping all three.
 */
function readError(status: number, body: unknown): ApiError {
  const seen = body as Record<string, unknown> | null;
  const detail = seen?.detail ?? seen;

  if (typeof detail === 'string') return new ApiError(status, detail);
  if (Array.isArray(detail)) {
    const first = detail[0] as { msg?: string } | undefined;
    return new ApiError(status, first?.msg ?? 'the request was not accepted');
  }
  if (detail && typeof detail === 'object') {
    const d = detail as { message?: string; code?: string };
    if (d.message) return new ApiError(status, d.message, d.code);
  }
  return new ApiError(status, `request failed (${status})`);
}

let onUnauthorized: (() => void) | null = null;

/** Called when a token is rejected, so the session layer can sign out once. */
export function setUnauthorizedHandler(fn: () => void): void {
  onUnauthorized = fn;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    // A network failure is a different problem from a refusal, and the screens
    // say so: one means the API is not running, the other means you may not.
    throw new ApiError(
      0,
      `Cannot reach the Breadcrumbs API at ${BASE}. Start it with: `
      + 'uvicorn app.main:app --port 8000',
      'NO_BACKEND',
    );
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  const body: unknown = text ? JSON.parse(text) : null;

  if (!response.ok) {
    if (response.status === 401) {
      clearCredentials();
      onUnauthorized?.();
    }
    throw readError(response.status, body);
  }
  return body as T;
}

export const get = <T>(path: string): Promise<T> => request<T>(path);

export const post = <T>(path: string, body?: unknown): Promise<T> =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) });

/* -- domain types --------------------------------------------------------- */
export type RoleId = 'factory' | 'buyer' | 'auditor' | 'consortium' | 'regulator';

export interface RoleOption {
  role: RoleId;
  label: string;
  org: string;
  person: string;
  summary: string;
  landing: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  role: RoleId;
  org: string;
  person: string;
  landing: string;
}

export interface Principal {
  role: RoleId;
  msp_id: string;
  org: string;
  person: string;
  label: string;
  read_only: boolean;
}

export interface Attestation {
  witness_msp: string;
  check_code: CheckCode;
  attested_at: string;
  signature: string;
}

export interface LedgerRecord {
  record_id: string;
  owner_msp: string;
  merkle_root: string;
  record_type: string;
  period: string;
  site: string;
  row_count: number;
  bucket: string;
  schema_version: string;
  committed_at: string;
  committed_by: string;
  status: 'committed' | 'superseded';
  superseded_by: string | null;
  witnesses: string[];
  attestations: Attestation[];
}

export interface Receipt {
  receipt_id: string;
  grant_id: string;
  record_id: string;
  verifier_msp: string;
  field_name: string;
  result: 'match' | 'no_match';
  computed_root: string;
  verified_at: string;
}

/** A receipt with the record it names resolved, as `/api/receipts` returns it. */
export interface VerificationRow extends Receipt {
  record_type: string;
  period: string;
  site: string;
  owner_msp: string;
  /** Whether the root on the receipt still matches what the ledger holds now. */
  root_matches: boolean;
}

export interface RecordDetail {
  record: LedgerRecord;
  receipts: Receipt[];
  rows_held_off_chain: number;
}

/**
 * A redacted look at a document body.
 *
 * Every column is described whether or not its cells are readable, because the
 * shape of what is being withheld is the part worth showing. A cell the viewer
 * may not read is absent from `rows` — it is never sent and then hidden.
 */
export interface PreviewColumn {
  name: string;
  label: string;
  kind: 'identity' | 'open' | 'sensitive';
  visible: boolean;
  reason: string;
}

/** One column a buyer may ask a factory for, in words it can read. */
export interface RequestableField {
  name: string;
  label: string;
  kind: 'identity' | 'open' | 'sensitive';
  requestable: boolean;
}

export interface RecordPreview {
  record_id: string;
  record_type: string;
  access: 'owner' | 'auditor' | 'granted' | 'none';
  granted_fields: string[];
  columns: PreviewColumn[];
  rows: Record<string, unknown>[];
  total_rows: number;
  shown_rows: number;
  readable_columns: number;
  total_columns: number;
  /**
   * Always false, and worth carrying rather than assuming. Opening a file is a
   * read: no transaction is proposed and no receipt is written, so the ledger
   * cannot tell it happened. The screen says so next to the button that does
   * write one.
   */
  writes_to_ledger: boolean;
}

/**
 * One reviewer's confirmation that one document was reviewed.
 *
 * Its own reference, its own reviewer, and the receipts it rests on named
 * inside it — so it can be handed over on its own and still be followed back
 * to the ledger.
 */
export interface ReviewConfirmation {
  id: string;
  record_id: string;
  reviewer_msp: string;
  reviewer_name: string;
  reviewer_org: string;
  reviewer_role: RoleId;
  outcome: ReviewOutcome;
  outcome_note: string;
  statement: string;
  checks_cited: string[];
  merkle_root: string;
  signed_at: string;
}

export type ReviewOutcome = 'accepted' | 'qualified' | 'rejected';

export interface RecordReviews {
  record_id: string;
  reviews: ReviewConfirmation[];
  /** This organisation's own confirmation, if it has already signed one. */
  yours: ReviewConfirmation | null;
  /** Whether anybody at all has confirmed this document before. */
  reviewed_before: boolean;
  checks_you_ran: string[];
  may_confirm: boolean;
  /**
   * Whether a check is available on this document at all — that is, whether
   * this account holds a live permission on it. An auditor reads every
   * document on the network and can prove only what has been released to it,
   * so on most of them there is no check to run and the panel has to say so
   * rather than implying one was skipped.
   */
  may_check: boolean;
  /** The identity the API resolved from the token — the name that will sign. */
  you: { msp_id: string; name: string; org: string; role: RoleId; label: string };
}

export interface Grant {
  grant_id: string;
  record_id: string;
  owner_msp: string;
  requester_msp: string;
  purpose_code: string;
  field_name: string;
  granted_at: string;
  expires_at: string;
  status: 'active' | 'revoked' | 'expired' | 'pending';
  revoked_reason: string | null;
}

export interface Amendment {
  version: number;
  added: string[];
  reason: string;
  amended_at: string;
  amended_by: string;
  previous_count: number;
  previous_root: string;
}

export interface Reopening {
  at_version: number;
  reason: string;
  reopened_at: string;
  reopened_by: string;
  count_when_reopened: number;
  root_when_reopened: string;
}

export interface PeriodSeal {
  bucket: string;
  owner_msp: string;
  site: string;
  record_type: string;
  period: string;
  record_count: number;
  records_root: string;
  sealed_at: string;
  sealed_by: string;
  status: 'sealed' | 'reopened';
  version: number;
  amendments: Amendment[];
  reopenings?: Reopening[];
}

export interface Completeness {
  bucket: string;
  sealed: boolean;
  complete: boolean;
  status?: 'sealed' | 'reopened';
  sealed_count?: number;
  disclosed_count?: number;
  sealed_root?: string;
  computed_root?: string;
  amendment_count?: number;
  reason: string;
}

/**
 * What a witness can claim to have done, in increasing evidentiary weight.
 *
 * The ladder is the point. "Format only" and "physical presence" are both
 * attestations and they are not remotely the same evidence, so the weight is
 * carried here and drawn on screen rather than left for a reader to infer from
 * a snake_case string.
 */
export const CHECK_CODES = {
  format_only: {
    label: 'Format only',
    weight: 1,
    note: 'The counter-signer checked the file opens and the columns are right. It did not read any figure.',
  },
  sample_row_recompute: {
    label: 'Sample row recompute',
    weight: 2,
    note: 'The counter-signer added up some rows and matched them to the totals.',
  },
  source_system_readback: {
    label: 'Source system readback',
    weight: 3,
    note: 'The counter-signer read the same figures from the factory\u2019s own payroll system.',
  },
  physical_presence: {
    label: 'Physical presence',
    weight: 4,
    note: 'The counter-signer was on site when the document was made.',
  },
} as const;

export type CheckCode = keyof typeof CHECK_CODES;

export interface WitnessRequirement {
  in_force: boolean;
  required: boolean;
  round_id?: string;
  witnesses: string[];
  pool_size?: number;
  reason?: string;
  attestations: Attestation[];
  attested_by: string[];
  committed_at?: string;
  round_opened_at?: string;
  /** Committed before the consortium adopted the rule: nothing was required. */
  predates_rule?: boolean;
}

export interface AnchorState {
  installed: boolean;
  epoch?: number;
  size?: number;
  value_hex?: string;
  parameters_hash?: string;
  updated_at?: string;
  /** The delay work the consortium expects each epoch to carry. */
  minimum_iterations?: number;
  reason?: string;
}

export interface Beacon {
  input_hex: string;
  output_hex: string;
  iterations: number;
  published_at: string;
  published_by: string;
  proof: { kind: string; iterations: number; challenge_hex: string; proof_hex: string };
}

export interface Epoch {
  epoch: number;
  digest: string;
  accumulator_hex: string;
  previous_hex: string;
  element_count: number;
  size: number;
  parameters_hash: string;
  sealed_at: string;
  beacon?: Beacon;
}

export interface SeedRound {
  round_id: string;
  members: string[];
  sample_percent: number;
  quorum: number;
  status: string;
  opened_at: string;
  opened_by?: string;
  commitments?: Record<string, string>;
  shares?: Record<string, string | null>;
  seed?: string | null;
}

export interface Notification {
  id: string;
  audience_msp: string;
  kind: string;
  body: string;
  created_at: string;
  read: boolean;
}

export interface AnchorGroup {
  installed: boolean;
  params?: {
    modulus_hex: string;
    modulus_bits: number;
    generator_hex: string;
    suite: string;
    provenance: string;
  };
  transcript?: {
    dealer: string;
    contributors: string[];
    contribution_hashes: Record<string, string>;
    modulus_bits: number;
    parameters_hash: string;
    note: string;
  };
  reason?: string;
}

export interface VerificationCheck {
  id: 'ledger' | 'witness' | 'index';
  label: string;
  ok: boolean;
  detail: string;
  /** The same check said in words somebody outside cryptography can act on. */
  plain_label: string;
  plain_detail: string;
  /** Only the accumulator witness can be forged by a trapdoor holder. */
  forgeable_by_trapdoor: boolean;
}

export interface Verification {
  record_id: string;
  anchored: boolean;
  epoch: number | null;
  checks: VerificationCheck[];
  verified: boolean;
  reason: string;
  witness: Record<string, unknown> | null;
  note: string;
  plain_note: string;
}

export interface Absence {
  reference: string;
  provable: boolean;
  epoch: number | null;
  ledger_holds_record: boolean;
  never_committed: boolean;
  proof_ok: boolean;
  reason: string;
  witness: Record<string, unknown> | null;
  scope: string;
}

export interface PublicReceipt {
  receipt: Receipt;
  record: {
    record_id: string; record_type: string; period: string; site: string;
    owner_msp: string; row_count: number; committed_at: string; status: string;
  } | null;
  on_chain_root: string | null;
  root_matches: boolean;
  note: string;
}

export interface RowProof {
  verified: boolean;
  verdict: string;
  disclosed: { field_name: string; value: string | number };
  proof: {
    computed_root: string;
    on_chain_root: string;
    match: boolean;
    steps: { sibling: string; position: 'left' | 'right' }[];
    ladder: string[];
    rows_in_record: number;
    rows_disclosed: number;
  };
  receipt: Receipt;
  tx_id: string;
  block: number;
}

export interface GateTask {
  task_id: string;
  benchmark_hash: string;
  previous_bp: number;
  candidate_bp: number;
  change_bp: number;
  is_new_task: boolean;
  threshold_bp: number;
  pass: boolean;
  /**
   * The best this task has ever scored under a promoted model, and how far the
   * candidate sits below it.
   *
   * Both are null when nothing has been promoted on the task yet: there is no
   * history to have drifted from. That is a different statement from zero and
   * the interface has to render it differently, or a first-ever candidate looks
   * like one that exactly matched a record it was never measured against.
   *
   * `drift_from_best_bp` is negative when the candidate is *above* the record.
   */
  best_bp: number | null;
  drift_from_best_bp: number | null;
}

export interface DetectorStatus {
  trained: boolean;
  reason?: string;
  arm?: string;
  features?: number;
  parameters?: number;
  weights_bytes?: number;
  threshold?: number;
  false_positive_budget?: number;
  chosen_on?: string;
  measured?: {
    detection: number | null;
    false_positive: number | null;
    balanced_accuracy: number | null;
    roc_auc: number | null;
    seeds: number;
  };
  detection_by_kind?: Record<string, number | null>;
  blind_to?: { kind: string; detection: number | null; why: string };
  note?: string;
}

export interface Screening extends DetectorStatus {
  record_id: string;
  scored: boolean;
  score?: number;
  threshold?: number;
  flagged?: boolean;
  likely_kind?: string | null;
  per_class?: Record<string, number>;
  features_used?: number;
  verdict?: string;
  caveat?: string;
}

export interface HighWater {
  marks: Record<string, number | null>;
  note: string;
}

export interface ModelVersion {
  model_id: string;
  model_hash: string;
  parent_id: string;
  round_id: string;
  memory_bank_hash: string;
  contributors: string[];
  endorsers: string[];
  status: 'promoted' | 'rejected' | 'superseded';
  outcome_reason: string;
  per_task: GateTask[];
  decided_at: string;
}

export interface GateDecision {
  round_id: string;
  candidate_id: string;
  candidate_hash: string;
  parent_id: string;
  memory_bank_hash: string;
  contributors: string[];
  endorsers: string[];
  rejected_submissions: { endorser_msp: string; reason: string }[];
  parameters: {
    gamma_bp: number;
    tau_bp: number;
    k: number;
    delta_bp: number;
    /** The cumulative bound, against a task's best-ever score. */
    sigma_bp?: number;
  };
  decided_at: string;
  per_task: GateTask[];
  outcome: 'promote' | 'reject';
  /** 'OK' | 'REGRESSION' | 'CUMULATIVE_REGRESSION' | 'NO_GAIN' | … */
  reason_code: string;
  reason: string;
}

export interface TrainingRound {
  round_id: string;
  tasks: string[];
  contributors: string[];
  memory_bank_hash: string;
  opened_at: string;
  opened_by: string;
  status: string;
  decision?: 'promote' | 'reject';
}

export interface Benchmark {
  task_id: string;
  benchmark_hash: string;
  contributors: string[];
  size: number;
  committed_at: string;
  committed_by: string;
  revealed: boolean;
  revealed_at: string | null;
}

export interface MemoryBank {
  anchored_hashes: { round_id: string; memory_bank_hash: string }[];
  privacy_note: string;
  contains: string;
}

export interface Proposal {
  id: string;
  kind: 'new_member' | 'policy_change' | 'suspension';
  title: string;
  body: string;
  status: 'pending' | 'approved';
  required: number;
  endorsers: string[];
  opened_at: string;
  closes_at: string;
  endorsement_count: number;
  threshold_reached: boolean;
}

export interface Org {
  msp_id: string;
  name: string;
  kind: 'factory' | 'buyer' | 'auditor' | 'consortium' | 'regulator';
  kind_label: string;
  country: string;
  channels: string[];
  is_you: boolean;
  /*
   * Whether this organisation can be a party to a document at all. Every member
   * is on the model channel, so "is on the network" and "can hold a grant" are
   * different questions — and two dropdowns were asking the first while meaning
   * the second, offering counterparties that would be written into a grant they
   * could never read.
   */
  on_document_channel: boolean;
}

export interface ActivityEvent {
  at: string;
  kind: 'seal' | 'grant' | 'revoke' | 'verify' | 'request';
  text: string;
  function: string;
  chaincode: string;
  channel: string;
  block: number;
  tx_id: string;
  valid: boolean;
}

export interface QueueItem {
  grant_id: string;
  record_id: string;
  owner_msp: string;
  record_type: string;
  period: string;
  site: string;
  row_count: number;
  field_name: string;
  purpose_code: string;
  grant_status: string;
  state: 'queued' | 'passed' | 'failed' | 'revoked';
  receipt_id: string | null;
  verified_at: string | null;
}

export interface AuditQueue {
  items: QueueItem[];
  attestations: {
    id: string;
    claim_code: string;
    evidence_scope: string;
    statement: string;
    status: string;
    signed_at: string;
    auditor_name: string;
  }[];
}

export interface AccessRequest {
  id: string;
  requester_msp: string;
  supplier_msp: string;
  record_type: string;
  period: string;
  item_reference: string | null;
  purpose_code: string;
  field_name: string;
  expires_at: string;
  /** The factory's decision. What became of the grant it wrote is below. */
  status: 'pending' | 'granted' | 'declined';
  grant_id: string | null;
  requested_at: string;
  decline_reason: string | null;
  /** Set when this was asked for alongside others, in one action. */
  batch_id?: string | null;
  /*
   * Read off the ledger on every request rather than stored beside `status`.
   * A grant is revoked through an endpoint that has never heard of this row,
   * so a stored copy went stale the moment access was withdrawn — and the
   * screen that went stale was the buyer's, about its own access.
   */
  grant_status: Grant['status'] | null;
  grant_record_id: string | null;
  grant_revoked_reason: string | null;
}

export interface Incident {
  id: string;
  severity: 'minor' | 'major';
  summary: string;
  detail: string;
  opened_at: string;
  resolved_at: string | null;
  components: string[];
}

export interface Sla {
  points: {
    day: string;
    verifications: number;
    uptime_pct: number | null;
    avg_response_ms: number | null;
  }[];
  kpis: {
    total_verifications: number;
    days_observed: number;
    monthly_uptime_pct: number | null;
    uptime_target_pct: number;
    avg_response_ms: number | null;
    response_target_ms: number;
    rpo: string;
    rto: string;
  };
  unmeasured: { fields: string[]; reason: string };
  incidents: Incident[];
}

export interface Channel {
  channel: string;
  height: number;
  head_hash: string;
  integrity_ok: boolean;
  integrity_detail: string;
  members: string[];
}

export interface Block {
  number: number;
  block_hash: string;
  previous_hash: string;
  data_hash: string;
  timestamp: string;
  proposer: string;
  transaction_count: number;
  transactions: {
    tx_id: string;
    chaincode: string;
    function: string;
    submitter: string;
    endorsers: string[];
    validation: string;
    valid: boolean;
    reads: string[];
    writes: string[];
  }[];
}

export interface Provenance {
  corpus: 'present' | 'absent';
  note: string;
  seed?: number;
  scale?: string;
  anomaly_rate?: number;
  dirichlet_alpha?: number;
  periods?: string;
  total_documents?: number;
  sites?: string[];
  adversary_events?: number;
  manifest_sha256?: string;
  records_on_ledger?: number;
  excluded_by_schema?: number;
  excluded_reason?: string;
  seals?: number;
}

export interface About {
  provenance: Provenance;
  gate: { promoted: GateDecision | null; rejected: GateDecision | null };
  windows: { site: string; period: string; reason: string }[];
  limitations: string[];
  comparison: { columns: string[]; rows: { name: string; cells: boolean[] }[] };
}

export interface Health {
  status: string;
  channels: Channel[];
  ledger_integrity: boolean;
  provenance: Provenance;
  note: string;
}

export interface RegulatorOverview {
  read_only_notice: string;
  kpis: {
    active_factories: number;
    total_organisations: number;
    open_proposals: number;
    schema_versions_in_use: number;
  };
  governance_events: {
    kind: string; title: string; status: string; opened_at: string; org: string;
  }[];
  chain: Channel[];
}

/* -- enterprise hybrid architecture & stakeholder sync -------------------- */
export interface VaultEntity {
  entity: string;
  location: string;
  count: number;
  reason: string;
}

export interface AnchoredEntity {
  entity: string;
  chaincode: string;
  count: number;
  guarantee: string;
}

export interface SecurityPosture {
  mfa_mode: string;
  totp_enforced: boolean;
  field_encryption_enabled: boolean;
  ledger_persistence_mode: string;
  capability_rbac_roles: number;
  audit_chain_ok: boolean;
}

export interface StakeholderMatrixRow {
  role: RoleId;
  stakeholder: string;
  off_chain_access: string;
  on_chain_slice: string;
  sync_mode: string;
}

export interface EnterpriseArchitecture {
  centralized_plane: {
    name: string;
    storage_engine: string;
    encryption_at_rest: boolean;
    erasable_for_privacy: boolean;
    stored_entities: VaultEntity[];
  };
  decentralized_plane: {
    name: string;
    consensus_and_identity: string;
    block_persistence: string;
    anchored_entities: AnchoredEntity[];
  };
  security_posture: SecurityPosture;
  stakeholder_matrix: StakeholderMatrixRow[];
}

export interface SyncSliceItem {
  seq: number;
  kind: string;
  id: string;
  period?: string | null;
  site?: string | null;
  record_type?: string | null;
  summary: string;
  on_chain_proof: string;
  timestamp: string;
}

export interface EnterpriseSyncSlice {
  role: RoleId;
  msp_id: string;
  org: string;
  scope_summary: string;
  cursor: number;
  next_cursor: number | null;
  total_events: number;
  integrity_anchor: {
    channel: string;
    head_block: number;
    head_hash: string;
    accumulator_epoch?: number | null;
  };
  items: SyncSliceItem[];
}

export interface EnterpriseSyncPassport {
  schema_version?: string;
  passport_id?: string;
  role?: RoleId;
  msp_id?: string;
  org?: string;
  exported_at?: string;
  generated_at?: string;
  bundle_sha256?: string;
  sha256_digest?: string;
  digest_sha256?: string;
  passport_sha256?: string;
  item_count?: number;
  verification_note?: string;
  [key: string]: unknown;
}

export interface EnterpriseTemplateColumn {
  name: string;
  label: string;
  description: string;
  kind?: string;
}

export interface EnterpriseTemplate {
  record_type: string;
  label: string;
  category: string;
  description: string;
  erp_mapping: string;
  filename: string;
  columns: EnterpriseTemplateColumn[];
  sample_csv: string;
}

export interface ReadinessCheck {
  id: string;
  label: string;
  control: string;
  status: 'ready' | 'partial' | 'action_needed';
  ok: boolean;
  detail: string;
}

export interface EnterpriseReadiness {
  role: string;
  scope: string;
  org: string;
  scope_note: string;
  readiness_score_pct: number | null;
  sealed_periods: number | null;
  open_periods: number | null;
  reopened_periods: number | null;
  total_periods: number | null;
  sealing_rate_pct: number | null;
  total_records: number | null;
  witnessed_records: number | null;
  witness_rate_pct: number | null;
  detector_ready: boolean;
  ledger_integrity_ok: boolean;
  supported_schemas: string[];
  checklist: ReadinessCheck[];
  raw: Record<string, unknown>;
}

export interface AuditLogEntry {
  id: number | string;
  seq: number;
  actor_role: string;
  actor_msp: string;
  action: string;
  resource_kind: string;
  resource_id: string | null;
  outcome: string;
  detail: string | null;
  prev_hash: string;
  entry_hash: string;
  created_at: string;
}

export interface EnterpriseAuditLog {
  chain_ok: boolean;
  chain_detail: string;
  total: number;
  events: AuditLogEntry[];
}

function asNum(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function asStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function normalizeTemplate(raw: Record<string, unknown>): EnterpriseTemplate {
  const recordType = asStr(raw.record_type, 'payroll_register');
  const rawCols = Array.isArray(raw.columns) ? raw.columns : [];
  const columns: EnterpriseTemplateColumn[] = rawCols.map((c) => {
    if (typeof c === 'string') {
      return { name: c, label: c.replace(/_/g, ' '), description: '' };
    }
    const obj = (c ?? {}) as Record<string, unknown>;
    const name = asStr(obj.name, 'column');
    return {
      name,
      label: asStr(obj.label, name.replace(/_/g, ' ')),
      description: asStr(obj.description ?? obj.note ?? obj.type, ''),
      kind: typeof obj.kind === 'string' ? obj.kind : undefined,
    };
  });
  const csv = asStr(
    raw.sample_csv ?? raw.csv ?? raw.template_csv ?? raw.csv_content,
    columns.length > 0 ? `${columns.map((c) => c.name).join(',')}\n` : '',
  );
  return {
    record_type: recordType,
    label: asStr(raw.label ?? raw.title ?? raw.name, recordLabel(recordType)),
    category: asStr(raw.category, ''),
    description: asStr(raw.description ?? raw.summary, ''),
    erp_mapping: asStr(raw.erp_mapping_note ?? raw.erp_mapping ?? raw.erp_notes ?? raw.source_system, ''),
    filename: asStr(raw.filename, `breadcrumbs_template_${recordType}.csv`),
    columns,
    sample_csv: csv,
  };
}

function normalizeReadiness(raw: Record<string, unknown>): EnterpriseReadiness {
  const periodsObj = (raw.period_sealing ?? raw.periods ?? {}) as Record<string, unknown>;
  const witnessObj = (raw.witness_coverage ?? raw.witness ?? {}) as Record<string, unknown>;
  const detectorObj = (raw.detector ?? raw.anomaly_detector ?? {}) as Record<string, unknown>;
  const schemaObj = (raw.schema_readiness ?? raw.schemas ?? {}) as Record<string, unknown>;
  const securityObj = (raw.security ?? {}) as Record<string, unknown>;

  const sealed = asNum(raw.sealed_periods ?? periodsObj.sealed_periods ?? periodsObj.sealed);
  const open = asNum(raw.open_periods ?? periodsObj.open_periods ?? periodsObj.open);
  const reopened = asNum(raw.reopened_periods ?? periodsObj.reopened_periods ?? periodsObj.reopened);
  const totalPeriods = asNum(
    raw.total_periods ?? periodsObj.total_periods ?? periodsObj.total
    ?? (sealed !== null && open !== null ? sealed + open + (reopened ?? 0) : null),
  );
  const sealingRate = asNum(
    raw.sealing_rate_pct ?? raw.period_sealing_rate_pct ?? raw.period_sealing_rate
    ?? periodsObj.sealing_rate_pct ?? periodsObj.rate_pct
    ?? (sealed !== null && totalPeriods && totalPeriods > 0
      ? Math.round((sealed / totalPeriods) * 1000) / 10
      : null),
  );

  const totalRecords = asNum(
    raw.total_records ?? raw.committed_records ?? witnessObj.total_records ?? witnessObj.total,
  );
  const witnessed = asNum(
    raw.witnessed_records ?? witnessObj.witnessed_records ?? witnessObj.witnessed ?? witnessObj.attested,
  );
  const witnessRate = asNum(
    raw.witness_rate_pct ?? raw.witness_coverage_pct ?? witnessObj.coverage_pct ?? witnessObj.rate_pct
    ?? (witnessed !== null && totalRecords && totalRecords > 0
      ? Math.round((witnessed / totalRecords) * 1000) / 10
      : null),
  );

  const rawSchemas = Array.isArray(schemaObj.chaincode_valid_types)
    ? schemaObj.chaincode_valid_types
    : Array.isArray(raw.supported_schemas)
      ? raw.supported_schemas
      : Array.isArray(raw.valid_record_types)
        ? raw.valid_record_types
        : Array.isArray(schemaObj.supported_types)
          ? schemaObj.supported_types
          : Array.isArray(schemaObj.valid_types)
            ? schemaObj.valid_types
            : Object.keys(RECORD_LABEL);

  const rawChecks = Array.isArray(raw.checklist)
    ? raw.checklist
    : Array.isArray(raw.dpp_checklist)
      ? raw.dpp_checklist
      : Array.isArray(raw.compliance_checklist)
        ? raw.compliance_checklist
        : [];

  const checklist: ReadinessCheck[] = rawChecks.map((item, idx) => {
    const c = (item ?? {}) as Record<string, unknown>;
    const statusStr = asStr(c.status, '').toLowerCase();
    const normalizedStatus: ReadinessCheck['status'] =
      statusStr === 'ready' || statusStr === 'ok' || statusStr === 'pass' || statusStr === 'complete' || statusStr === 'active'
        ? 'ready'
        : statusStr === 'partial'
          ? 'partial'
          : typeof c.ok === 'boolean'
            ? (c.ok ? 'ready' : 'action_needed')
            : typeof c.ready === 'boolean'
              ? (c.ready ? 'ready' : 'action_needed')
              : 'action_needed';
    return {
      id: asStr(c.id ?? c.code, `chk-${idx}`),
      label: asStr(c.framework ?? c.label ?? c.item ?? c.title ?? c.requirement ?? c.check, `Check ${idx + 1}`),
      control: asStr(c.control, ''),
      status: normalizedStatus,
      ok: normalizedStatus === 'ready',
      detail: asStr(c.evidence ?? c.detail ?? c.note ?? c.description, ''),
    };
  });

  const detectorReady = typeof raw.detector_ready === 'boolean'
    ? raw.detector_ready
    : typeof raw.detector_trained === 'boolean'
      ? raw.detector_trained
      : typeof detectorObj.trained === 'boolean'
        ? detectorObj.trained
        : true;

  const ledgerOk = typeof raw.ledger_integrity_ok === 'boolean'
    ? raw.ledger_integrity_ok
    : typeof securityObj.audit_chain_ok === 'boolean'
      ? securityObj.audit_chain_ok
      : typeof raw.ledger_integrity === 'boolean'
        ? raw.ledger_integrity
        : typeof raw.chain_ok === 'boolean'
          ? raw.chain_ok
          : true;

  return {
    role: asStr(raw.role, ''),
    scope: asStr(raw.scope, ''),
    org: asStr(raw.org, ''),
    scope_note: asStr(raw.scope_note ?? raw.note ?? raw.summary, ''),
    readiness_score_pct: asNum(raw.readiness_score_pct),
    sealed_periods: sealed,
    open_periods: open,
    reopened_periods: reopened,
    total_periods: totalPeriods,
    sealing_rate_pct: sealingRate,
    total_records: totalRecords,
    witnessed_records: witnessed,
    witness_rate_pct: witnessRate,
    detector_ready: detectorReady,
    ledger_integrity_ok: ledgerOk,
    supported_schemas: rawSchemas.filter((s): s is string => typeof s === 'string'),
    checklist,
    raw,
  };
}

function normalizeAuditLog(raw: unknown): EnterpriseAuditLog {
  if (Array.isArray(raw)) {
    return {
      chain_ok: true,
      chain_detail: '',
      total: raw.length,
      events: raw as AuditLogEntry[],
    };
  }
  const obj = (raw ?? {}) as Record<string, unknown>;
  const list = (
    Array.isArray(obj.events) ? obj.events
      : Array.isArray(obj.items) ? obj.items
        : Array.isArray(obj.entries) ? obj.entries
          : []
  ) as AuditLogEntry[];
  const chainOk = typeof obj.audit_chain_ok === 'boolean'
    ? obj.audit_chain_ok
    : typeof obj.chain_ok === 'boolean'
      ? obj.chain_ok
      : typeof obj.chain_valid === 'boolean'
        ? obj.chain_valid
        : typeof obj.verified === 'boolean'
          ? obj.verified
          : true;
  return {
    chain_ok: chainOk,
    chain_detail: asStr(obj.chain_detail, ''),
    total: asNum(obj.total_chain_events ?? obj.total ?? obj.count) ?? list.length,
    events: list,
  };
}

/* -- endpoints ------------------------------------------------------------ */
export const api = {
  roles: () => get<RoleOption[]>('/api/auth/roles'),
  signIn: (role: string, code: string) =>
    post<TokenResponse>('/api/auth/verify', { role, code }),
  me: () => get<Principal>('/api/auth/me'),

  health: () => get<Health>('/api/health'),
  about: () => get<About>('/api/about'),
  orgs: () => get<Org[]>('/api/orgs'),
  activity: (limit = 40) => get<ActivityEvent[]>(`/api/activity?limit=${limit}`),

  records: () => get<LedgerRecord[]>('/api/records'),
  record: (id: string) => get<RecordDetail>(`/api/records/${encodeURIComponent(id)}`),
  recordFields: () => get<Record<string, RequestableField[]>>('/api/record-fields'),
  recordPreview: (id: string, limit = 8) =>
    get<RecordPreview>(`/api/records/${encodeURIComponent(id)}/preview?limit=${limit}`),
  /** Who has confirmed reading this document, and whether you are one of them. */
  recordReviews: (id: string) =>
    get<RecordReviews>(`/api/records/${encodeURIComponent(id)}/reviews`),
  /**
   * Confirm, individually, that this document was reviewed.
   *
   * The API refuses a second confirmation of the same document from the same
   * organisation — that is the same claim with a later date on it, not a second
   * review — and says which confirmation already stands.
   */
  confirmReview: (id: string, body: { outcome: ReviewOutcome; statement: string }) =>
    post<ReviewConfirmation>(`/api/records/${encodeURIComponent(id)}/reviews`, body),
  /** Every review confirmation this caller is a party to. */
  reviews: () => get<ReviewConfirmation[]>('/api/reviews'),
  commitRecord: (body: {
    record_id: string; record_type: string; period: string; site: string;
    schema_version: string; rows: Record<string, unknown>[];
  }) => post<{ record_id: string; merkle_root: string; row_count: number; tx_id: string; block: number }>(
    '/api/records', body,
  ),

  grants: () => get<Grant[]>('/api/grants'),
  /** Disclose one field of one record directly, with no request to answer. */
  grant: (body: {
    record_id: string; requester_msp: string; purpose_code: string;
    field_name: string; expires_at: string; grant_id?: string;
  }) => post<{ response: { grant_id: string; status: string }; tx_id: string; block: number }>(
    '/api/grants', body,
  ),
  revoke: (grantId: string, reason: string) =>
    post(`/api/grants/${encodeURIComponent(grantId)}/revoke?reason=${encodeURIComponent(reason)}`),

  receipt: (id: string) => get<PublicReceipt>(`/api/receipts/${encodeURIComponent(id)}`),
  /** Every verification this caller is a party to — as owner, or as verifier. */
  verifications: () => get<VerificationRow[]>('/api/receipts'),
  proveRow: (body: {
    grant_id: string; record_id: string; row_index: number;
    field_name: string; receipt_id: string;
  }) => post<RowProof>('/api/verify', body),

  seals: () => get<PeriodSeal[]>('/api/seals'),
  sealPeriod: (body: {
    site: string; record_type: string; period: string; record_ids: string[];
  }) => post<{ response: unknown; tx_id: string; block: number }>('/api/seals', body),
  reopenSeal: (bucket: string, reason: string) =>
    post(`/api/seals/${encodeURIComponent(bucket)}/reopen`, { reason }),
  amendSeal: (bucket: string, addedRecordIds: string[], reason: string) =>
    post<{
      response: {
        bucket: string;
        version: number;
        record_count: number;
        records_root: string;
        amendment_count: number;
      };
      tx_id: string;
      block: number;
    }>(`/api/seals/${encodeURIComponent(bucket)}/amend`,
      { added_record_ids: addedRecordIds, reason }),

  completeness: (body: {
    owner_msp: string; site: string; record_type: string; period: string;
    disclosed_record_ids: string[];
  }) => post<Completeness>('/api/completeness', body),

  plannedWitness: (recordId: string, recordType: string) =>
    get<WitnessRequirement>(
      `/api/witness/requirement?record_id=${encodeURIComponent(recordId)}`
      + `&record_type=${encodeURIComponent(recordType)}`,
    ),
  witnessRequirement: (recordId: string) =>
    get<WitnessRequirement>(`/api/records/${encodeURIComponent(recordId)}/witness-requirement`),

  anchorState: () => get<AnchorState>('/api/anchor/state'),
  anchorGroup: () => get<AnchorGroup>('/api/anchor/group'),
  epochs: () => get<Epoch[]>('/api/anchor/epochs'),
  verifyRecord: (recordId: string, merkleRoot?: string) =>
    post<Verification>(`/api/records/${encodeURIComponent(recordId)}/verify`,
      merkleRoot ? { merkle_root: merkleRoot } : {}),
  publishBeacon: (epoch: number, iterations: number) =>
    post<{
      response: { epoch: number; iterations: number; verified: boolean };
      tx_id: string;
      block: number;
    }>('/api/anchor/beacon', { epoch, iterations }),
  seedRound: (roundId: string) =>
    get<SeedRound>(`/api/seed-rounds/${encodeURIComponent(roundId)}`),
  notifications: () => get<Notification[]>('/api/notifications'),

  nonMembership: (reference: string) =>
    post<Absence>('/api/anchor/non-membership', { reference }),

  registry: () => get<ModelVersion[]>('/api/model/registry'),
  currentModel: () => get<ModelVersion | null>('/api/model/current'),
  rounds: () => get<TrainingRound[]>('/api/model/rounds'),
  benchmarks: () => get<Benchmark[]>('/api/model/benchmarks'),
  decision: (candidateId: string) =>
    get<GateDecision>(`/api/model/decisions/${encodeURIComponent(candidateId)}`),
  memoryBank: () => get<MemoryBank>('/api/model/memory-bank'),
  highWater: () => get<HighWater>('/api/model/high-water'),
  detector: () => get<DetectorStatus>('/api/model/detector'),
  screen: (recordId: string) =>
    post<Screening>(`/api/records/${encodeURIComponent(recordId)}/screen`),

  proposals: () => get<Proposal[]>('/api/governance/proposals'),
  endorse: (id: string) =>
    post<{ proposal_id: string; endorsements: number; required: number; status: string }>(
      `/api/governance/proposals/${encodeURIComponent(id)}/endorse`,
    ),

  requests: () => get<AccessRequest[]>('/api/requests'),
  /**
   * Ask a factory for one or more columns.
   *
   * `field_names` is a list because a buyer checking whether a wage is right
   * needs the basic, the overtime and the deductions to make sense of the net,
   * and sending three separate requests for that was a limit of the form rather
   * than of the rule underneath. Each column still becomes its own permission.
   */
  ask: (body: {
    supplier_msp: string; record_type: string; period: string;
    purpose_code: string; field_names: string[]; item_reference?: string | null;
    expires_at: string;
  }) => post<{
    ids: string[]; id: string; batch_id: string | null; status: string;
    skipped: string[]; live_already: string[];
  }>('/api/requests', body),
  answerRequest: (id: string, recordId: string) =>
    post<{ id: string; status: string; grant_id: string; reissued: boolean }>(
      `/api/requests/${encodeURIComponent(id)}/grant`, { record_id: recordId },
    ),
  /** Answer several requests against one record, in one action. */
  answerBatch: (ids: string[], recordId: string) =>
    post<{
      record_id: string;
      granted: { request_id: string; grant_id: string }[];
      failed: { request_id: string; message: string }[];
      summary: string;
    }>('/api/requests/grant-batch', { request_ids: ids, record_id: recordId }),
  declineRequest: (id: string, reason?: string) =>
    post<{ id: string; status: string; reason: string | null }>(
      `/api/requests/${encodeURIComponent(id)}/decline`, { reason },
    ),
  /** Put a declined request back in front of the factory. Off-chain, like the request. */
  reconsiderRequest: (id: string) =>
    post<{ id: string; status: string }>(
      `/api/requests/${encodeURIComponent(id)}/reconsider`,
    ),

  sla: () => get<Sla>('/api/ops/sla'),
  regulatorOverview: () => get<RegulatorOverview>('/api/regulator/overview'),
  auditQueue: () => get<AuditQueue>('/api/audit/queue'),
  attest: (body: { claim_code: string; evidence_scope: string; statement: string }) =>
    post<{ id: string; status: string; signed_at: string }>('/api/attestations', body),

  channels: () => get<Channel[]>('/api/ledger/channels'),
  blocks: (channel: string, limit = 25, offset = 0) =>
    get<Block[]>(`/api/ledger/blocks?channel=${encodeURIComponent(channel)}&limit=${limit}&offset=${offset}`),
  verifyChain: () => get<{ ok: boolean; channels: Channel[] }>('/api/ledger/verify'),

  /* -- enterprise hybrid architecture & stakeholder sync ------------------ */
  enterpriseArchitecture: () => get<EnterpriseArchitecture>('/api/enterprise/architecture'),
  enterpriseSyncSlice: (cursor = 0, limit = 25) =>
    get<EnterpriseSyncSlice>(`/api/enterprise/sync/slice?cursor=${cursor}&limit=${limit}`),
  enterpriseSyncExport: () => get<EnterpriseSyncPassport>('/api/enterprise/sync/export'),
  enterpriseTemplates: async (): Promise<EnterpriseTemplate[]> => {
    const raw = await get<unknown>('/api/enterprise/templates');
    const list = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object' && Array.isArray((raw as { templates?: unknown }).templates)
        ? (raw as { templates: unknown[] }).templates
        : [];
    return list.map((item) => normalizeTemplate((item ?? {}) as Record<string, unknown>));
  },
  enterpriseTemplate: async (recordType: string): Promise<EnterpriseTemplate> => {
    const raw = await get<Record<string, unknown>>(
      `/api/enterprise/templates/${encodeURIComponent(recordType)}`,
    );
    return normalizeTemplate(raw ?? {});
  },
  enterpriseReadiness: async (): Promise<EnterpriseReadiness> => {
    const raw = await get<Record<string, unknown>>('/api/enterprise/readiness');
    return normalizeReadiness(raw ?? {});
  },
  enterpriseAuditLog: async (limit = 50): Promise<EnterpriseAuditLog> => {
    const raw = await get<unknown>(`/api/enterprise/audit-log?limit=${limit}`);
    return normalizeAuditLog(raw);
  },
};

/* -- display helpers ------------------------------------------------------ */
/*
 * Record types the ledger accepts, in the words the interface uses.
 *
 * This map is also what the record-type dropdowns offer, aligned with
 * `VALID_TYPES` in `model/chaincode/doccustody.py` across all factory registers
 * including production output and LEED/ESG utility logs.
 */
export const RECORD_LABEL: Record<string, string> = {
  payroll_register: 'Payroll Register',
  safety_inspection: 'Safety Inspection',
  chemical_inventory: 'Chemical Inventory',
  machine_maintenance: 'Machine Maintenance',
  production_output: 'Production Output',
  esg_utility_log: 'LEED & ESG Utility Log',
  compliance_certificate: 'Compliance Certificate',
};

/** The detector's tasks, in the words the interface uses. */
export const TASK_LABEL: Record<string, string> = {
  wage_register_inconsistency: 'Wage-register inconsistency',
  forged_certificate: 'Forged compliance certificate',
  chemical_misreporting: 'Chemical-inventory misreporting',
};

export const taskLabel = (t: string): string =>
  TASK_LABEL[t] ?? t.replace(/_/g, ' ');

export const recordLabel = (t: string): string =>
  RECORD_LABEL[t] ?? t.replace(/_/g, ' ');

/**
 * The order a holder should read its own grants in.
 *
 * Not simply newest first, and the reason is worth stating because "sort by
 * date" is the obvious fix and it does not work here. The demo world runs on
 * the corpus's timeline, which reaches into 2027: 202 of the buyer's 259 seeded
 * grants carry a `granted_at` later than the actual date, so a grant written
 * this minute still sorts below them. A list truncated to eight would go on
 * hiding the one grant the holder is waiting for.
 *
 * What does hold, whatever the clock says, is that a grant answering a request
 * this organisation made is the one it is looking for. Those come first, in the
 * order the requests were made; everything else follows, newest first.
 */
export function orderGrants(grants: Grant[], requests: AccessRequest[]): Grant[] {
  const asked = new Map<string, number>();
  requests.forEach((r, index) => {
    if (r.grant_id) asked.set(r.grant_id, index);
  });
  return [...grants].sort((a, b) => {
    const [ra, rb] = [asked.get(a.grant_id), asked.get(b.grant_id)];
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return b.granted_at.localeCompare(a.granted_at);
  });
}

/** "ApexTextileMSP" → "Apex Textile" when the directory has not loaded yet. */
/**
 * Why somebody asked for something, in words rather than in a code.
 *
 * The codes are real: they go on the ledger and the contract compares them, so
 * they cannot be renamed. But `ETH-WAGE-VERIFY` printed on a buyer's own screen
 * is a string that person has to be taught, in a product whose whole complaint
 * about the industry is that nobody can read the evidence.
 */
export const PURPOSE_LABEL: Record<string, string> = {
  'ETH-WAGE-VERIFY': 'Checking wages are paid properly',
  'MACH-SAFETY-CHECK': 'Checking machines are safe',
  'REACH-COMPLIANCE': 'Checking chemicals are within the rules',
};

export const purposeLabel = (code: string): string =>
  PURPOSE_LABEL[code] ?? code.replace(/-/g, ' ').toLowerCase();

/**
 * What a chaincode function actually did.
 *
 * The ledger page is the one screen where somebody who has never used the
 * product might still want to look, and `publish_beacon` tells them nothing.
 * The same table exists on the API for the activity feed; this one covers the
 * ledger's own transaction rows, which are read straight off the blocks.
 */
export const FUNCTION_LABEL: Record<string, string> = {
  commit_record: 'published a document',
  supersede_record: 'corrected a document',
  seal_period: 'closed a month',
  reopen_seal: 'reopened a closed month',
  amend_seal: 'corrected a closed month',
  grant_access: 'gave a permission',
  revoke_access: 'withdrew a permission',
  record_verification: 'checked a figure',
  open_seed_round: 'started picking who counter-signs documents',
  commit_seed_share: 'put in a share of the random draw',
  reveal_seed_share: 'revealed a share of the random draw',
  install_group: 'set up the tamper check',
  advance_epoch: 'updated the tamper check',
  publish_beacon: 'added a time check',
  commit_benchmark: 'fixed the tests for the AI model',
  open_round: 'opened an AI model update',
  evaluate_gate: 'tested an AI model update',
  attest_record: 'counter-signed a document',
  submit_proposal: 'opened a vote',
  endorse_proposal: 'voted yes',
};

export const functionLabel = (fn: string): string =>
  FUNCTION_LABEL[fn] ?? fn.replace(/_/g, ' ');

export const shortMsp = (msp: string): string =>
  msp
    .replace(/MSP$/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    // An acronym followed by a word: "BGMEAConsortium" → "BGMEA Consortium".
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2');
