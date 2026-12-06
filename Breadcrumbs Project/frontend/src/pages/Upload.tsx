import {
  AlertTriangle, Check, Download, FileSpreadsheet, FileUp, ShieldAlert, X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { Failed } from '../components/states';
import { Tech } from '../components/Tech';
import { Field, HashChip, Seal } from '../components/ui';
import {
  ApiError,
  RECORD_LABEL,
  api,
  shortMsp,
  type EnterpriseTemplate,
  type WitnessRequirement,
} from '../lib/api';
import { commas } from '../lib/format';
import { recordLabelLocalized, useLang } from '../lib/i18n';
import { useSession } from '../lib/session';
import './upload.css';

const STEPS = [
  {
    en: 'Check the columns',
    bn: 'কলাম যাচাই',
    noteEn: 'Your browser validates column names and row values.',
    noteBn: 'আপনার ব্রাউজার কলামের নাম ও সারির মান যাচাই করছে।',
  },
  {
    en: 'Fingerprint each row',
    bn: 'প্রতি সারির ফিঙ্গারপ্রিন্ট',
    noteEn: 'Each row gets a salted hash. Nobody can reverse a row from it.',
    noteBn: 'প্রতিটি সারির আলাদা সল্টেড হ্যাশ তৈরি হচ্ছে। কেউ মূল তথ্য অনুমান করতে পারবে না।',
  },
  {
    en: 'Combine into one root',
    bn: 'একক মার্কেল রুট তৈরি',
    noteEn: 'Row hashes fold into one Merkle root for the entire file.',
    noteBn: 'সব সারির হ্যাশ মিলে পুরো নথির একটি মার্কেল রুট তৈরি হচ্ছে।',
  },
  {
    en: 'Keep the file in factory vault',
    bn: 'মূল ফাইল ভল্টে সংরক্ষণ',
    noteEn: 'Raw rows stay in your local vault. The ledger never receives them.',
    noteBn: 'মূল তথ্য আপনার স্থানীয় ভল্টেই থাকে। লেজারে কখনোই যায় না।',
  },
  {
    en: 'Publish the fingerprint',
    bn: 'ফিঙ্গারপ্রিন্ট প্রকাশ',
    noteEn: 'Only the root hash, document type, month, and site go on the ledger.',
    noteBn: 'কেবল রুট হ্যাশ, নথির ধরন, মাস ও কারখানার নাম লেজারে সংরক্ষিত হয়।',
  },
];

const ALWAYS_WITNESSED_TYPES = new Set(['payroll_register', 'safety_inspection']);

const FALLBACK_TEMPLATES: EnterpriseTemplate[] = [
  {
    record_type: 'payroll_register',
    label: 'Payroll Register',
    category: 'Labor & Wage Compliance',
    description: 'Monthly wage, overtime, and deduction register. Worker IDs stay private.',
    erp_mapping: 'Export UTF-8 CSV from SAP HR, PiHR, Tally, or Excel payroll sheet.',
    filename: 'breadcrumbs_template_payroll_register.csv',
    columns: [],
    sample_csv: [
      'worker_ref,grade,days_worked,basic_bdt,ot_hours,ot_rate_bdt,ot_pay_bdt,attendance_bonus_bdt,deductions_bdt,net_pay_bdt,payment_mode,paid_on',
      'W-SAMPLE-001,4,26,14800.00,18.0,142.31,2561.58,1000.00,250.00,18111.58,mfs,2027-03-05',
      'W-SAMPLE-002,5,25,13500.00,12.0,129.81,1557.72,500.00,150.00,15407.72,bank,2027-03-05',
    ].join('\n'),
  },
  {
    record_type: 'safety_inspection',
    label: 'Safety Inspection Log',
    category: 'Fire, Electrical & Structural Safety (RSC / ISO 45001)',
    description: 'Floor-by-floor fire, electrical, and structural safety inspection checklist.',
    erp_mapping: 'Export monthly RSC / DIFE safety walk log from facility EHS workbook.',
    filename: 'breadcrumbs_template_safety_inspection.csv',
    columns: [],
    sample_csv: [
      'checkpoint_ref,category,certificate_id,result,inspected_on,signed_on,remediation_due,inspector_ref,notes',
      'CP-FIRE-01,fire,ISO45001-2027-001,pass,2027-03-10,2027-03-11,,INS-SAMPLE-01,Hydrant riser pressure verified at 6.5 bar; exits clear',
      'CP-ELEC-04,electrical,RSC-ELEC-2027-08,pass,2027-03-12,2027-03-12,,INS-SAMPLE-02,Thermographic scan normal across main LT panel',
    ].join('\n'),
  },
  {
    record_type: 'chemical_inventory',
    label: 'Chemical & ZDHC Inventory',
    category: 'ZDHC MRSL & REACH Chemical Compliance',
    description: 'Dyehouse & washing chemical mass-balance and ZDHC MRSL conformance log.',
    erp_mapping: 'Export chemical store stock ledger with CAS numbers and ZDHC flags.',
    filename: 'breadcrumbs_template_chemical_inventory.csv',
    columns: [],
    sample_csv: [
      'substance_ref,cas_number,storage_zone,opening_kg,received_kg,consumed_kg,disposed_kg,closing_kg,msds_on_file,zdhc_listed',
      'CHM-DYE-01,497-19-8,Zone-A,420.00,250.00,310.50,9.50,350.00,true,true',
      'CHM-AUX-04,7722-84-1,Zone-B,180.00,100.00,125.00,5.00,150.00,true,true',
    ].join('\n'),
  },
  {
    record_type: 'machine_maintenance',
    label: 'Machine Maintenance Log',
    category: 'Equipment Safety & Preventive Maintenance',
    description: 'Preventive maintenance and guard calibration for looms, ring frames, and sewing lines.',
    erp_mapping: 'Export CMMS or maintenance logbook CSV by machine reference.',
    filename: 'breadcrumbs_template_machine_maintenance.csv',
    columns: [],
    sample_csv: [
      'machine_ref,machine_type,serviced_on,next_due_on,hours_since_last,downtime_minutes,parts_replaced,technician_ref',
      'MC-SEW-104,lockstitch,2027-03-08,2027-06-08,240,35,needle bar; feed dog,TCH-SAMPLE-01',
      'MC-SPIN-012,ring_frame,2027-03-14,2027-06-14,310,50,spindle tape,TCH-SAMPLE-02',
    ].join('\n'),
  },
  {
    record_type: 'production_output',
    label: 'Production Output Register',
    category: 'Capacity, Lot Traceability & Anti-Subcontracting',
    description: 'Daily sewing, thread, or yarn lot output reconciling hours against shipment volume.',
    erp_mapping: 'Export ERP / MES daily production & lot output table as CSV.',
    filename: 'breadcrumbs_template_production_output.csv',
    columns: [],
    sample_csv: [
      'line_ref,output_date,buyer_code,units_produced,workers_present,machine_hours,electricity_kwh',
      'L-06,2027-03-15,BYR-EU-01,1240,56,8.5,284.5',
      'L-07,2027-03-15,BYR-JP-02,1185,54,8.0,269.0',
    ].join('\n'),
  },
  {
    record_type: 'esg_utility_log',
    label: 'LEED / ESG Utility & Solar Log',
    category: 'LEED Platinum, EU DPP Carbon & ETP Water Proof',
    description: 'Rooftop solar kWh, WHRB steam, grid electricity, and ETP discharge meter readings.',
    erp_mapping: 'Export inverter, sub-meter, and ETP SCADA monthly readings as CSV.',
    filename: 'breadcrumbs_template_esg_utility_log.csv',
    columns: [],
    sample_csv: [
      'facility_unit,meter_ref,log_date,grid_electricity_kwh,rooftop_solar_kwh,steam_kg,water_intake_m3,etp_recycled_m3,scope2_co2e_kg,leed_standard',
      'Gunze-United-DEPZ,MTR-SOLAR-424,2027-03-31,48200.0,44600.0,19500.0,1420.0,610.0,25064.0,LEED-v4.1-Platinum',
      'UG-RMG-Flagship,MTR-MAIN-01,2027-03-31,61400.0,29800.0,0.0,980.0,420.0,31928.0,LEED-v4.1-Platinum',
    ].join('\n'),
  },
  {
    record_type: 'compliance_certificate',
    label: 'Compliance Certificate Register',
    category: 'Certifications, Accreditations & Audit Validity',
    description: 'Active factory certifications (LEED Platinum, ISO 45001, OEKO-TEX, GOTS) anchored for instant buyer verification.',
    erp_mapping: 'Export compliance certificate renewal tracker as CSV with ISO YYYY-MM-DD issue and expiry dates.',
    filename: 'breadcrumbs_template_compliance_certificate.csv',
    columns: [],
    sample_csv: [
      'certificate_id,standard_name,issuing_body,facility_unit,issued_on,expires_on,scope_summary,status',
      'USGBC-LEED-2026-991,LEED v4.1 O+M Platinum,USGBC / GBCI,UG-RMG-Flagship,2026-06-01,2029-05-31,Export apparel manufacturing & solar utility plant,active',
      'OEKOTEX-STeP-2026-441,OEKO-TEX Standard 100 Class I,Hohenstein,Gunze-United-DEPZ,2026-08-15,2027-08-14,Polyester & core-spun industrial sewing threads,active',
    ].join('\n'),
  },
];

const QUICK_TEMPLATE_ORDER = [
  'payroll_register',
  'safety_inspection',
  'chemical_inventory',
  'machine_maintenance',
  'production_output',
  'esg_utility_log',
  'compliance_certificate',
];

const SHORT_CHIP_LABEL: Record<string, { en: string; bn: string }> = {
  payroll_register: { en: 'Payroll', bn: 'বেতন' },
  safety_inspection: { en: 'Safety', bn: 'নিরাপত্তা' },
  chemical_inventory: { en: 'Chemical / ZDHC', bn: 'কেমিক্যাল / ZDHC' },
  machine_maintenance: { en: 'Maintenance', bn: 'রক্ষণাবেক্ষণ' },
  production_output: { en: 'Production Output', bn: 'উৎপাদন হিসাব' },
  esg_utility_log: { en: 'LEED / ESG Utility', bn: 'LEED / ইউটিলিটি' },
  compliance_certificate: { en: 'Certificate', bn: 'সনদপত্র' },
};

interface Parsed {
  name: string;
  rows: Record<string, string | number>[];
  columns: string[];
  bytes: number;
  sourceTemplateType: string | null;
}

function makeShortSuffix(): string {
  const stamp = Date.now().toString(36).slice(-3);
  const rand = Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
  return `${stamp}${rand}`;
}

/** RFC-4180 aware CSV line splitter supporting quoted commas and escaped quotes. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseCsvString(
  text: string,
  name: string,
  sourceTemplateType: string | null = null,
): Parsed | null {
  const cleaned = text.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return null;
  const columns = splitCsvLine(lines[0]).filter((c) => c.length > 0);
  if (columns.length === 0) return null;
  const rows = lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    const row: Record<string, string | number> = {};
    columns.forEach((c, i) => {
      const raw = (cells[i] ?? '').trim();
      const asNumber = Number(raw);
      row[c] = raw !== '' && !Number.isNaN(asNumber) ? asNumber : raw;
    });
    return row;
  });
  return {
    name,
    rows,
    columns,
    bytes: new TextEncoder().encode(cleaned).length,
    sourceTemplateType,
  };
}

/**
 * Publishing a factory compliance document.
 *
 * Parses CSV locally, previews the first row, checks witness rules ahead of
 * submission, stores raw rows in the factory vault, and commits only the
 * salted Merkle root and metadata to the permissioned ledger.
 */
export default function Upload() {
  const { role } = useSession();
  const { lang, tr } = useLang();
  const [params] = useSearchParams();
  const paramType = params.get('type');
  const paramPeriod = params.get('period');
  const paramSite = params.get('site');

  const [recordType, setRecordType] = useState(
    () => (paramType && paramType in RECORD_LABEL ? paramType : 'chemical_inventory'),
  );
  const [period, setPeriod] = useState(() => paramPeriod ?? '2027-03');
  const [site, setSite] = useState(() => paramSite ?? 'Gazipur');
  const [recordId, setRecordId] = useState('');
  const [autoSuffix, setAutoSuffix] = useState(() => makeShortSuffix());
  const [schema, setSchema] = useState('v1.0.0');
  const [file, setFile] = useState<Parsed | null>(null);
  const [phase, setPhase] = useState<'idle' | 'weaving' | 'sealed'>('idle');
  const [step, setStep] = useState(-1);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [receipt, setReceipt] = useState<
    { record_id: string; merkle_root: string; row_count: number; block: number } | null
  >(null);
  const [witness, setWitness] = useState<WitnessRequirement | null>(null);
  const [templates, setTemplates] = useState<EnterpriseTemplate[]>(FALLBACK_TEMPLATES);

  // Sync URL query params when arriving from a reopened period's late-upload link.
  useEffect(() => {
    if (paramType && paramType in RECORD_LABEL) setRecordType(paramType);
    if (paramPeriod) setPeriod(paramPeriod);
    if (paramSite) setSite(paramSite);
  }, [paramType, paramPeriod, paramSite]);

  const id = recordId.trim() || `doc-ui-${period}-${recordType.slice(0, 4)}-${autoSuffix}`;

  // Fetch authoritative server CSV templates, keeping all 7 fallback templates ready.
  useEffect(() => {
    let live = true;
    api
      .enterpriseTemplates()
      .then((list) => {
        if (!live || list.length === 0) return;
        const byType = new Map(FALLBACK_TEMPLATES.map((t) => [t.record_type, t]));
        for (const item of list) {
          byType.set(item.record_type, item);
        }
        const ordered = [
          ...QUICK_TEMPLATE_ORDER.map((k) => byType.get(k)).filter(
            (x): x is EnterpriseTemplate => Boolean(x),
          ),
          ...[...byType.values()].filter((x) => !QUICK_TEMPLATE_ORDER.includes(x.record_type)),
        ];
        setTemplates(ordered);
      })
      .catch(() => {
        /* fallback templates remain active */
      });
    return () => { live = false; };
  }, []);

  // Pre-check assigned witness requirement before the user clicks Publish.
  useEffect(() => {
    let live = true;
    api
      .plannedWitness(id, recordType)
      .then((w) => live && setWitness(w))
      .catch(() => live && setWitness(null));
    return () => { live = false; };
  }, [id, recordType]);

  const activeTemplate = templates.find((t) => t.record_type === recordType)
    ?? FALLBACK_TEMPLATES.find((t) => t.record_type === recordType)
    ?? templates[0];

  const selectRecordType = (nextType: string) => {
    setRecordType(nextType);
    setFailure(null);
    // Prevent stale sample rows from another template from committing under a new type.
    if (file?.sourceTemplateType && file.sourceTemplateType !== nextType) {
      setFile(null);
    }
  };

  const parse = async (chosen: File) => {
    try {
      const text = await chosen.text();
      const parsed = parseCsvString(text, chosen.name, null);
      if (!parsed) {
        setFailure(
          new ApiError(
            0,
            tr(
              'That file has no data rows under its header.',
              'এই ফাইলে হেডারের নিচে কোনো তথ্য সারি নেই।',
            ),
          ),
        );
        return;
      }
      setFailure(null);
      setFile(parsed);
    } catch {
      setFailure(
        new ApiError(
          0,
          tr('Could not read that CSV file.', 'CSV ফাইলটি পড়া যায়নি।'),
        ),
      );
    }
  };

  const loadSampleTemplate = (tpl: EnterpriseTemplate) => {
    setRecordType(tpl.record_type);
    const parsed = parseCsvString(tpl.sample_csv, tpl.filename, tpl.record_type);
    if (!parsed) {
      setFailure(
        new ApiError(
          0,
          tr('Template has no sample rows.', 'টেমপ্লেটে কোনো নমুনা সারি নেই।'),
        ),
      );
      return;
    }
    setFailure(null);
    setFile(parsed);
  };

  const downloadCsvTemplate = (tpl: EnterpriseTemplate) => {
    const blob = new Blob([tpl.sample_csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = tpl.filename || `breadcrumbs_template_${tpl.record_type}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const seal = async () => {
    if (!file || !period.trim() || !site.trim()) return;
    setPhase('weaving');
    setStep(0);
    setFailure(null);
    try {
      const result = await api.commitRecord({
        record_id: id,
        record_type: recordType,
        period: period.trim(),
        site: site.trim(),
        schema_version: schema.trim() || 'v1.0.0',
        rows: file.rows,
      });
      setStep(STEPS.length);
      setReceipt(result);
      setPhase('sealed');
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('The document could not be published.', 'নথিটি প্রকাশ করা যায়নি।')),
      );
      setPhase('idle');
      setStep(-1);
    }
  };

  if (phase === 'sealed' && receipt) {
    return (
      <div className="up up--done">
        <Seal tone="sealed">{tr('Published', 'প্রকাশিত')}</Seal>
        <h1 className="up__donehead">
          {tr('Your document is published.', 'আপনার নথি প্রকাশিত হয়েছে।')}
        </h1>
        <p className="lead up__donebody">
          {tr(
            `${commas(receipt.row_count)} rows went into one fingerprint. The file stayed with you.`,
            `${commas(receipt.row_count)}টি সারি থেকে একটি ফিঙ্গারপ্রিন্ট তৈরি হয়েছে। মূল ফাইল কারখানাতেই সংরক্ষিত আছে।`,
          )}
        </p>
        <div className="up__receipt">
          <div className="up__rrow">
            <span className="stamp-type">{tr('Document', 'নথি')}</span>
            <span className="mono">{receipt.record_id}</span>
          </div>
          <Tech>
            <div className="up__rrow">
              <span className="stamp-type">{tr('Root', 'রুট')}</span>
              <HashChip value={receipt.merkle_root} />
            </div>
            <div className="up__rrow">
              <span className="stamp-type">{tr('Block', 'ব্লক')}</span>
              <span className="mono">#{commas(receipt.block)}</span>
            </div>
          </Tech>
        </div>
        <div className="up__doneactions">
          <Link
            to={`/factory/records/${encodeURIComponent(receipt.record_id)}`}
            className="btn btn--primary btn--md"
          >
            {tr('Open the document', 'নথিটি খুলুন')}
          </Link>
          <Link to="/periods" className="btn btn--secondary btn--md">
            {tr('Go to month-end closing', 'মাস সমাপনী সিলে যান')}
          </Link>
          <button
            type="button"
            className="btn btn--ghost btn--md"
            onClick={() => {
              setPhase('idle');
              setStep(-1);
              setFile(null);
              setReceipt(null);
              setRecordId('');
              setFailure(null);
              setAutoSuffix(makeShortSuffix());
            }}
          >
            {tr('Upload another', 'আরেকটি আপলোড করুন')}
          </button>
        </div>
      </div>
    );
  }

  const alwaysWitnessed = ALWAYS_WITNESSED_TYPES.has(recordType);

  return (
    <div className="up">
      <header className="up__head">
        <p className="stamp-type up__eyebrow">{role?.org}</p>
        <h1>{tr('Upload a document', 'নথি আপলোড করুন')}</h1>
        <p className="lead up__lede">
          {tr(
            'Choose a finished CSV export or start from a 1-click factory template.',
            'সম্পন্ন CSV ফাইল বেছে নিন অথবা ১-ক্লিক ফ্যাক্টরি টেমপ্লেট ব্যবহার করুন।',
          )}
        </p>
      </header>

      {/* -- Plain-English / Bangla 3-Step Workflow Strip ------------------- */}
      <ol className="up__steps3" aria-label={tr('Three-step upload workflow', 'তিন ধাপের আপলোড প্রক্রিয়া')}>
        <li className="up__step3">
          <span className="mono up__step3n">01</span>
          <div>
            <p className="up__step3t">
              {tr('Pick template or CSV', 'টেমপ্লেট বা CSV বেছে নিন')}
            </p>
            <p className="small dim">
              {tr('Standard Excel or ERP export.', 'স্ট্যান্ডার্ড Excel বা ERP এক্সপোর্ট।')}
            </p>
          </div>
        </li>
        <li className="up__step3">
          <span className="mono up__step3n">02</span>
          <div>
            <p className="up__step3t">
              {tr('Row fingerprints computed', 'প্রতি সারির ফিঙ্গারপ্রিন্ট তৈরি')}
            </p>
            <p className="small dim">
              {tr('Salted hashes protect worker names & pay.', 'কর্মীর নাম ও বেতন গোপন থাকে।')}
            </p>
          </div>
        </li>
        <li className="up__step3">
          <span className="mono up__step3n">03</span>
          <div>
            <p className="up__step3t">
              {tr('Anchor root; file stays in factory', 'রুট লেজারে যায়; ফাইল কারখানায় থাকে')}
            </p>
            <p className="small dim">
              {tr('Zero raw rows leave your private vault.', 'মূল তথ্য কখনোই বাইরে যায় না।')}
            </p>
          </div>
        </li>
      </ol>

      {/* -- 1-Click Factory CSV Template Bar ------------------------------- */}
      <section className="up__tplbar" aria-label={tr('One-click factory CSV templates', '১-ক্লিক ফ্যাক্টরি CSV টেমপ্লেট')}>
        <div className="up__tplhead">
          <span className="stamp-type">
            {tr('1-click factory CSV templates', '১-ক্লিক ফ্যাক্টরি CSV টেমপ্লেট')}
          </span>
          <span className="small dim">
            {tr(
              'Select a register to load sample rows or download an Excel-ready CSV.',
              'যেকোনো রেজিস্টার বেছে নমুনা লোড করুন অথবা Excel-উপযোগী CSV ডাউনলোড করুন।',
            )}
          </span>
        </div>

        <div className="up__tplchips">
          {templates.map((tpl) => {
            const short = SHORT_CHIP_LABEL[tpl.record_type];
            const chipText = short
              ? (lang === 'bn' ? short.bn : short.en)
              : recordLabelLocalized(tpl.record_type, lang);
            const active = tpl.record_type === recordType;
            return (
              <button
                key={tpl.record_type}
                type="button"
                className={`up__tplchip ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() => selectRecordType(tpl.record_type)}
              >
                <FileSpreadsheet size={13} />
                {chipText}
              </button>
            );
          })}
        </div>

        {activeTemplate && (
          <div className="up__tplcard">
            <div className="up__tplinfo">
              <p className="up__tpltitle">
                {recordLabelLocalized(activeTemplate.record_type, lang)}
                {activeTemplate.category && (
                  <span className="small dim"> · {activeTemplate.category}</span>
                )}
              </p>
              {activeTemplate.erp_mapping && (
                <p className="small up__tplnote">{activeTemplate.erp_mapping}</p>
              )}
            </div>
            <div className="up__tplactions">
              <button
                type="button"
                id="load-sample-csv"
                className="btn btn--secondary btn--sm"
                onClick={() => loadSampleTemplate(activeTemplate)}
                disabled={phase === 'weaving'}
              >
                {tr('Load sample rows', 'নমুনা সারি লোড করুন')}
              </button>
              <button
                type="button"
                id="download-template-csv"
                className="btn btn--ghost btn--sm"
                onClick={() => downloadCsvTemplate(activeTemplate)}
              >
                <Download size={13} />
                {tr('Download .csv', '.csv ডাউনলোড')}
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="up__body">
        <div className="up__form">
          <div className="up__pair">
            <Field label={tr('Document type', 'নথির ধরন')} id="rtype">
              <select
                id="rtype"
                className="input"
                value={recordType}
                onChange={(e) => selectRecordType(e.target.value)}
              >
                {Object.keys(RECORD_LABEL).map((k) => (
                  <option key={k} value={k}>
                    {recordLabelLocalized(k, lang)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={tr('Month', 'মাস')} id="per">
              <input
                id="per"
                className="input"
                type="month"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              />
            </Field>
          </div>

          <Field label={tr('Site', 'কারখানা / সাইট')} id="site">
            <input
              id="site"
              className="input"
              value={site}
              placeholder={tr('e.g. Gazipur, Savar DEPZ', 'যেমন: গাজীপুর, সাভার DEPZ')}
              onChange={(e) => setSite(e.target.value)}
            />
          </Field>

          <Tech>
            <div className="up__pair">
              <Field
                label={tr('Document id', 'নথি আইডি')}
                id="rid"
                hint={tr(
                  'Leave blank to generate a unique ID automatically.',
                  'স্বয়ংক্রিয় আইডি তৈরির জন্য খালি রাখুন।',
                )}
              >
                <input
                  id="rid"
                  className="input mono"
                  value={recordId}
                  placeholder={id}
                  onChange={(e) => setRecordId(e.target.value)}
                />
              </Field>
              <Field label={tr('Schema version', 'স্কিমা সংস্করণ')} id="schema">
                <input
                  id="schema"
                  className="input mono"
                  value={schema}
                  onChange={(e) => setSchema(e.target.value)}
                />
              </Field>
            </div>
          </Tech>

          {witness?.in_force && witness.required && (
            <div className="up__witness">
              <ShieldAlert size={16} />
              <div>
                <p className="up__witness-head">
                  {tr(
                    `Counter-signature required from ${witness.witnesses.map(shortMsp).join(', ')}`,
                    `${witness.witnesses.map(shortMsp).join(', ')}-এর কাউন্টার-স্বাক্ষর প্রয়োজন`,
                  )}
                </p>
                <p className="small">
                  {alwaysWitnessed
                    ? tr(
                      'This high-stakes register always requires an independent peer signature, so this browser alone cannot publish it. Choose a routine register (Chemical, Maintenance, Production, LEED/ESG, or Certificate) to publish directly here.',
                      'এই গুরুত্বপূর্ণ রেজিস্টারে স্বাধীন প্রতিষ্ঠানের স্বাক্ষর বাধ্যতামূলক, তাই কেবল এই ব্রাউজার থেকে প্রকাশ করা যাবে না। সরাসরি প্রকাশের জন্য কেমিক্যাল, রক্ষণাবেক্ষণ, উৎপাদন, LEED/ESG বা সনদপত্র বেছে নিন।',
                    )
                    : tr(
                      'This document ID was drawn in the random witness sample and needs a peer key to commit. Pick a fresh ID or switch type to publish directly.',
                      'এই নথি আইডি দৈবচয়ন নমুনায় পড়েছে এবং সহ-স্বাক্ষর প্রয়োজন। সরাসরি প্রকাশের জন্য নতুন আইডি নিন।',
                    )}
                  <Tech> {tr(`Round ${witness.round_id}.`, `রাউন্ড ${witness.round_id}।`)}</Tech>
                </p>
                {!alwaysWitnessed && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm up__newid"
                    onClick={() => {
                      setRecordId('');
                      setAutoSuffix(makeShortSuffix());
                      setFailure(null);
                    }}
                  >
                    {tr('Use a new document ID', 'নতুন নথি আইডি নিন')}
                  </button>
                )}
              </div>
            </div>
          )}

          <label className={`drop ${file ? 'has-file' : ''}`}>
            <input
              type="file"
              accept=".csv,text/csv"
              className="drop__input"
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                e.currentTarget.value = '';
                if (chosen) void parse(chosen);
              }}
              disabled={phase === 'weaving'}
            />
            {file ? (
              <>
                <Check size={20} />
                <span className="drop__name mono">{file.name}</span>
                <span className="small drop__meta">
                  {commas(file.rows.length)} {tr('rows', 'সারি')} · {commas(file.bytes)} bytes ·{' '}
                  {file.columns.length} {tr('columns', 'কলাম')}
                </span>
              </>
            ) : (
              <>
                <FileUp size={20} />
                <span className="drop__name">
                  {tr('Choose a CSV export (or click Load sample rows above)', 'CSV ফাইল নির্বাচন করুন (বা উপরে নমুনা লোড করুন)')}
                </span>
                <span className="small drop__meta">
                  {tr('Only its fingerprint goes on the ledger.', 'কেবল এর ফিঙ্গারপ্রিন্ট লেজারে সংরক্ষিত হবে।')}
                </span>
              </>
            )}
          </label>

          {file && phase === 'idle' && (
            <div className="up__fileact">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  setFile(null);
                  setFailure(null);
                }}
              >
                <X size={13} /> {tr('Clear selected file', 'ফাইল সরান')}
              </button>
            </div>
          )}

          {failure && <Failed error={failure} />}

          <button
            type="button"
            className="btn btn--primary btn--lg"
            disabled={!file || !period.trim() || !site.trim() || phase === 'weaving'}
            onClick={() => void seal()}
          >
            {phase === 'weaving'
              ? tr('Publishing...', 'প্রকাশ হচ্ছে...')
              : tr('Publish', 'প্রকাশ করুন')}
          </button>

          {phase === 'weaving' && (
            <ol className="weavesteps" aria-live="polite">
              {STEPS.map((s, i) => (
                <li key={s.en} className={i < step ? 'is-done' : i === step ? 'is-active' : ''}>
                  <span className="weavesteps__mark" aria-hidden="true" />
                  <span className="weavesteps__body">
                    <span className="weavesteps__label">{lang === 'bn' ? s.bn : s.en}</span>
                    {i === step && (
                      <span className="small weavesteps__note">
                        {lang === 'bn' ? s.noteBn : s.noteEn}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          )}

          {file && file.rows.length > 0 && (
            <div className="up__preview">
              <p className="stamp-type">{tr('First row, as parsed', 'প্রথম সারি (যাচাইয়ের জন্য)')}</p>
              <pre className="mono">{JSON.stringify(file.rows[0], null, 1)}</pre>
              <p className="small">
                <AlertTriangle size={12} />{' '}
                {tr(
                  'Check this first. It cannot be changed quietly after you publish.',
                  'প্রকাশের আগে মিলিয়ে নিন। প্রকাশের পর গোপনে পরিবর্তন করা যাবে না।',
                )}
              </p>
            </div>
          )}
        </div>

        <aside className="leaves">
          <p className="stamp-type leaves__head">
            {tr('What leaves your building', 'কারখানার বাইরে কী যায়')}
          </p>
          <div className="leaves__col leaves__col--stay">
            <p className="leaves__title">{tr('Stays here', 'কারখানাতেই থাকে')}</p>
            <ul>
              <li>{tr('The file itself', 'মূল CSV বা Excel ফাইল')}</li>
              <li>{tr('Every row and every value', 'প্রতিটি সারি ও টাকার হিসাব')}</li>
              <li>{tr('Worker references and names', 'কর্মীদের নাম ও পরিচয়')}</li>
            </ul>
            <p className="small leaves__note">
              {tr('Stored locally. Erasable for privacy.', 'স্থানীয় ভল্টে সংরক্ষিত ও মুছে ফেলাযোগ্য।')}
            </p>
          </div>
          <div className="leaves__col leaves__col--go">
            <p className="leaves__title">{tr('Goes to the ledger', 'লেজারে যায়')}</p>
            <ul>
              <li>{tr('One fingerprint (Merkle root)', 'একটি ফিঙ্গারপ্রিন্ট (Merkle root)')}</li>
              <li>{tr('Document type and month', 'নথির ধরন ও মাস')}</li>
              <li>{tr('Site and row count', 'কারখানার নাম ও সারির সংখ্যা')}</li>
            </ul>
            <p className="small leaves__note">
              {tr('Permanent. None of it names a person.', 'স্থায়ী প্রমাণ। কোনো ব্যক্তিগত তথ্য নেই।')}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
