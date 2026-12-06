import { AlertTriangle, Check, Lock, Search, Upload as UploadIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { AbsenceProof } from '../components/AbsenceProof';
import { CompletenessChecker } from '../components/CompletenessChecker';
import { SealActions } from '../components/SealActions';
import { Tech } from '../components/Tech';
import { Empty, Failed, Result } from '../components/states';
import { Drawer, DrawerHead, PageHead, Seal } from '../components/ui';
import {
  ApiError, PURPOSE_LABEL, api, recordLabel, shortMsp,
  type Grant, type LedgerRecord, type Org, type PeriodSeal,
} from '../lib/api';
import { commas, longDate, period as periodName } from '../lib/format';
import { recordLabelLocalized, useLang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { useApi } from '../lib/useApi';
import './periods.css';

const ALL_PURPOSES: { code: string; en: string; bn: string }[] = [
  { code: 'ETH-WAGE-VERIFY', en: PURPOSE_LABEL['ETH-WAGE-VERIFY'], bn: 'সঠিক মজুরি প্রদান যাচাই' },
  { code: 'MACH-SAFETY-CHECK', en: PURPOSE_LABEL['MACH-SAFETY-CHECK'], bn: 'মেশিনের নিরাপত্তা যাচাই' },
  { code: 'REACH-COMPLIANCE', en: PURPOSE_LABEL['REACH-COMPLIANCE'], bn: 'কেমিক্যাল ও ZDHC বিধি যাচাই' },
  { code: 'CERT-SAFETY-AUDIT', en: 'Checking safety & certificate validity', bn: 'নিরাপত্তা ও সনদপত্র অডিট' },
  { code: 'PROD-CAPACITY-VERIFY', en: 'Checking production & line capacity', bn: 'উৎপাদন ও সাব-কন্ট্রাক্টিং যাচাই' },
  { code: 'ESG-LEED-VERIFY', en: 'Checking LEED solar, water & ESG logs', bn: 'LEED ও পরিবেশগত তথ্য যাচাই' },
];

function defaultPurposeFor(recordType: string): string {
  switch (recordType) {
    case 'payroll_register': return 'ETH-WAGE-VERIFY';
    case 'machine_maintenance': return 'MACH-SAFETY-CHECK';
    case 'chemical_inventory': return 'REACH-COMPLIANCE';
    case 'safety_inspection':
    case 'compliance_certificate': return 'CERT-SAFETY-AUDIT';
    case 'production_output': return 'PROD-CAPACITY-VERIFY';
    case 'esg_utility_log': return 'ESG-LEED-VERIFY';
    default: return 'ETH-WAGE-VERIFY';
  }
}

/**
 * Identify late records committed after a period seal was reopened,
 * handling both wall-clock seals and future-dated corpus seals cleanly.
 */
function findLateRecords(seal: PeriodSeal, bucketRecords: LedgerRecord[]): LedgerRecord[] {
  const sorted = [...bucketRecords].sort((a, b) => a.record_id.localeCompare(b.record_id));
  const lastReopen = seal.reopenings?.[seal.reopenings.length - 1];
  const since = lastReopen?.reopened_at ?? seal.sealed_at;

  if (!lastReopen || lastReopen.reopened_at >= seal.sealed_at) {
    const byTime = sorted.filter((r) => r.committed_at >= since);
    if (byTime.length > 0) return byTime;
  } else {
    const newlyAdded = sorted.filter(
      (r) =>
        r.committed_at > seal.sealed_at
        || (r.committed_at >= lastReopen.reopened_at
          && (r.record_id.startsWith('doc-ui-') || !r.committed_at.endsWith('T09:00:00Z'))),
    );
    if (newlyAdded.length > 0) return newlyAdded;
  }

  if (sorted.length > seal.record_count) {
    return sorted.slice(seal.record_count);
  }
  return [];
}

/**
 * Month-end period seals and completeness verification.
 *
 * Factories close open months, reopen and amend late filings via the 3-step
 * workflow, and see who holds each document. Buyers and auditors verify that
 * every sealed document in a month was disclosed without silent withholding.
 */
export default function Periods() {
  const { role } = useSession();
  const { lang, tr } = useLang();
  const verifier = role?.id === 'buyer' || role?.id === 'auditor';
  const world = useApi(
    () => Promise.all([api.seals(), api.records(), api.grants(), api.orgs()]) as
      Promise<[PeriodSeal[], LedgerRecord[], Grant[], Org[]]>,
    [],
  );
  const [picked, setPicked] = useState<string | null>(null);
  const [amendingSeal, setAmendingSeal] = useState<PeriodSeal | null>(null);

  return (
    <div className="periods">
      <PageHead
        eyebrow={role?.org ?? ''}
        title={
          verifier
            ? tr('Monthly completeness', 'মাসিক সম্পূর্ণতা যাচাই')
            : tr('Month-end closing', 'মাস সমাপনী সিল')
        }
        lede={
          verifier
            ? tr(
              'Check that you were shown every document in a closed month.',
              'সিলকৃত মাসের প্রতিটি নথি আপনাকে দেখানো হয়েছে কি না যাচাই করুন।',
            )
            : tr(
              'Closing a month locks how many documents it holds. A late document shows as a visible correction.',
              'মাস ক্লোজ করলে মোট নথির সংখ্যা লক হয়। বিলম্বিত নথি সংশোধনী হিসেবে দৃশ্যমান থাকে।',
            )
        }
      />

      <Result
        query={world}
        pendingLabel={tr('Loading months', 'মাসের তথ্য লোড হচ্ছে')}
        isEmpty={([seals]) => verifier && seals.length === 0}
        empty={{
          title: tr('No closed months yet', 'এখনও কোনো মাস সিল করা হয়নি'),
          detail: tr(
            'You see a month once a factory shares a document from it.',
            'কারখানা কোনো নথি শেয়ার করলে সেই মাস এখানে দেখা যাবে।',
          ),
        }}
      >
        {([seals, records, grants, orgs]) => {
          const recordsIn = (bucket: string) =>
            records
              .filter((r) => r.bucket === bucket)
              .sort((a, b) => a.record_id.localeCompare(b.record_id));
          const inBucket = (bucket: string) =>
            recordsIn(bucket).map((r) => r.record_id);

          const sealOf = new Map(seals.map((s) => [s.bucket, s]));
          const reopenedSeals = seals.filter((s) => s.status === 'reopened');

          const buckets = verifier
            ? seals.map((s) => s.bucket)
            : [...new Set([...seals.map((s) => s.bucket), ...records.map((r) => r.bucket)])].sort();

          const label = (bucket: string) => {
            const seal = sealOf.get(bucket);
            const [, site, recordType, per] = bucket.split('|');
            const held = inBucket(bucket).length;
            const suffix = !seal
              ? ` · ${tr('not closed yet', 'এখনও ক্লোজ হয়নি')}`
              : seal.status === 'reopened'
                ? ` · ${tr('reopened for amendment', 'সংশোধনের জন্য খোলা')}`
                : held < seal.record_count
                  ? ` · ${seal.record_count - held} ${tr('missing', 'অনুপস্থিত')}`
                  : '';
            return `${site} · ${recordLabelLocalized(recordType, lang)} · ${periodName(per)}${suffix}`;
          };

          const short = seals.find(
            (s) => s.status === 'sealed' && inBucket(s.bucket).length < s.record_count,
          );
          const shortCount = seals.filter(
            (s) => s.status === 'sealed' && inBucket(s.bucket).length < s.record_count,
          ).length;

          const currentBucket = buckets.find((b) => b === picked)
            ?? reopenedSeals[0]?.bucket
            ?? short?.bucket
            ?? buckets[0];
          const current = currentBucket ? sealOf.get(currentBucket) ?? null : null;

          if (!currentBucket) {
            return (
              <Empty
                title={tr('Nothing to show yet', 'দেখানোর মতো কিছু নেই')}
                detail={tr(
                  'Upload a document and its month shows here.',
                  'একটি নথি আপলোড করলে তার মাস এখানে দেখা যাবে।',
                )}
              />
            );
          }

          return (
            <>
              {/* Guided 3-step late-record amendment & re-seal banner whenever any seal is reopened. */}
              {role?.id === 'factory' && reopenedSeals.length > 0 && (
                <section
                  className="periods__reopened"
                  aria-label={tr('Late-record amendment workflow', 'বিলম্বিত নথি সংশোধন প্রক্রিয়া')}
                >
                  <div className="periods__reohead">
                    <AlertTriangle size={16} />
                    <div>
                      <p className="periods__reotitle">
                        {tr(
                          `${reopenedSeals.length} reopened month${reopenedSeals.length === 1 ? '' : 's'} waiting to be re-sealed`,
                          `${reopenedSeals.length}টি পুনরায় খোলা মাস পুনরায় সিল করার অপেক্ষায়`,
                        )}
                      </p>
                      <p className="small dim">
                        {tr(
                          'Step 1: Reopen month -> Step 2: Upload late register -> Step 3: Complete amendment & re-seal month.',
                          'ধাপ ১: মাস খুলুন -> ধাপ ২: বিলম্বিত রেজিস্টার আপলোড -> ধাপ ৩: সংশোধন সম্পন্ন ও পুনরায় সিল করুন।',
                        )}
                      </p>
                    </div>
                  </div>

                  <ul className="periods__reolist">
                    {reopenedSeals.map((s) => {
                      const heldInBucket = recordsIn(s.bucket);
                      const late = findLateRecords(s, heldInBucket);
                      const [, , , per] = s.bucket.split('|');
                      const uploadHref =
                        '/factory/upload?type=' + encodeURIComponent(s.record_type)
                        + '&period=' + encodeURIComponent(per)
                        + '&site=' + encodeURIComponent(s.site);

                      return (
                        <li key={s.bucket} className="periods__reocard">
                          <div className="periods__reoinfo">
                            <div className="periods__reotop">
                              <Seal tone="pending">{tr('Reopened', 'পুনরায় খোলা')}</Seal>
                              <strong>
                                {recordLabelLocalized(s.record_type, lang)} · {s.site} · {periodName(s.period)}
                              </strong>
                            </div>
                            <p className="small dim">
                              {tr(
                                `Previously sealed at ${commas(s.record_count)} documents · Currently holds ${commas(heldInBucket.length)} documents.`,
                                `পূর্বে সিলকৃত: ${commas(s.record_count)}টি নথি · বর্তমানে আছে: ${commas(heldInBucket.length)}টি নথি।`,
                              )}
                            </p>
                          </div>

                          <div className="periods__reoactions">
                            <Link to={uploadHref} className="btn btn--secondary btn--sm">
                              <UploadIcon size={13} />
                              {tr('Upload late register', 'বিলম্বিত নথি আপলোড')}
                            </Link>
                            <button
                              type="button"
                              className="btn btn--primary btn--sm"
                              onClick={() => setAmendingSeal(s)}
                            >
                              <Lock size={13} />
                              {late.length > 0
                                ? tr(
                                  `Complete amendment & re-seal month (+${late.length})`,
                                  `সংশোধন সম্পন্ন ও পুনরায় সিল করুন (+${late.length})`,
                                )
                                : tr(
                                  'Complete amendment & re-seal month',
                                  'সংশোধন সম্পন্ন ও পুনরায় সিল করুন',
                                )}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {role?.id === 'factory' && (
                <section className="periods__section">
                  <SealActions
                    records={records}
                    seals={seals}
                    onChange={world.reload}
                    showReopened={false}
                  />
                </section>
              )}

              <section className="periods__section">
                <h2 className="periods__h2">
                  {verifier
                    ? tr('Check a month', 'একটি মাস যাচাই করুন')
                    : tr('Who can see each month', 'প্রতিটি মাসে কার অ্যাক্সেস আছে')}
                </h2>
                <div className="periods__picker">
                  <label className="periods__pick">
                    <span className="stamp-type">{tr('Month', 'মাস')}</span>
                    <select
                      className="input"
                      value={currentBucket}
                      onChange={(e) => setPicked(e.target.value)}
                    >
                      {buckets.map((b) => (
                        <option key={b} value={b}>{label(b)}</option>
                      ))}
                    </select>
                  </label>
                  {verifier && shortCount > 0 && (
                    <p className="small periods__hint">
                      {tr(
                        `${shortCount} of ${seals.length} months are missing documents.`,
                        `${seals.length}টির মধ্যে ${shortCount}টি মাসে নথি অনুপস্থিত রয়েছে।`,
                      )}
                    </p>
                  )}
                  {role?.id === 'factory' && current?.status === 'reopened' && (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => setAmendingSeal(current)}
                    >
                      <Lock size={13} />
                      {tr('Complete amendment & re-seal month', 'সংশোধন সম্পন্ন ও পুনরায় সিল করুন')}
                    </button>
                  )}
                </div>

                {verifier && current ? (
                  <CompletenessChecker
                    key={current.bucket}
                    seal={current}
                    given={recordsIn(current.bucket)}
                    grants={grants.filter(
                      (g) => g.status === 'active'
                        && recordsIn(current.bucket).some((r) => r.record_id === g.record_id),
                    )}
                    readsEverything={role?.id === 'auditor'}
                  />
                ) : (
                  <WhoHolds
                    key={currentBucket}
                    bucket={currentBucket}
                    seal={current}
                    held={recordsIn(currentBucket)}
                    records={records}
                    grants={grants}
                    orgs={orgs}
                    onChange={world.reload}
                  />
                )}
              </section>

              <section className="periods__section">
                <h2 className="periods__h2">{tr('Closed months', 'সিলকৃত মাসসমূহ')}</h2>
                {seals.length === 0 ? (
                  <Empty title={tr('Nothing closed yet', 'এখনও কোনো মাস সিল হয়নি')} />
                ) : (
                  <ClosedList
                    seals={seals}
                    canAmend={role?.id === 'factory'}
                    onAmend={(s) => setAmendingSeal(s)}
                  />
                )}
              </section>

              {role?.id === 'auditor' && (
                <section className="periods__section">
                  <h2 className="periods__h2">
                    {tr(
                      'Check a certificate was never issued',
                      'কোনো সনদপত্র কখনো জারি হয়নি কি না যাচাই করুন',
                    )}
                  </h2>
                  <AbsenceProof />
                </section>
              )}

              {amendingSeal && (
                <AmendSealDrawer
                  key={amendingSeal.bucket}
                  seal={amendingSeal}
                  bucketRecords={recordsIn(amendingSeal.bucket)}
                  onClose={() => setAmendingSeal(null)}
                  onAmended={() => {
                    setAmendingSeal(null);
                    world.reload();
                  }}
                />
              )}
            </>
          );
        }}
      </Result>
    </div>
  );
}

function AmendSealDrawer({
  seal,
  bucketRecords,
  onClose,
  onAmended,
}: {
  seal: PeriodSeal;
  bucketRecords: LedgerRecord[];
  onClose: () => void;
  onAmended: () => void;
}) {
  const { lang, tr } = useLang();
  const detectedLate = findLateRecords(seal, bucketRecords);
  const [chosen, setChosen] = useState<string[]>(() =>
    detectedLate.map((r) => r.record_id),
  );
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);

  const [, , , per] = seal.bucket.split('|');
  const uploadHref =
    '/factory/upload?type=' + encodeURIComponent(seal.record_type)
    + '&period=' + encodeURIComponent(per)
    + '&site=' + encodeURIComponent(seal.site);

  const submit = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await api.amendSeal(seal.bucket, chosen, reason.trim());
      onAmended();
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('Could not complete amendment.', 'সংশোধন সম্পন্ন করা যায়নি।')),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      label={`Complete amendment for ${seal.bucket}`}
      onClose={onClose}
    >
      <DrawerHead
        eyebrow={`${recordLabelLocalized(seal.record_type, lang)} · ${seal.site} · ${periodName(seal.period)}`}
        title={tr('Complete amendment & re-seal month', 'সংশোধন সম্পন্ন ও পুনরায় সিল করুন')}
        onClose={onClose}
      />

      <div className="periods__amendform">
        <p className="small">
          {tr(
            `Previously sealed at ${commas(seal.record_count)} documents. Select the late record(s) to include and state why they arrived after closing.`,
            `পূর্বে ${commas(seal.record_count)}টি নথিতে সিল ছিল। বিলম্বিত নথি নির্বাচন করুন এবং কারণ উল্লেখ করে মাসটি পুনরায় সিল করুন।`,
          )}
        </p>

        {detectedLate.length === 0 ? (
          <div className="periods__amendwarn">
            <p className="small">
              {tr(
                'No new late document uploaded since reopening. Upload the late CSV register first, then return here to re-seal.',
                'পুনরায় খোলার পর নতুন কোনো বিলম্বিত নথি আপলোড করা হয়নি। আগে নথিটি আপলোড করুন, তারপর পুনরায় সিল করুন।',
              )}
            </p>
            <Link to={uploadHref} className="btn btn--secondary btn--sm">
              <UploadIcon size={13} /> {tr('Upload late register', 'বিলম্বিত নথি আপলোড করুন')}
            </Link>
          </div>
        ) : (
          <fieldset className="whoholds__set">
            <legend className="stamp-type">
              {tr('Late records to add to this seal', 'সিলে যুক্ত করার জন্য বিলম্বিত নথি')}
            </legend>
            <div className="periods__amendlist">
              {detectedLate.map((r) => {
                const checked = chosen.includes(r.record_id);
                return (
                  <label key={r.record_id} className="periods__amenditem">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setChosen(
                          e.target.checked
                            ? [...chosen, r.record_id]
                            : chosen.filter((id) => id !== r.record_id),
                        );
                      }}
                    />
                    <div>
                      <p className="mono small">{r.record_id}</p>
                      <p className="small dim">
                        {commas(r.row_count)} {tr('rows', 'সারি')} · {longDate(r.committed_at)}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        <label className="whoholds__field">
          <span className="stamp-type">{tr('Reason for amendment', 'সংশোধনের কারণ')}</span>
          <input
            className="input"
            value={reason}
            placeholder={tr(
              'Late overtime sheet received from finishing line...',
              'ফিনিশিং লাইন থেকে বিলম্বে প্রাপ্ত ওভারটাইম শিট...',
            )}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>

        {reason.trim().length < 4 && (
          <p className="small dim">
            {tr('Enter at least 4 characters explaining the amendment.', 'কমপক্ষে ৪ অক্ষরের কারণ লিখুন।')}
          </p>
        )}

        {failure && <Failed error={failure} />}

        <div className="whoholds__formrow">
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={busy || chosen.length === 0 || reason.trim().length < 4}
            onClick={() => void submit()}
          >
            <Check size={13} />
            {busy
              ? tr('Re-sealing...', 'সিল হচ্ছে...')
              : tr('Complete amendment & re-seal month', 'সংশোধন সম্পন্ন ও পুনরায় সিল করুন')}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
            {tr('Cancel', 'বাতিল')}
          </button>
        </div>
      </div>
    </Drawer>
  );
}

/** Compact list of closed and reopened months with expandable amendment history. */
function ClosedList({
  seals,
  canAmend = false,
  onAmend,
}: {
  seals: PeriodSeal[];
  canAmend?: boolean;
  onAmend?: (seal: PeriodSeal) => void;
}) {
  const { lang, tr } = useLang();
  const [open, setOpen] = useState<string | null>(null);
  const ordered = [...seals].sort(
    (a, b) => b.period.localeCompare(a.period) || a.bucket.localeCompare(b.bucket),
  );

  return (
    <ul className="closed">
      {ordered.map((seal) => {
        const [, site, recordType, per] = seal.bucket.split('|');
        const corrections = seal.amendments.length;
        const isReopened = seal.status === 'reopened';
        const expanded = open === seal.bucket;
        return (
          <li
            key={seal.bucket}
            className={`closed__row ${corrections || isReopened ? 'has-fixes' : ''}`}
          >
            <div className="closed__main">
              <span className="closed__what">
                {recordLabelLocalized(recordType, lang)} · {site}
              </span>
              <span className="closed__when">{periodName(per)}</span>
              <span className="small closed__count">
                {tr(
                  `${commas(seal.record_count)} document${seal.record_count === 1 ? '' : 's'}`,
                  `${commas(seal.record_count)}টি নথি`,
                )}
              </span>
              {isReopened ? (
                canAmend && onAmend ? (
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => onAmend(seal)}
                  >
                    <Lock size={12} /> {tr('Complete amendment & re-seal', 'পুনরায় সিল করুন')}
                  </button>
                ) : (
                  <Seal tone="pending">{tr('Reopened', 'পুনরায় খোলা')}</Seal>
                )
              ) : corrections > 0 ? (
                <button
                  type="button"
                  className="closed__fixes"
                  onClick={() => setOpen(expanded ? null : seal.bucket)}
                  aria-expanded={expanded}
                >
                  {tr(
                    `${corrections} correction${corrections === 1 ? '' : 's'}`,
                    `${corrections}টি সংশোধনী`,
                  )}
                </button>
              ) : (
                <span className="small closed__clean" />
              )}
            </div>
            {expanded && (
              <ol className="closed__fixlist">
                {seal.amendments.map((a) => (
                  <li key={a.version}>
                    <p className="closed__fixreason">{a.reason}</p>
                    <p className="small closed__fixmeta">
                      {longDate(a.amended_at)} ·{' '}
                      {tr(
                        `was ${a.previous_count} documents`,
                        `আগে ছিল ${a.previous_count}টি নথি`,
                      )}
                      <Tech> · {tr('added', 'যুক্ত')} {a.added.join(', ')}</Tech>
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function shortRef(recordId: string): string {
  const tail = recordId.split('-').pop() ?? recordId;
  return `#${tail}`;
}

/**
 * Factory view of who currently holds grants in one month, with a direct
 * drawer to share an undisclosed document across counterparties and columns.
 */
function WhoHolds({
  bucket, seal, held, records, grants, orgs, onChange,
}: {
  bucket: string;
  /** Null while the period is still open without a seal. */
  seal: PeriodSeal | null;
  /** Every committed record in this bucket. */
  held: LedgerRecord[];
  records: LedgerRecord[];
  grants: Grant[];
  orgs: Org[];
  onChange: () => void;
}) {
  const { lang, tr } = useLang();
  const [, site, recordType, per] = bucket.split('|');
  const heldIds = held.map((r) => r.record_id);
  const inPeriod = new Set(heldIds);
  const typeOf = new Map(records.map((r) => [r.record_id, r.record_type]));

  const holdersOf = new Map<string, string[]>();
  const live = new Map<string, number>();
  const ended = new Map<string, number>();
  for (const g of grants) {
    if (!inPeriod.has(g.record_id)) continue;
    if (g.status === 'active') {
      holdersOf.set(g.record_id, [...(holdersOf.get(g.record_id) ?? []), g.requester_msp]);
      live.set(g.requester_msp, (live.get(g.requester_msp) ?? 0) + 1);
    } else {
      ended.set(g.requester_msp, (ended.get(g.requester_msp) ?? 0) + 1);
    }
  }
  const holders = [...new Set([...live.keys(), ...ended.keys()])].sort();
  const undisclosed = heldIds.filter((id) => !holdersOf.has(id));
  const shared = held.length - undisclosed.length;

  const counterparties = orgs.filter((o) => !o.is_you && o.on_document_channel);
  const sameType = grants.filter((g) => typeOf.get(g.record_id) === recordType);
  const sibling = grants.find((g) => inPeriod.has(g.record_id) && g.status === 'active')
    ?? sameType.find((g) => g.status === 'active')
    ?? sameType[0];

  const [opening, setOpening] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState<'all' | 'shared' | 'unshared'>('all');
  const [shownRecords, setShownRecords] = useState(12);
  const [parties, setParties] = useState<string[]>(
    () => (sibling?.requester_msp ? [sibling.requester_msp] : []),
  );
  const columns = useApi(() => api.recordFields(), []);
  const shareable = (columns.data?.[recordType ?? ''] ?? []).filter((f) => f.requestable);
  const blockedFields = (columns.data?.[recordType ?? ''] ?? []).filter((f) => !f.requestable);
  const [partial, setPartial] = useState<string | null>(null);

  const [fields, setFields] = useState<string[]>(() =>
    sibling?.field_name ? [sibling.field_name] : [],
  );
  // Always initialize to a real valid purpose code so the Share button works immediately.
  const [purpose, setPurpose] = useState(
    () => sibling?.purpose_code || defaultPurposeFor(recordType ?? ''),
  );
  const [until, setUntil] = useState(() => (sibling?.expires_at ?? '2028-12-31').slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);

  const purposeOptions = ALL_PURPOSES.some((p) => p.code === purpose)
    ? ALL_PURPOSES
    : [...ALL_PURPOSES, { code: purpose, en: purpose, bn: purpose }];

  const ready = parties.length > 0 && fields.length > 0 && purpose.trim() !== '' && until !== '';

  const disclose = async (recordId: string) => {
    setBusy(true);
    setFailure(null);
    setPartial(null);

    const pairs = parties.flatMap((msp) => fields.map((name) => ({ msp, name })));
    const failed: string[] = [];
    let written = 0;

    for (const pair of pairs) {
      try {
        await api.grant({
          record_id: recordId,
          requester_msp: pair.msp,
          purpose_code: purpose.trim(),
          field_name: pair.name,
          expires_at: `${until}T00:00:00Z`,
        });
        written += 1;
      } catch (err) {
        const why = err instanceof ApiError
          ? err.message
          : tr('refused', 'প্রত্যাখ্যাত');
        failed.push(`${shortMsp(pair.msp)} · ${pair.name}: ${why}`);
      }
    }

    setBusy(false);
    if (failed.length === 0) {
      setOpening(null);
      setPartial(null);
    } else {
      setPartial(
        `${written}/${pairs.length} ${tr('released', 'অনুমোদিত')}. ${failed.join(' ')}`,
      );
    }
    onChange();
  };

  const toggleParty = (msp: string) =>
    setParties((c) => (c.includes(msp) ? c.filter((x) => x !== msp) : [...c, msp]));
  const toggleField = (name: string) =>
    setFields((c) => (c.includes(name) ? c.filter((x) => x !== name) : [...c, name]));

  const totalGrantsToWrite = parties.length * fields.length;

  return (
    <div className="whoholds">
      <div className="whoholds__records">
        <p className="stamp-type whoholds__label">
          {tr('What this month holds', 'এই মাসের নথিসমূহ')}
        </p>
        <p className="small whoholds__summary">
          {shared === 0
            ? tr(
              `${commas(held.length)} document${held.length === 1 ? '' : 's'}, none shared yet.`,
              `মোট ${commas(held.length)}টি নথি, এখনও কোনোটি শেয়ার করা হয়নি।`,
            )
            : tr(
              `${commas(held.length)} document${held.length === 1 ? '' : 's'}, ${commas(shared)} shared.`,
              `মোট ${commas(held.length)}টি নথি, ${commas(shared)}টি শেয়ার করা হয়েছে।`,
            )}
        </p>

        <div className="whoholds__tools">
          <label className="whoholds__search">
            <span className="visually-hidden">{tr('Find a document', 'নথি খুঁজুন')}</span>
            <Search size={13} aria-hidden="true" />
            <input
              className="input"
              type="search"
              value={query}
              placeholder={tr('Find a document...', 'নথি খুঁজুন...')}
              onChange={(e) => { setQuery(e.target.value); setShownRecords(12); }}
            />
          </label>
          {shared > 0 && shared < held.length && (
            <select
              className="input whoholds__filter"
              value={only}
              onChange={(e) => {
                setOnly(e.target.value as 'all' | 'shared' | 'unshared');
                setShownRecords(12);
              }}
              aria-label={tr('Filter documents', 'নথি বাছাই')}
            >
              <option value="all">{tr(`All ${commas(held.length)}`, `সব (${commas(held.length)})`)}</option>
              <option value="shared">{tr(`Shared (${commas(shared)})`, `শেয়ারকৃত (${commas(shared)})`)}</option>
              <option value="unshared">
                {tr(
                  `Not shared (${commas(held.length - shared)})`,
                  `শেয়ার হয়নি (${commas(held.length - shared)})`,
                )}
              </option>
            </select>
          )}
        </div>

        {(() => {
          const needle = query.trim().toLowerCase();
          const matching = held.filter((r) => {
            if (needle) {
              const hay = [
                r.record_id,
                recordLabel(r.record_type),
                recordLabelLocalized(r.record_type, lang),
                r.site,
              ].join(' ').toLowerCase();
              if (!hay.includes(needle)) return false;
            }
            const to = holdersOf.get(r.record_id) ?? [];
            if (only === 'shared') return to.length > 0;
            if (only === 'unshared') return to.length === 0;
            return true;
          });

          if (matching.length === 0) {
            return (
              <p className="small whoholds__note">
                {tr('Nothing here matches that.', 'এর সাথে কোনো নথি মেলেনি।')}
              </p>
            );
          }

          return (
            <>
              <ul className="whoholds__ids">
                {matching.slice(0, shownRecords).map((r) => {
                  const to = holdersOf.get(r.record_id) ?? [];
                  return (
                    <li key={r.record_id} className="whoholds__id">
                      <span className="whoholds__doc">
                        <span className="whoholds__docname">
                          <Link to={`/factory/records/${encodeURIComponent(r.record_id)}`}>
                            {recordLabelLocalized(r.record_type, lang)} {shortRef(r.record_id)}
                          </Link>
                        </span>
                        <span className="small whoholds__docmeta">
                          {commas(r.row_count)} {tr('rows', 'সারি')}
                          {r.witnesses.length > 0 && ` · ${tr('counter-signed', 'কাউন্টার-স্বাক্ষরিত')}`}
                          {r.status === 'superseded' && ` · ${tr('replaced by a newer version', 'নতুন সংস্করণে প্রতিস্থাপিত')}`}
                          <Tech> · <span className="mono">{r.record_id}</span></Tech>
                        </span>
                      </span>
                      {to.length > 0 ? (
                        <span className="small whoholds__to">
                          {to.length === 1
                            ? shortMsp(to[0])
                            : tr(`${to.length} holders`, `${to.length}টি প্রতিষ্ঠান`)}
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="whoholds__disclose small"
                          onClick={() => {
                            setFailure(null);
                            setPartial(null);
                            setOpening(r.record_id);
                          }}
                        >
                          {tr('share this one', 'এটি শেয়ার করুন')}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>

              {matching.length > shownRecords && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm whoholds__more"
                  onClick={() => setShownRecords((n) => n + 20)}
                >
                  {tr(
                    `Show ${Math.min(20, matching.length - shownRecords)} more`,
                    `আরও ${Math.min(20, matching.length - shownRecords)}টি দেখুন`,
                  )}
                </button>
              )}
              {matching.length < held.length && (
                <p className="small whoholds__note">
                  {tr(
                    `${commas(matching.length)} of ${commas(held.length)} shown.`,
                    `${commas(held.length)}টির মধ্যে ${commas(matching.length)}টি দেখাচ্ছে।`,
                  )}
                </p>
              )}
            </>
          );
        })()}

        {failure && <Failed error={failure} />}
      </div>

      <div className="whoholds__panel">
        <p className="stamp-type whoholds__head">
          {tr('Who can see this month', 'এই মাসে কারা দেখতে পারে')}
        </p>
        <p className="whoholds__count">
          <span className="whoholds__n">{commas(seal ? seal.record_count : held.length)}</span>
          <span className="small">
            {seal ? (
              <>
                {tr(
                  `documents in ${recordLabel(recordType)}, ${periodName(per)} · ${site}`,
                  `${recordLabelLocalized(recordType, lang)}, ${periodName(per)} · ${site}`,
                )}
                <Tech> · {tr(`version ${seal.version}`, `সংস্করণ ${seal.version}`)}</Tech>
              </>
            ) : (
              <>
                {tr(
                  `documents in ${recordLabel(recordType)}, ${periodName(per)} · ${site}`,
                  `${recordLabelLocalized(recordType, lang)}, ${periodName(per)} · ${site}`,
                )}{' · '}
                <strong>{tr('not closed yet', 'এখনও ক্লোজ হয়নি')}</strong>
              </>
            )}
          </span>
        </p>

        {!seal && (
          <p className="small whoholds__note">
            {tr(
              'Not closed yet, so buyers cannot verify completeness. Close it above.',
              'এখনও সিল করা হয়নি, তাই ক্রেতারা সম্পূর্ণতা যাচাই করতে পারবে না। উপরে ক্লোজ করুন।',
            )}
          </p>
        )}

        {holders.length === 0 ? (
          <p className="small whoholds__note">
            {tr(
              'Nobody can see anything from this month yet.',
              'এই মাসের কোনো নথিতে এখনও কাউকে অনুমতি দেওয়া হয়নি।',
            )}
          </p>
        ) : (
          <ul className="whoholds__list">
            {holders.map((msp) => {
              const n = live.get(msp) ?? 0;
              const total = seal ? seal.record_count : held.length;
              const short = total - n;
              const revoked = ended.get(msp) ?? 0;
              return (
                <li key={msp} className={`whoholds__row ${short > 0 ? 'is-short' : ''}`}>
                  <span className="whoholds__who">{shortMsp(msp)}</span>
                  <span className="mono whoholds__of">
                    {commas(n)} / {commas(total)}
                  </span>
                  <span className="small whoholds__gap">
                    {short > 0
                      ? tr(`${commas(short)} not shared with them`, `${commas(short)}টি শেয়ার হয়নি`)
                      : tr('can see the whole month', 'পুরো মাস দেখতে পারে')}
                    {revoked > 0 && ` · ${commas(revoked)} ${tr('withdrawn', 'প্রত্যাহারকৃত')}`}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {undisclosed.length > 0 && undisclosed.length < held.length && (
          <p className="small whoholds__note">
            {tr(
              `A buyer checking this month will see ${commas(undisclosed.length)} missing.`,
              `কোনো ক্রেতা এই মাস যাচাই করলে ${commas(undisclosed.length)}টি নথি অনুপস্থিত দেখবে।`,
            )}
            <Tech> <span className="mono">{undisclosed.join(', ')}</span></Tech>
          </p>
        )}
      </div>

      {opening && (
        <Drawer
          label={`Share ${opening}`}
          onClose={() => { setOpening(null); setPartial(null); setFailure(null); }}
        >
          <DrawerHead
            eyebrow={`${recordLabelLocalized(recordType, lang)} · ${periodName(per)} · ${site}`}
            title={`${tr('Share', 'শেয়ার করুন')} ${shortRef(opening)}`}
            onClose={() => { setOpening(null); setPartial(null); setFailure(null); }}
          />

          <div className="whoholds__form">
            <p className="small">
              {tr(
                'Tick who should get access and which columns they may verify.',
                'কারা অ্যাক্সেস পাবে এবং কোন কলাম যাচাই করতে পারবে তা টিক দিন।',
              )}
              <Tech> <span className="mono">{opening}</span></Tech>
            </p>

            <fieldset className="whoholds__set">
              <legend className="stamp-type">{tr('Share with', 'যাদের সাথে শেয়ার করবেন')}</legend>
              <div className="whoholds__grid">
                {counterparties.map((o) => (
                  <label key={o.msp_id} className="whoholds__tick">
                    <input
                      type="checkbox"
                      checked={parties.includes(o.msp_id)}
                      onChange={() => toggleParty(o.msp_id)}
                    />
                    <span>{o.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="whoholds__set">
              <legend className="stamp-type">{tr('Which figures', 'কোন কলামসমূহ')}</legend>
              {columns.loading && shareable.length === 0 ? (
                <p className="small dim">{tr('Loading columns...', 'কলাম লোড হচ্ছে...')}</p>
              ) : shareable.length === 0 ? (
                <p className="small dim">
                  {tr('No shareable columns found for this document type.', 'এই নথির ধরনে শেয়ারযোগ্য কলাম পাওয়া যায়নি।')}
                </p>
              ) : (
                <div className="whoholds__grid">
                  {shareable.map((f) => (
                    <label key={f.name} className="whoholds__tick">
                      <input
                        type="checkbox"
                        checked={fields.includes(f.name)}
                        onChange={() => toggleField(f.name)}
                      />
                      <span>{f.label}</span>
                    </label>
                  ))}
                </div>
              )}
              {blockedFields.length > 0 && (
                <p className="small whoholds__blocked">
                  {tr(
                    `${blockedFields.map((f) => f.label).join(', ')} identify a person and can never be shared.`,
                    `${blockedFields.map((f) => f.label).join(', ')} ব্যক্তিগত তথ্য হওয়ায় কখনোই শেয়ার করা যাবে না।`,
                  )}
                </p>
              )}
            </fieldset>

            <div className="whoholds__pair">
              <label className="whoholds__field">
                <span className="stamp-type">{tr('What for', 'উদ্দেশ্য')}</span>
                <select
                  className="input"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                >
                  {purposeOptions.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {lang === 'bn' ? opt.bn : opt.en}
                    </option>
                  ))}
                </select>
              </label>
              <label className="whoholds__field">
                <span className="stamp-type">{tr('Until', 'মেয়াদ')}</span>
                <input
                  className="input"
                  type="date"
                  value={until}
                  onChange={(e) => setUntil(e.target.value)}
                />
              </label>
            </div>

            {totalGrantsToWrite > 0 && (
              <p className="small whoholds__tally">
                {tr(
                  `${totalGrantsToWrite} permission${totalGrantsToWrite === 1 ? '' : 's'}: ${fields.length} figure${fields.length === 1 ? '' : 's'} to ${parties.length} organisation${parties.length === 1 ? '' : 's'}.`,
                  `মোট ${totalGrantsToWrite}টি অনুমতি: ${parties.length}টি প্রতিষ্ঠানের জন্য ${fields.length}টি কলাম।`,
                )}
              </p>
            )}

            {partial && <p className="small whoholds__partial">{partial}</p>}
            {failure && <Failed error={failure} />}

            <div className="whoholds__formrow">
              <button
                type="button"
                className="btn btn--primary btn--sm"
                disabled={busy || !ready}
                onClick={() => void disclose(opening)}
              >
                {busy
                  ? tr('Sharing...', 'শেয়ার হচ্ছে...')
                  : ready
                    ? tr(
                      `Share ${totalGrantsToWrite} permission${totalGrantsToWrite === 1 ? '' : 's'}`,
                      `${totalGrantsToWrite}টি অনুমতি শেয়ার করুন`,
                    )
                    : tr('Share', 'শেয়ার করুন')}
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => { setOpening(null); setPartial(null); setFailure(null); }}
              >
                {tr('Cancel', 'বাতিল')}
              </button>
            </div>

            {(sibling || !seal) && (
              <p className="small whoholds__note">
                {sibling
                  ? tr(
                    'Pre-filled from your previous disclosure for this type. ',
                    'এই ধরনের পূর্ববর্তী শেয়ার থেকে তথ্য পূরণ করা হয়েছে। ',
                  )
                  : ''}
                {!seal && tr(
                  'This month is not closed yet, so buyers cannot verify completeness.',
                  'এই মাসটি এখনও সিল হয়নি, তাই ক্রেতারা সম্পূর্ণতা যাচাই করতে পারবে না।',
                )}
              </p>
            )}
          </div>
        </Drawer>
      )}
    </div>
  );
}
