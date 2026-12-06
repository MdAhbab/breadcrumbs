import { ArrowRight, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { Failed, Result } from '../components/states';
import { Tech } from '../components/Tech';
import { Field, Seal } from '../components/ui';
import {
  ApiError, PURPOSE_LABEL, RECORD_LABEL, api, orderGrants, purposeLabel, shortMsp,
  type AccessRequest, type EnterpriseTemplate, type Grant, type LedgerRecord,
  type Org, type RequestableField,
} from '../lib/api';
import { longDate, period } from '../lib/format';
import { recordLabelLocalized, useLang, type Lang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { useApi } from '../lib/useApi';
import { useFieldLabel } from '../lib/useFieldLabel';
import './lightbox.css';

const EXTRA_PURPOSES: Record<string, { en: string; bn: string }> = {
  'ETH-WAGE-VERIFY': {
    en: PURPOSE_LABEL['ETH-WAGE-VERIFY'],
    bn: 'মজুরি সঠিকভাবে পরিশোধ যাচাই',
  },
  'MACH-SAFETY-CHECK': {
    en: PURPOSE_LABEL['MACH-SAFETY-CHECK'],
    bn: 'মেশিন ও কারখানা নিরাপত্তা যাচাই',
  },
  'REACH-COMPLIANCE': {
    en: PURPOSE_LABEL['REACH-COMPLIANCE'],
    bn: 'কেমিক্যাল ও ZDHC নিয়ম যাচাই',
  },
  'PROD-CAPACITY-VERIFY': {
    en: 'Checking production capacity and output',
    bn: 'উৎপাদন সক্ষমতা ও লাইন আউটপুট যাচাই',
  },
  'ESG-LEED-VERIFY': {
    en: 'Checking LEED solar, water, and Scope 2 ESG data',
    bn: 'LEED সোলার, পানি ও কার্বন (ESG) তথ্য যাচাই',
  },
  'CERT-VALIDITY-CHECK': {
    en: 'Checking active compliance certificates',
    bn: 'সক্রিয় কমপ্লায়েন্স সনদপত্র যাচাই',
  },
};

const DEFAULT_PURPOSE_FOR_TYPE: Record<string, string> = {
  payroll_register: 'ETH-WAGE-VERIFY',
  safety_inspection: 'MACH-SAFETY-CHECK',
  chemical_inventory: 'REACH-COMPLIANCE',
  machine_maintenance: 'MACH-SAFETY-CHECK',
  production_output: 'PROD-CAPACITY-VERIFY',
  esg_utility_log: 'ESG-LEED-VERIFY',
  compliance_certificate: 'CERT-VALIDITY-CHECK',
};

function localizedPurpose(code: string, lang: Lang): string {
  const entry = EXTRA_PURPOSES[code];
  if (entry) return lang === 'bn' ? entry.bn : entry.en;
  return purposeLabel(code);
}

/**
 * Buyer portal: request specific columns from a factory and track every
 * request and active grant in one unified list.
 */
export default function Lightbox() {
  const { role } = useSession();
  const { lang, tr } = useLang();
  const labelOf = useFieldLabel();
  const [shown, setShown] = useState(8);
  const [askMore, setAskMore] = useState<
    { supplierMsp: string; recordType: string; period: string } | null
  >(null);
  const world = useApi(
    () => Promise.all([api.orgs(), api.grants(), api.requests(), api.records()]) as
      Promise<[Org[], Grant[], AccessRequest[], LedgerRecord[]]>,
    [],
  );

  return (
    <div className="lbx">
      <Result
        query={world}
        pendingLabel={tr('Reading what you hold', 'আপনার অনুমতি ও অনুরোধ লোড হচ্ছে')}
      >
        {([orgs, grants, requests, records]) => {
          const byId = new Map(records.map((r) => [r.record_id, r]));
          const newest = orderGrants(grants, requests);
          const items = mergeAsked(requests, newest, byId, labelOf, lang);
          return (
            <>
              <Ask
                factories={orgs.filter((o) => o.kind === 'factory' && o.on_document_channel)}
                periods={[...new Set(records.map((r) => r.period))].sort().reverse()}
                onSent={world.reload}
                org={role?.org ?? ''}
                prefill={askMore}
                onPrefilled={() => setAskMore(null)}
              />

              <aside className="lbx__side">
                <p className="stamp-type lbx__side-head">
                  {tr('What you asked for', 'আপনার অনুরোধ ও অনুমতি')}
                </p>
                {items.length === 0 ? (
                  <p className="small lbx__side-note">
                    {tr('You have not asked for anything yet.', 'এখনও কোনো নথির অনুরোধ করা হয়নি।')}
                  </p>
                ) : (
                  <ul className="reqlist">
                    {items.slice(0, shown).map((it) => (
                      <AskedRow key={it.key} item={it} onAskMore={setAskMore} />
                    ))}
                  </ul>
                )}

                {items.length > shown && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm lbx__morebtn"
                    onClick={() => setShown((n) => n + 8)}
                  >
                    {tr(
                      `Show ${Math.min(8, items.length - shown)} more`,
                      `আরও ${Math.min(8, items.length - shown)}টি দেখুন`,
                    )}
                  </button>
                )}
              </aside>
            </>
          );
        }}
      </Result>
    </div>
  );
}

/* ------------------------------------------------------------ one list ---- */

type Stage = 'waiting' | 'open' | 'refused' | 'ended';

interface Asked {
  key: string;
  org: string;
  field: string;
  what: string;
  purpose: string;
  stage: Stage;
  reason?: string;
  grantId?: string;
  recordId?: string;
  until?: string;
  again?: { supplierMsp: string; recordType: string; period: string };
}

const STAGE_WORD: Record<Stage, { en: string; bn: string }> = {
  waiting: { en: 'Waiting', bn: 'অপেক্ষমাণ' },
  open: { en: 'Active', bn: 'সক্রিয়' },
  refused: { en: 'Refused', bn: 'প্রত্যাখ্যাত' },
  ended: { en: 'Ended', bn: 'সমাপ্ত' },
};

const STAGE_TONE: Record<Stage, 'sealed' | 'pending' | 'broken' | 'inert'> = {
  waiting: 'pending',
  open: 'sealed',
  refused: 'inert',
  ended: 'broken',
};

function mergeAsked(
  requests: AccessRequest[],
  grants: Grant[],
  byId: Map<string, LedgerRecord>,
  labelOf: (recordType: string, field: string) => string,
  lang: Lang,
): Asked[] {
  const describe = (recordType: string, per: string) =>
    `${recordLabelLocalized(recordType, lang)}, ${period(per)}`;

  const byGrantId = new Map(grants.map((g) => [g.grant_id, g]));

  const fromRequests: Asked[] = requests.map((r) => {
    const stage: Stage =
      r.status === 'pending' ? 'waiting'
        : r.status === 'declined' ? 'refused'
          : r.grant_status === 'revoked' ? 'ended' : 'open';
    const grant = r.grant_id ? byGrantId.get(r.grant_id) : undefined;
    return {
      key: `r-${r.id}`,
      org: shortMsp(r.supplier_msp),
      field: labelOf(r.record_type, r.field_name),
      what: describe(r.record_type, r.period),
      purpose: localizedPurpose(r.purpose_code, lang),
      stage,
      reason: r.decline_reason ?? r.grant_revoked_reason ?? undefined,
      grantId: r.grant_status === 'active' ? r.grant_id ?? undefined : undefined,
      recordId: r.grant_record_id ?? undefined,
      until: stage === 'open' ? grant?.expires_at : undefined,
      again: {
        supplierMsp: r.supplier_msp,
        recordType: r.record_type,
        period: r.period,
      },
    };
  });

  const accountedFor = new Set(
    requests.map((r) => r.grant_id).filter((id): id is string => Boolean(id)),
  );

  const fromGrants: Asked[] = grants
    .filter((g) => !accountedFor.has(g.grant_id))
    .map((g) => {
      const record = byId.get(g.record_id);
      return {
        key: `g-${g.grant_id}`,
        org: shortMsp(g.owner_msp),
        field: labelOf(record?.record_type ?? '', g.field_name),
        what: record ? describe(record.record_type, record.period) : g.record_id,
        purpose: localizedPurpose(g.purpose_code, lang),
        stage: g.status === 'active' ? 'open' : g.status === 'revoked' ? 'ended' : 'refused',
        reason: g.revoked_reason ?? undefined,
        grantId: g.status === 'active' ? g.grant_id : undefined,
        recordId: g.record_id,
        until: g.status === 'active' ? g.expires_at : undefined,
        again: record
          ? {
            supplierMsp: g.owner_msp,
            recordType: record.record_type,
            period: record.period,
          }
          : undefined,
      };
    });

  const rank: Record<Stage, number> = { waiting: 0, open: 1, refused: 2, ended: 3 };
  return [...fromRequests, ...fromGrants].sort((a, b) => rank[a.stage] - rank[b.stage]);
}

function AskedRow({
  item, onAskMore,
}: {
  item: Asked;
  onAskMore: (from: NonNullable<Asked['again']>) => void;
}) {
  const { lang, tr } = useLang();
  const stageLabel = lang === 'bn' ? STAGE_WORD[item.stage].bn : STAGE_WORD[item.stage].en;

  return (
    <li>
      <div className={`reqrow reqrow--${item.stage}`}>
        <span className="reqrow__top">
          <span className="reqrow__org">{item.org}</span>
          <Seal tone={STAGE_TONE[item.stage]}>{stageLabel}</Seal>
        </span>

        <span className="reqrow__field">{item.field}</span>
        <span className="small reqrow__meta">
          {item.what} · {item.purpose}
          {item.until && ` · ${tr('until', 'মেয়াদ')} ${longDate(item.until)}`}
        </span>

        {item.reason && <span className="small reqrow__reason">{item.reason}</span>}

        <span className="reqrow__acts">
          {item.grantId && (
            <Link
              to={`/verify?grant=${encodeURIComponent(item.grantId)}`}
              className="reqrow__prove"
            >
              {tr('Open the file', 'নথি খুলুন')} <ArrowRight size={12} />
            </Link>
          )}
          {item.again && item.stage !== 'waiting' && (
            <button
              type="button"
              className="reqrow__more"
              onClick={() => onAskMore(item.again!)}
            >
              <Plus size={11} /> {tr('Ask for more from this', 'আরও তথ্য চান')}
            </button>
          )}
        </span>

        <Tech>
          {item.recordId && <span className="mono reqrow__doc">{item.recordId}</span>}
        </Tech>
      </div>
    </li>
  );
}

function templateFieldsFor(
  templates: EnterpriseTemplate[] | null,
  recordType: string,
): RequestableField[] {
  const tpl = templates?.find((t) => t.record_type === recordType);
  if (!tpl) return [];
  return tpl.columns.map((c) => {
    const kind: RequestableField['kind'] =
      c.kind === 'identity' || c.kind === 'open' || c.kind === 'sensitive'
        ? c.kind
        : 'sensitive';
    return {
      name: c.name,
      label: c.label,
      kind,
      requestable: kind !== 'identity',
    };
  });
}

function Ask({
  factories, periods, onSent, org, prefill, onPrefilled,
}: {
  factories: Org[];
  periods: string[];
  onSent: () => void;
  org: string;
  prefill: { supplierMsp: string; recordType: string; period: string } | null;
  onPrefilled: () => void;
}) {
  const { lang, tr } = useLang();
  const [supplier, setSupplier] = useState('');
  const [recordType, setRecordType] = useState('payroll_register');
  const [per, setPer] = useState(periods[0] ?? '2027-02');
  const [picked, setPicked] = useState<string[]>([]);
  const [purpose, setPurpose] = useState('ETH-WAGE-VERIFY');
  const [expires, setExpires] = useState('2028-12-31');
  const [sent, setSent] = useState<{ supplier: string; count: number; skipped: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);

  const fields = useApi(() => api.recordFields(), []);
  const templates = useApi(() => api.enterpriseTemplates().catch(() => [] as EnterpriseTemplate[]), []);

  useEffect(() => {
    setPicked([]);
    const suggested = DEFAULT_PURPOSE_FOR_TYPE[recordType];
    if (suggested) setPurpose(suggested);
  }, [recordType]);

  useEffect(() => {
    if (!prefill) return;
    setSupplier(prefill.supplierMsp);
    setRecordType(prefill.recordType);
    setPer(prefill.period);
    setPicked([]);
    setSent(null);
    onPrefilled();
  }, [prefill, onPrefilled]);

  // Prefer live columns from stored documents; fall back to enterprise CSV
  // schema templates so production_output and esg_utility_log stay requestable
  // even before a factory uploads its first register of that type.
  const storedFields = fields.data?.[recordType] ?? [];
  const allFields = storedFields.length > 0
    ? storedFields
    : templateFieldsFor(templates.data, recordType);
  const available = allFields.filter((f) => f.requestable);
  const blocked = allFields.filter((f) => !f.requestable);
  const periodOptions = periods.length > 0 ? periods : [per || '2027-02'];
  const ready = supplier !== '' && picked.length > 0 && per !== '';

  const toggle = (name: string) =>
    setPicked((current) =>
      current.includes(name) ? current.filter((c) => c !== name) : [...current, name]);

  const send = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const res = await api.ask({
        supplier_msp: supplier,
        record_type: recordType,
        period: per,
        purpose_code: purpose,
        field_names: picked,
        expires_at: `${expires}T00:00:00Z`,
      });
      setSent({
        supplier,
        count: res.ids.length,
        skipped: res.skipped.length,
      });
      setPicked([]);
      onSent();
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('The request was not sent.', 'অনুরোধটি পাঠানো যায়নি।')),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lbx__form">
      <p className="stamp-type lbx__eyebrow">{org}</p>
      <h1>{tr('Request documents', 'নথি অনুরোধ করুন')}</h1>
      <p className="lead lbx__constraint">
        {tr(
          'Ask a factory for the specific columns you need. Each column requires separate factory approval.',
          'কারখানার কাছ থেকে কেবল প্রয়োজনীয় কলামের তথ্য চান। প্রতিটি কলামের জন্য আলাদা অনুমোদন প্রয়োজন।',
        )}
      </p>

      {sent ? (
        <div className="lbx__sent">
          <Seal tone="pending">{tr('Sent', 'পাঠানো হয়েছে')}</Seal>
          <h3 className="lbx__sent-head">
            {tr(
              `Your request is with ${shortMsp(sent.supplier)}.`,
              `আপনার অনুরোধ ${shortMsp(sent.supplier)}-এ পাঠানো হয়েছে।`,
            )}
          </h3>
          <p className="small lbx__sent-body">
            {tr(
              `${sent.count} column request${sent.count === 1 ? '' : 's'} delivered. Their decision will appear in your list.${sent.skipped > 0 ? ` (${sent.skipped} already pending and skipped.)` : ''}`,
              `${sent.count}টি কলামের অনুরোধ পৌঁছে গেছে। কারখানার সিদ্ধান্ত আপনার তালিকায় দেখা যাবে।`,
            )}
          </p>
          <button
            type="button"
            className="btn btn--secondary btn--md"
            onClick={() => setSent(null)}
          >
            {tr('Ask for another', 'আরেকটি অনুরোধ করুন')}
          </button>
        </div>
      ) : (
        <form
          className="lbx__fields"
          onSubmit={(e) => { e.preventDefault(); void send(); }}
        >
          <Field label={tr('Which factory', 'কোন কারখানা')} id="supplier">
            <select
              id="supplier"
              className="input"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
            >
              <option value="">{tr('Choose a factory…', 'কারখানা নির্বাচন করুন…')}</option>
              {factories.map((f) => (
                <option key={f.msp_id} value={f.msp_id}>{f.name}</option>
              ))}
            </select>
          </Field>

          <div className="lbx__pair">
            <Field label={tr('Document type', 'নথির ধরন')} id="rtype">
              <select
                id="rtype"
                className="input"
                value={recordType}
                onChange={(e) => setRecordType(e.target.value)}
              >
                {Object.keys(RECORD_LABEL).map((k) => (
                  <option key={k} value={k}>{recordLabelLocalized(k, lang)}</option>
                ))}
              </select>
            </Field>
            <Field label={tr('Which month', 'কোন মাস')} id="period">
              <select
                id="period"
                className="input"
                value={per}
                onChange={(e) => setPer(e.target.value)}
              >
                {periodOptions.map((p) => (
                  <option key={p} value={p}>{period(p)}</option>
                ))}
              </select>
            </Field>
          </div>

          <fieldset className="picker">
            <legend className="field__label">{tr('Which figures', 'কোন কলামগুলো প্রয়োজন')}</legend>
            <p className="field__hint small">
              {tr(
                'The factory approves or declines each column separately.',
                'কারখানা প্রতিটি কলাম আলাদাভাবে অনুমোদন বা প্রত্যাখ্যান করে।',
              )}
            </p>
            {available.length === 0 ? (
              <p className="small lbx__side-note">
                {tr(
                  'No requestable columns are registered for this document type yet.',
                  'এই ধরনের নথির জন্য এখনও কোনো অনুরোধযোগ্য কলাম নিবন্ধিত নেই।',
                )}
              </p>
            ) : (
              <div className="picker__grid">
                {available.map((f) => (
                  <label key={f.name} className="picker__item">
                    <input
                      type="checkbox"
                      checked={picked.includes(f.name)}
                      onChange={() => toggle(f.name)}
                    />
                    <span>{f.label}</span>
                  </label>
                ))}
              </div>
            )}
            {picked.length > 0 && (
              <p className="small picker__count">
                {tr(`${picked.length} selected.`, `${picked.length}টি নির্বাচিত।`)}
              </p>
            )}
          </fieldset>

          {blocked.length > 0 && (
            <p className="small lbx__blocked">
              {tr(
                `${blocked.map((f) => f.label).join(', ')} cannot be requested because they identify individual workers.`,
                `${blocked.map((f) => f.label).join(', ')} চাওয়া যাবে না, কারণ এতে কর্মীর ব্যক্তিগত পরিচয় থাকে।`,
              )}
            </p>
          )}

          <Field
            label={tr('What you need it for', 'অনুরোধের উদ্দেশ্য')}
            id="purpose"
            hint={tr('The factory sees this reason.', 'কারখানা এই উদ্দেশ্য দেখতে পায়।')}
          >
            <select
              id="purpose"
              className="input"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
            >
              {Object.keys(EXTRA_PURPOSES).map((code) => (
                <option key={code} value={code}>{localizedPurpose(code, lang)}</option>
              ))}
            </select>
          </Field>

          <Field
            label={tr('Permission ends on', 'অনুমতির মেয়াদ শেষ')}
            id="expiry"
            hint={tr('Access expires automatically after this date.', 'এই তারিখের পর অনুমতি স্বয়ংক্রিয়ভাবে বন্ধ হবে।')}
          >
            <input
              id="expiry"
              className="input"
              type="date"
              value={expires}
              onChange={(e) => setExpires(e.target.value)}
            />
          </Field>

          {failure && <Failed error={failure} />}

          <button type="submit" className="btn btn--primary btn--lg" disabled={!ready || busy}>
            {busy
              ? tr('Sending…', 'পাঠানো হচ্ছে…')
              : tr(
                `Send the request${picked.length > 1 ? ` (${picked.length} figures)` : ''}`,
                `অনুরোধ পাঠান${picked.length > 1 ? ` (${picked.length}টি কলাম)` : ''}`,
              )}{' '}
            <ArrowRight size={16} />
          </button>
          {!ready && (
            <p className="small lbx__why">
              {tr(
                'Choose a factory and tick at least one figure before sending.',
                'পাঠানোর আগে একটি কারখানা এবং অন্তত একটি কলাম নির্বাচন করুন।',
              )}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

