import { Eye, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

import { Failed, Result } from '../components/states';
import { Tech } from '../components/Tech';
import { Frosted, Seal } from '../components/ui';
import { ApiError, api, type RegulatorOverview, type Sla } from '../lib/api';
import { commas, longDate } from '../lib/format';
import { useLang, type Lang } from '../lib/i18n';
import { channelLabel } from '../lib/plainReason';
import { useApi } from '../lib/useApi';
import './observatory.css';

function localizedChannel(channel: string, lang: Lang): string {
  if (lang === 'bn') {
    if (channel.startsWith('documents')) return 'নথিপত্র চ্যানেল';
    if (channel.startsWith('model')) return 'AI মডেল চ্যানেল';
  }
  return channelLabel(channel);
}

/**
 * Government regulator observer dashboard (DIFE / BEPZA): strictly read-only
 * with zero worker PII and zero factory commercial rows. Frosted panels call
 * real restricted endpoints to demonstrate live server-enforced HTTP 403 refusal.
 */
export default function Observatory() {
  const { lang, tr } = useLang();
  const world = useApi(
    () => Promise.all([api.regulatorOverview(), api.sla()]) as
      Promise<[RegulatorOverview, Sla]>,
    [],
  );

  return (
    <div className="obs">
      <div className="obs__condition grain" role="region" aria-label={tr('Zero-PII boundary', 'জিরো-PII অ্যাক্সেস সীমা')}>
        <Eye size={16} />
        <div className="obs__condition-main">
          <div className="obs__condition-top">
            <p className="obs__condition-head">
              {tr('Zero-PII & Read-Only Observer Boundary', 'জিরো-PII ও শুধু পঠনযোগ্য পর্যবেক্ষক সীমা')}
            </p>
            <Seal tone="sealed" dark>
              <ShieldCheck size={11} /> {tr('Zero Worker PII', 'ব্যক্তিগত তথ্য সম্পূর্ণ গোপন')}
            </Seal>
          </div>
          <p className="small obs__condition-body">
            {tr(
              'You can inspect aggregate network counts, governance votes, and ledger tamper integrity only. Worker names, NIDs, payroll amounts, and factory commercial rows never leave the factory vault.',
              'আপনি কেবল সামগ্রিক পরিসংখ্যান, গভর্ন্যান্স ভোট এবং লেজারের অখণ্ডতা দেখতে পারবেন। কর্মীদের নাম, এনআইডি, বেতন বা কারখানার গোপন তথ্য কখনোই এই ড্যাশবোর্ডে আসে না।',
            )}
          </p>
        </div>
      </div>

      <Result
        query={world}
        pendingLabel={tr('Loading regulator observer view', 'নিয়ন্ত্রক পর্যবেক্ষণ তথ্য লোড হচ্ছে')}
      >
        {([overview, sla]) => (
          <>
            <header className="obs__head">
              <p className="stamp-type obs__eyebrow">
                {tr('Dept. of Labour (DIFE), Bangladesh', 'শ্রম ও কলকারখানা পরিদর্শন অধিদপ্তর (DIFE), বাংলাদেশ')}
              </p>
              <h1>{tr('Regulator Observatory', 'নিয়ন্ত্রক পর্যবেক্ষণ ড্যাশবোর্ড')}</h1>
              <p className="lead obs__lede">
                {tr(
                  'Aggregate sector oversight, consortium governance events, and cryptographic tamper verification with zero PII exposure.',
                  'ব্যক্তিগত তথ্য ছাড়াই খাতভিত্তিক সামগ্রিক চিত্র, কনসোর্টিয়াম ভোট এবং লেজার ট্যাম্পার যাচাই।',
                )}
              </p>
              {overview.read_only_notice && (
                <p className="small obs__server-notice">
                  <strong>{tr('Server policy:', 'সার্ভার নীতি:')}</strong> {overview.read_only_notice}
                </p>
              )}
            </header>

            <section className="obs__section">
              <p className="stamp-type obs__label">{tr('Visible to you', 'আপনার জন্য দৃশ্যমান পরিসংখ্যান')}</p>
              <div className="figures">
                <Figure
                  n={commas(overview.kpis.active_factories)}
                  label={tr('active factories', 'সক্রিয় কারখানা')}
                />
                <Figure
                  n={commas(overview.kpis.total_organisations)}
                  label={tr('network members', 'সদস্য সংস্থা')}
                />
                <Figure
                  n={commas(overview.kpis.open_proposals)}
                  label={tr('open governance votes', 'চলমান ভোট')}
                />
                <Figure
                  n={commas(sla.kpis.total_verifications)}
                  label={tr('verifications recorded', 'সম্পন্ন যাচাই')}
                />
                <Figure
                  n={commas(overview.chain.reduce((a, c) => a + c.height, 0))}
                  label={tr('entries on the ledger', 'মোট লেজার ব্লক')}
                />
                <Figure
                  n={overview.chain.every((c) => c.integrity_ok)
                    ? tr('Nothing', 'কিছুই নয়')
                    : tr('Alert', 'সতর্কতা')}
                  label={tr('altered on the ledger', 'লেজারে বিকৃতি')}
                />
              </div>
            </section>

            <section className="obs__section">
              <p className="stamp-type obs__label">{tr('Governance votes', 'গভর্ন্যান্স ভোট ও প্রস্তাব')}</p>
              {overview.governance_events.length === 0 ? (
                <p className="small obs__explain">
                  {tr('No governance votes are recorded yet.', 'এখনও কোনো ভোট নথিভুক্ত হয়নি।')}
                </p>
              ) : (
                <ol className="events">
                  {overview.governance_events.map((e, i) => (
                    <li key={i} className="event">
                      <span className="event__body">
                        <span className="event__title">{e.title}</span>
                        <span className="small event__meta">
                          {e.kind.replace(/_/g, ' ')} · {tr('opened', 'শুরু')} {longDate(e.opened_at)} · {e.org}
                        </span>
                      </span>
                      <Seal tone={e.status === 'approved' ? 'sealed' : 'pending'}>
                        {e.status === 'approved'
                          ? tr('Approved', 'অনুমোদিত')
                          : e.status === 'pending'
                            ? tr('Waiting', 'অপেক্ষমাণ')
                            : e.status}
                      </Seal>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="obs__section">
              <p className="stamp-type obs__label">{tr('Ledger channels', 'লেজার চ্যানেল ও অখণ্ডতা')}</p>
              <table className="ghosttable ghosttable--ledger">
                <thead>
                  <tr>
                    <th scope="col">{tr('Channel', 'চ্যানেল')}</th>
                    <th scope="col" className="num">{tr('Entries', 'ব্লক সংখ্যা')}</th>
                    <th scope="col" className="num">{tr('Members', 'সদস্য')}</th>
                    <th scope="col">{tr('Altered?', 'বিকৃত?')}</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.chain.map((c) => (
                    <tr key={c.channel}>
                      <td>
                        {localizedChannel(c.channel, lang)}
                        <Tech><span className="mono small dim ghosttable__raw">{c.channel}</span></Tech>
                      </td>
                      <td className="mono num">{commas(c.height)}</td>
                      <td className="mono num">{commas(c.members.length)}</td>
                      <td>
                        <Seal tone={c.integrity_ok ? 'sealed' : 'broken'}>
                          {c.integrity_ok ? tr('No', 'না') : tr('Yes', 'হ্যাঁ')}
                        </Seal>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="obs__section">
              <p className="stamp-type obs__label obs__label--closed">
                {tr('Restricted by server RBAC (Zero-PII enforcement)', 'সার্ভার RBAC দ্বারা সংরক্ষিত (জিরো-PII সুরক্ষা)')}
              </p>
              <p className="small obs__explain">
                {tr(
                  'These endpoints hold factory rows, worker PII, or buyer identities. The server refuses access with HTTP 403.',
                  'এই এন্ডপয়েন্টগুলোতে কারখানার গোপন সারি, কর্মীর ব্যক্তিগত তথ্য বা ক্রেতার পরিচয় থাকে। সার্ভার সরাসরি HTTP 403 দিয়ে প্রবেশ বন্ধ করে।',
                )}
              </p>

              <div className="obs__closed">
                <Refused
                  title={tr('Factory documents & worker rows', 'কারখানার নথিপত্র ও কর্মীদের সারি')}
                  call={() => api.records()}
                  fallback={tr(
                    'Factory documents and worker rows require a separate lawful-basis permission.',
                    'কারখানার নথি ও কর্মীদের তথ্য দেখতে আলাদা আইনি অনুমোদন প্রয়োজন।',
                  )}
                />
                <Refused
                  title={tr('Closed monthly period seals', 'কারখানার মাসিক সিল')}
                  call={() => api.seals()}
                  fallback={tr(
                    'Monthly period seals belong to named factory sites and are restricted.',
                    'মাসিক সিল নির্দিষ্ট কারখানার সাথে যুক্ত এবং পর্যবেক্ষকের জন্য সংরক্ষিত।',
                  )}
                />
                <Refused
                  title={tr('Buyer & auditor permissions', 'ক্রেতা ও অডিটরের অনুমতি তালিকা')}
                  call={() => api.grants()}
                  fallback={tr(
                    'Field grants identify commercial buyer relationships and are restricted.',
                    'অনুমতি তালিকায় বাণিজ্যিক ক্রেতাদের পরিচয় থাকায় এটি সংরক্ষিত।',
                  )}
                />
              </div>

              <div className="obs__request">
                <p className="small">
                  {tr(
                    'Any lawful-basis inspection access requires a formal consortium quorum vote recorded permanently on the ledger.',
                    'বিশেষ আইনি পরিদর্শনের জন্য কনসোর্টিয়ামের আনুষ্ঠানিক ভোট প্রয়োজন, যা স্থায়ীভাবে লেজারে লিপিবদ্ধ হয়।',
                  )}
                </p>
              </div>
            </section>
          </>
        )}
      </Result>
    </div>
  );
}

function Refused({
  title, call, fallback,
}: {
  title: string;
  call: () => Promise<unknown>;
  fallback: string;
}) {
  const { tr } = useLang();
  const [result, setResult] = useState<'idle' | 'denied' | 'open'>('idle');
  const [error, setError] = useState<ApiError | null>(null);
  const [rows, setRows] = useState<number>(0);

  const attempt = async () => {
    try {
      const data = await call();
      setRows(Array.isArray(data) ? data.length : 1);
      setResult('open');
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, fallback));
      setResult('denied');
    }
  };

  return (
    <Frosted reason={error?.message ?? fallback}>
      <div className="ghost">
        <p className="stamp-type ghost__head">{title}</p>
        {result === 'idle' && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => void attempt()}>
            {tr('Test server refusal (403)', 'সার্ভার প্রত্যাখ্যান যাচাই করুন (403)')}
          </button>
        )}
        {result === 'denied' && error && <Failed error={error} />}
        {result === 'open' && (
          <p className="small">
            {tr(
              `The server returned ${commas(rows)} row${rows === 1 ? '' : 's'}. This endpoint is no longer restricted.`,
              `সার্ভার ${commas(rows)}টি সারি ফেরত দিয়েছে। এই সীমা এখন আর বন্ধ নেই।`,
            )}
          </p>
        )}
      </div>
    </Frosted>
  );
}

function Figure({ n, label }: { n: number | string; label: string }) {
  return (
    <div className="figure">
      <span className="figure__n">{n}</span>
      <span className="small figure__l">{label}</span>
    </div>
  );
}

