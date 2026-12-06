import { ArrowUpRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Failed, Result } from '../components/states';
import { Tech } from '../components/Tech';
import { HashChip, Seal } from '../components/ui';
import {
  ApiError, api, shortMsp,
  type AccessRequest, type ActivityEvent, type Grant, type LedgerRecord, type PeriodSeal,
} from '../lib/api';
import { commas, dateTime, longDate, period } from '../lib/format';
import { recordLabelLocalized, useLang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { useApi } from '../lib/useApi';
import { useFieldLabel } from '../lib/useFieldLabel';
import './loom.css';

const STRIP = 5;
const LOG = 6;

/**
 * The factory's overview.
 *
 * Shows published documents newest first, quick compliance actions,
 * pending buyer requests, and the ledger's recent activity feed.
 */
export default function LoomFloor() {
  const { role } = useSession();
  const { lang, tr } = useLang();
  const world = useApi(
    () => Promise.all([
      api.records(), api.grants(), api.activity(24), api.requests(), api.seals(),
    ]) as Promise<[LedgerRecord[], Grant[], ActivityEvent[], AccessRequest[], PeriodSeal[]]>,
    [],
  );
  const readiness = useApi(() => api.enterpriseReadiness(), []);

  return (
    <div className="loomfloor">
      <Result query={world} pendingLabel={tr('Loading your documents', 'আপনার নথিপত্র লোড হচ্ছে')}>
        {([records, grants, activity, requests, seals]) => {
          const sealed = records.filter((r) => r.status === 'committed');
          const active = grants.filter((g) => g.status === 'active');
          const pending = requests.filter((r) => r.status === 'pending');
          const closed = new Set(
            seals.filter((x) => x.status !== 'reopened').map((x) => x.bucket),
          );
          const reopenedCount = seals.filter((x) => x.status === 'reopened').length;
          const allBuckets = new Set([
            ...records.map((r) => r.bucket),
            ...seals.map((s) => s.bucket),
          ]);
          const openMonths = new Set(
            records.map((r) => r.bucket).filter((b) => !closed.has(b)),
          ).size;
          const totalMonths = allBuckets.size;
          const sealedMonths = closed.size;
          const sealingPct = totalMonths > 0
            ? Math.round((sealedMonths / totalMonths) * 100)
            : 100;
          const dppScore = readiness.data?.readiness_score_pct;

          const recent = [...records]
            .sort((a, b) => b.committed_at.localeCompare(a.committed_at))
            .slice(0, STRIP);

          return (
            <>
              <header className="lf__head">
                <div>
                  <p className="stamp-type lf__eyebrow">{role?.org}</p>
                  <h1>{tr('Dashboard', 'ড্যাশবোর্ড')}</h1>
                  <p className="lead lf__lede">
                    {commas(sealed.length)} {tr('documents published', 'প্রকাশিত নথি')} ·{' '}
                    {commas(active.length)} {tr('active permissions', 'সক্রিয় অনুমতি')}
                  </p>
                </div>
                <div className="lf__counts">
                  <Count
                    to="/factory/access"
                    n={pending.length}
                    label={
                      pending.length === 1
                        ? tr('request to answer', 'অনুরোধ অপেক্ষমাণ')
                        : tr('requests to answer', 'অনুরোধ অপেক্ষমাণ')
                    }
                    tone={pending.length ? 'warn' : 'calm'}
                  />
                  <Count
                    to="/periods"
                    n={openMonths}
                    label={
                      openMonths === 1
                        ? tr('month to close', 'মাস সিল বাকি')
                        : tr('months to close', 'মাস সিল বাকি')
                    }
                    tone={openMonths ? 'warn' : 'calm'}
                  />
                </div>
              </header>

              {/* -- Daily Compliance Quick-Actions & Readiness Strip ------ */}
              <section
                className="lf__quick"
                aria-label={tr('Daily compliance quick actions', 'দৈনিক কমপ্লায়েন্স কুইক-অ্যাকশন')}
              >
                <div className="lf__quicktop">
                  <div className="lf__quicktitle">
                    <span className="stamp-type lf__quickeye">
                      {tr('Daily compliance quick-actions', 'দৈনিক কমপ্লায়েন্স কুইক-অ্যাকশন')}
                    </span>
                    <span className="small dim">
                      {tr(
                        `${commas(sealedMonths)} of ${commas(totalMonths)} months sealed (${sealingPct}%)`,
                        `${commas(totalMonths)} মাসের মধ্যে ${commas(sealedMonths)}টি সিলকৃত (${sealingPct}%)`,
                      )}
                      {reopenedCount > 0 && (
                        <> · {reopenedCount} {tr('reopened for amendment', 'সংশোধনের অপেক্ষায়')}</>
                      )}
                    </span>
                  </div>
                  <Seal tone={openMonths === 0 && reopenedCount === 0 ? 'sealed' : 'pending'}>
                    {dppScore !== undefined && dppScore !== null
                      ? `${dppScore}% ${tr('DPP Ready', 'DPP প্রস্তুত')}`
                      : openMonths === 0
                        ? tr('All months sealed', 'সব মাস সিলকৃত')
                        : tr(`${openMonths} open`, `${openMonths}টি খোলা`)}
                  </Seal>
                </div>

                <div className="lf__qgrid">
                  <Link to="/factory/upload" className="lf__qcard">
                    <span className="mono lf__qn">01</span>
                    <span className="lf__qtitle">
                      {tr('Upload register', 'রেজিস্টার আপলোড')}
                    </span>
                    <span className="small lf__qdesc">
                      {tr(
                        '1-click CSV templates for payroll, safety, ZDHC, production & LEED.',
                        'বেতন, নিরাপত্তা, ZDHC, উৎপাদন ও LEED টেমপ্লেট।',
                      )}
                    </span>
                  </Link>

                  <Link to="/periods" className="lf__qcard">
                    <span className="mono lf__qn">02</span>
                    <span className="lf__qtitle">
                      {tr('Close month-end seal', 'মাস সমাপনী সিল')}
                    </span>
                    <span className="small lf__qdesc">
                      {reopenedCount > 0
                        ? tr(
                          `${reopenedCount} reopened month waiting to re-seal.`,
                          `${reopenedCount}টি খোলা মাস পুনরায় সিল করুন।`,
                        )
                        : openMonths > 0
                          ? tr(
                            `${openMonths} month${openMonths === 1 ? '' : 's'} ready to lock count.`,
                            `${openMonths}টি মাসের সংখ্যা লক করার জন্য প্রস্তুত।`,
                          )
                          : tr('Every month count is locked on ledger.', 'প্রতিটি মাসের হিসাব লক করা আছে।')}
                    </span>
                  </Link>

                  <Link to="/factory/access" className="lf__qcard">
                    <span className="mono lf__qn">03</span>
                    <span className="lf__qtitle">
                      {tr('Review buyer requests', 'ক্রেতার অনুরোধ যাচাই')}
                    </span>
                    <span className="small lf__qdesc">
                      {pending.length > 0
                        ? tr(
                          `${pending.length} narrow-scope column request${pending.length === 1 ? '' : 's'} waiting.`,
                          `${pending.length}টি কলাম অনুমোদনের অপেক্ষায় আছে।`,
                        )
                        : tr('No pending buyer requests right now.', 'কোনো অপেক্ষমাণ অনুরোধ নেই।')}
                    </span>
                  </Link>

                  <Link to="/enterprise/sync" className="lf__qcard">
                    <span className="mono lf__qn">04</span>
                    <span className="lf__qtitle">
                      {tr('Open Stakeholder Sync', 'স্টেকহোল্ডার সিঙ্ক খুলুন')}
                    </span>
                    <span className="small lf__qdesc">
                      {tr(
                        'Inspect Private Vault vs. Blockchain split & export JSON passport.',
                        'প্রাইভেট ভল্ট বনাম ব্লকচেইন দেখুন ও পাসপোর্ট ডাউনলোড করুন।',
                      )}
                    </span>
                  </Link>
                </div>
              </section>

              <div className="lf__body">
                <div className="strip">
                  <Link to="/factory/upload" className="onloom">
                    <div className="onloom__edge" aria-hidden="true" />
                    <div className="onloom__body">
                      <h3>{tr('Upload a document', 'নথি আপলোড করুন')}</h3>
                      <p className="small onloom__note">
                        {tr(
                          'The file stays with you. Only its fingerprint goes on the ledger.',
                          'মূল ফাইল আপনার কাছেই থাকে। কেবল এর ফিঙ্গারপ্রিন্ট লেজারে যায়।',
                        )}
                      </p>
                    </div>
                    <span className="onloom__go" aria-hidden="true"><Plus size={18} /></span>
                  </Link>

                  <p className="stamp-type strip__label">
                    {tr('Latest documents', 'সর্বশেষ নথিপত্র')}
                    {records.length > STRIP && (
                      <>
                        {' · '}
                        <Link to="/factory/records" className="strip__all">
                          {tr(`see all ${commas(records.length)}`, `সব দেখুন (${commas(records.length)})`)}
                        </Link>
                      </>
                    )}
                  </p>

                  {recent.length === 0 ? (
                    <p className="small shiftlog__none">
                      {tr('No documents published yet.', 'এখনও কোনো নথি প্রকাশিত হয়নি।')}
                    </p>
                  ) : (
                    recent.map((b) => (
                      <Link
                        key={b.record_id}
                        to={`/factory/records/${encodeURIComponent(b.record_id)}`}
                        className={`bolt ${b.status === 'superseded' ? 'is-superseded' : ''}`}
                      >
                        <div className="bolt__selvedge" aria-hidden="true">
                          {Array.from({ length: 9 }, (_, i) => <span key={i} />)}
                        </div>
                        <div className="bolt__main">
                          <div className="bolt__top">
                            <h3 className="bolt__title">{recordLabelLocalized(b.record_type, lang)}</h3>
                            <Seal tone={b.status === 'committed' ? 'sealed' : 'inert'}>
                              {b.status === 'committed'
                                ? tr('Published', 'প্রকাশিত')
                                : tr('Corrected', 'সংশোধিত')}
                            </Seal>
                          </div>
                          <p className="bolt__meta small">
                            {period(b.period)} · {b.site}
                            <Tech> · {tr('schema', 'স্কিমা')} {b.schema_version}</Tech>
                          </p>
                          <div className="bolt__foot">
                            <span className="bolt__threads">
                              {commas(b.row_count)} {tr('rows', 'সারি')}
                            </span>
                            {b.witnesses.length > 0 && (
                              <span className="bolt__block">
                                {tr('checked by', 'যাচাইকৃত:')} {b.witnesses.map(shortMsp).join(', ')}
                              </span>
                            )}
                            <Tech><HashChip value={b.merkle_root} /></Tech>
                          </div>
                          {b.superseded_by && (
                            <p className="small bolt__note">
                              {tr('Replaced by a newer version.', 'নতুন সংস্করণ দ্বারা প্রতিস্থাপিত।')}
                            </p>
                          )}
                        </div>
                        <span className="bolt__date mono">{longDate(b.committed_at)}</span>
                      </Link>
                    ))
                  )}
                </div>

                <aside className="shiftlog">
                  <Inbox
                    requests={pending}
                    records={records}
                    onDone={world.reload}
                  />

                  <div className="shiftlog__head shiftlog__head--after">
                    <p className="stamp-type">{tr('Recent activity', 'সাম্প্রতিক কার্যক্রম')}</p>
                    <Link to="/ledger" className="shiftlog__all">
                      {tr('all of it', 'সব দেখুন')} <ArrowUpRight size={12} />
                    </Link>
                  </div>
                  {activity.length === 0 ? (
                    <p className="small shiftlog__none">
                      {tr(
                        'Nothing from your organisation on the ledger yet.',
                        'আপনার প্রতিষ্ঠানের কোনো কার্যক্রম এখনও লেজারে নেই।',
                      )}
                    </p>
                  ) : (
                    <ol className="shiftlog__list">
                      {fold(activity).slice(0, LOG).map(({ event: e, times }) => (
                        <li key={e.tx_id} className={`logline logline--${e.kind}`}>
                          <span className="mono logline__at">{dateTime(e.at).split(' · ')[0]}</span>
                          <span className="logline__text">
                            {e.text}
                            {times > 1 && (
                              <span className="dim">
                                {' · '}
                                {tr(`${times} times`, `${times} বার`)}
                              </span>
                            )}
                            <Tech>
                              <span className="dim">
                                {' · '}
                                {tr(`block #${commas(e.block)}`, `ব্লক #${commas(e.block)}`)}
                              </span>
                            </Tech>
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </aside>
              </div>
            </>
          );
        }}
      </Result>
    </div>
  );
}

/** Runs of identical consecutive events folded into one line. */
function fold(events: ActivityEvent[]): { event: ActivityEvent; times: number }[] {
  const out: { event: ActivityEvent; times: number }[] = [];
  events.forEach((e) => {
    const last = out[out.length - 1];
    if (last && last.event.text === e.text && last.event.kind === e.kind) last.times += 1;
    else out.push({ event: e, times: 1 });
  });
  return out;
}

/** Pending access requests awaiting factory approval or refusal. */
function Inbox({
  requests, records, onDone,
}: {
  requests: AccessRequest[];
  records: LedgerRecord[];
  onDone: () => void;
}) {
  const { lang, tr } = useLang();
  const labelOf = useFieldLabel();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [chosen, setChosen] = useState<Record<string, string>>({});

  const act = async (id: string, fn: () => Promise<unknown>) => {
    setBusy(id);
    setFailure(null);
    try {
      await fn();
      onDone();
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('Action failed. Please try again.', 'কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।')),
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="shiftlog__requests">
      <div className="shiftlog__head">
        <p className="stamp-type">{tr('Requests to answer', 'অপেক্ষমাণ অনুরোধ')}</p>
        <Link to="/factory/access" className="shiftlog__all">
          {tr('all requests', 'সব অনুরোধ')} <ArrowUpRight size={12} />
        </Link>
      </div>
      {failure && <Failed error={failure} />}
      {requests.length === 0 ? (
        <p className="small shiftlog__none">{tr('Nothing waiting.', 'কোনো অনুরোধ অপেক্ষমাণ নেই।')}</p>
      ) : (
        requests.map((r) => {
          const candidates = records.filter(
            (x) => x.record_type === r.record_type && x.period === r.period,
          );
          const pick = chosen[r.id] || candidates[0]?.record_id || '';
          return (
            <div key={r.id} className="req">
              <p className="req__who">{shortMsp(r.requester_msp)}</p>
              <p className="small req__what">
                {tr('wants', 'চাইছেন')} <strong>{labelOf(r.record_type, r.field_name)}</strong>{' '}
                {tr('from', 'নথি:')} {recordLabelLocalized(r.record_type, lang)}, {period(r.period)}
              </p>
              {candidates.length === 0 ? (
                <p className="small req__what dim">
                  {tr(
                    'You have no document of that type for that month yet.',
                    'এই মাসের জন্য এই ধরনের কোনো নথি এখনও আপলোড করা হয়নি।',
                  )}
                </p>
              ) : (
                <label className="req__pick">
                  <span className="stamp-type">{tr('Which document', 'কোন নথি')}</span>
                  <select
                    className="input"
                    value={pick}
                    onChange={(e) => {
                      setFailure(null);
                      setChosen({ ...chosen, [r.id]: e.target.value });
                    }}
                  >
                    {candidates.map((c) => (
                      <option key={c.record_id} value={c.record_id}>
                        {c.site} · {commas(c.row_count)} {tr('rows', 'সারি')} ·{' '}
                        {tr('published', 'প্রকাশিত')} {longDate(c.committed_at)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="req__actions">
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  disabled={busy !== null || !pick}
                  onClick={() => void act(r.id, () => api.answerRequest(r.id, pick))}
                >
                  {busy === r.id ? tr('Approving...', 'অনুমোদন হচ্ছে...') : tr('Approve', 'অনুমোদন করুন')}
                </button>
                <Link to="/factory/access" className="btn btn--ghost btn--sm">
                  {tr('Refuse...', 'প্রত্যাখ্যান...')}
                </Link>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

function Count({
  n, label, tone, to,
}: { n: number; label: string; tone: 'warn' | 'calm'; to: string }) {
  return (
    <Link to={to} className={`count count--${tone}`}>
      <span className="count__n">{n}</span>
      <span className="small count__l">{label}</span>
    </Link>
  );
}
