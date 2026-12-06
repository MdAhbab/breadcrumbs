import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { DocumentCheck } from '../components/DocumentCheck';
import { Screening } from '../components/Screening';
import { Failed, Result } from '../components/states';
import { ThreeChecks } from '../components/ThreeChecks';
import { Tech } from '../components/Tech';
import { Disclosure, HashChip, LedgerRow, Seal } from '../components/ui';
import { WitnessPanel } from '../components/WitnessPanel';
import {
  ApiError, api, purposeLabel, shortMsp,
  type Grant, type LedgerRecord, type RecordDetail as Detail,
} from '../lib/api';
import { commas, dateTime, longDate, period, permissionStatus } from '../lib/format';
import { recordLabelLocalized, useLang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { useApi } from '../lib/useApi';
import { useFieldLabel } from '../lib/useFieldLabel';
import './record.css';

const PERM_STATUS_BN: Record<string, string> = {
  active: 'সক্রিয়',
  pending: 'অপেক্ষমাণ',
  revoked: 'প্রত্যাহারকৃত',
  expired: 'মেয়াদোত্তীর্ণ',
};

const PURPOSE_BN: Record<string, string> = {
  'ETH-WAGE-VERIFY': 'সঠিক মজুরি প্রদান যাচাই',
  'MACH-SAFETY-CHECK': 'মেশিনের নিরাপত্তা যাচাই',
  'REACH-COMPLIANCE': 'কেমিক্যাল ও ZDHC বিধি যাচাই',
  'CERT-SAFETY-AUDIT': 'নিরাপত্তা ও সনদপত্র অডিট',
  'PROD-CAPACITY-VERIFY': 'উৎপাদন ও সাব-কন্ট্রাক্টিং যাচাই',
  'ESG-LEED-VERIFY': 'LEED ও পরিবেশগত তথ্য যাচাই',
};

/** One committed document: its contents preview, ledger history, proofs, AI triage, and grants. */
export default function RecordDetail() {
  const { id = '' } = useParams();
  const { role } = useSession();
  const { lang, tr } = useLang();
  const fieldLabel = useFieldLabel();
  const main = useApi(
    () => Promise.all([api.record(id), api.grants()]) as Promise<[Detail, Grant[]]>,
    [id],
  );
  const witness = useApi(() => api.witnessRequirement(id), [id]);
  const anchored = useApi(() => api.verifyRecord(id), [id]);
  const reviews = useApi(() => api.recordReviews(id), [id]);

  const purposeText = (code: string) =>
    lang === 'bn' ? (PURPOSE_BN[code] ?? purposeLabel(code)) : purposeLabel(code);

  return (
    <div className="rec">
      <Link
        to={role?.id === 'factory' ? '/factory/records' : role?.landing ?? '/'}
        className="rec__back"
      >
        <ArrowLeft size={14} /> {tr('Back', 'ফিরে যান')}
      </Link>

      <Result query={main} pendingLabel={tr('Loading the document', 'নথি লোড হচ্ছে')}>
        {([detail, allGrants]) => {
          const b = detail.record;
          const grants = allGrants.filter((g) => g.record_id === b.record_id);
          const labelOf = (field: string) => fieldLabel(b.record_type, field);
          const witnessedUnderRound = (
            b as LedgerRecord & { witnessed_under_round?: string | null }
          ).witnessed_under_round ?? null;

          return (
            <>
              <header className="rec__head">
                <div>
                  <p className="stamp-type rec__eyebrow">
                    {b.site}<Tech> · {b.record_id}</Tech>
                  </p>
                  <h1>{recordLabelLocalized(b.record_type, lang)}</h1>
                  <p className="lead rec__lede">
                    {period(b.period)} · {shortMsp(b.owner_msp)}
                  </p>
                </div>
                <Seal tone={b.status === 'committed' ? 'sealed' : 'inert'}>
                  {b.status === 'committed'
                    ? tr('Published', 'প্রকাশিত')
                    : tr('Corrected', 'সংশোধিত')}
                </Seal>
              </header>

              <div className="rec__figures">
                <Fig n={commas(b.row_count)} l={tr('rows in the file', 'ফাইলের মোট সারি')} />
                <Fig n={longDate(b.committed_at)} l={tr('published on', 'প্রকাশের তারিখ')} />
                <Tech><Fig n={b.schema_version} l={tr('schema', 'স্কিমা')} /></Tech>
              </div>

              <div className="rec__body">
                <section>
                  <DocumentCheck recordId={b.record_id} reviews={reviews} />

                  <h2 className="rec__h2 rec__h2--spaced">{tr('History', 'ইতিহাস')}</h2>
                  <ol className="tl">
                    <li className="tl__item">
                      <span className="tl__dot" />
                      <div>
                        <p className="tl__what">
                          {tr('Published to the ledger', 'লেজারে প্রকাশিত হয়েছে')}
                        </p>
                        <p className="small tl__when">
                          {dateTime(b.committed_at)} · {commas(b.row_count)} {tr('rows', 'সারি')}
                          <Tech> · {tr('published by', 'প্রকাশক')} {b.committed_by}</Tech>
                        </p>
                        <Tech><HashChip value={b.merkle_root} /></Tech>
                      </div>
                    </li>

                    {grants.map((g) => (
                      <li key={g.grant_id} className="tl__item">
                        <span className={`tl__dot ${g.status === 'revoked' ? 'is-bad' : ''}`} />
                        <div>
                          <p className="tl__what">
                            {g.status === 'revoked'
                              ? tr(
                                `Permission withdrawn from ${shortMsp(g.requester_msp)}`,
                                `${shortMsp(g.requester_msp)} থেকে অনুমতি প্রত্যাহার করা হয়েছে`,
                              )
                              : tr(
                                `Permission given to ${shortMsp(g.requester_msp)}`,
                                `${shortMsp(g.requester_msp)}-কে অনুমতি দেওয়া হয়েছে`,
                              )}
                          </p>
                          <p className="small tl__when">
                            {g.status === 'revoked'
                              ? g.revoked_reason
                              : tr(
                                `${purposeText(g.purpose_code)} · one column, until ${longDate(g.expires_at)}`,
                                `${purposeText(g.purpose_code)} · একটি কলাম, মেয়াদ ${longDate(g.expires_at)} পর্যন্ত`,
                              )}
                          </p>
                        </div>
                      </li>
                    ))}

                    {detail.receipts.map((r) => (
                      <li key={r.receipt_id} className="tl__item">
                        <span className={`tl__dot ${r.result === 'match' ? 'is-ok' : 'is-bad'}`} />
                        <div>
                          <p className="tl__what">
                            {r.result === 'match'
                              ? tr('Checked and matched', 'যাচাইকৃত ও মিলে গেছে')
                              : tr('Check failed', 'যাচাই ব্যর্থ হয়েছে')}
                          </p>
                          <p className="small tl__when">
                            {dateTime(r.verified_at)} · {shortMsp(r.verifier_msp)}{' '}
                            {tr('checked', 'যাচাই করেছে')}{' '}
                            <strong>{labelOf(r.field_name)}</strong>{' '}
                            {tr('against the published fingerprint', 'প্রকাশিত ফিঙ্গারপ্রিন্টের সাথে')}
                          </p>
                          <Link to={`/verify/${encodeURIComponent(r.receipt_id)}`} className="tl__link">
                            {tr('See the receipt', 'রসিদ দেখুন')}
                          </Link>
                        </div>
                      </li>
                    ))}

                    {b.superseded_by && (
                      <li className="tl__item">
                        <span className="tl__dot is-bad" />
                        <div>
                          <p className="tl__what">
                            {tr('Replaced by a newer version', 'নতুন সংস্করণ দ্বারা প্রতিস্থাপিত')}
                          </p>
                          <p className="small tl__when">
                            {tr(
                              'This version stays on the ledger for audit traceability.',
                              'অডিট প্রমাণের জন্য এই সংস্করণটি লেজারে স্থায়ী থাকে।',
                            )}
                          </p>
                        </div>
                      </li>
                    )}
                  </ol>

                  <h2 className="rec__h2 rec__h2--spaced">
                    {tr('Counter-signed', 'কাউন্টার-স্বাক্ষর')}
                  </h2>
                  <Result query={witness} pendingLabel={tr('Loading', 'লোড হচ্ছে')}>
                    {(req) => (
                      <WitnessPanel
                        req={req}
                        reviewCount={reviews.data?.reviews.length ?? 0}
                        witnessedUnderRound={witnessedUnderRound}
                      />
                    )}
                  </Result>

                  <h2 className="rec__h2 rec__h2--spaced">
                    {tr('Has it been tampered with?', 'নথিটি কি বিকৃত করা হয়েছে?')}
                  </h2>
                  <Result query={anchored} pendingLabel={tr('Running the checks', 'যাচাই চলছে')}>
                    {(result) => <ThreeChecks result={result} />}
                  </Result>

                  <h2 className="rec__h2 rec__h2--spaced">
                    {tr('AI model score', 'AI মডেল ট্রায়াজ স্কোর')}
                  </h2>
                  <p className="small rec__note">
                    {tr(
                      'Triage estimate, not proof. The cryptographic checks above are the proof.',
                      'এটি কেবল প্রাথমিক অনুমান, প্রমাণ নয়। উপরের ক্রিপ্টোগ্রাফিক যাচাই-ই চূড়ান্ত প্রমাণ।',
                    )}
                  </p>
                  <Screening recordId={b.record_id} />

                  <Tech>
                    <Disclosure summary={tr('Technical detail', 'কারিগরি বিবরণ')}>
                      <LedgerRow label={tr('Record id', 'রেকর্ড আইডি')}>
                        <span className="mono">{b.record_id}</span>
                      </LedgerRow>
                      <LedgerRow label={tr('Merkle root', 'মার্কেল রুট')}>
                        <HashChip value={b.merkle_root} />
                      </LedgerRow>
                      <LedgerRow label={tr('Bucket', 'মাসিক বাকেট')}>
                        <span className="mono">{b.bucket}</span>
                      </LedgerRow>
                      <LedgerRow label={tr('Channel', 'চ্যানেল')}>
                        <span className="mono">documents-apex-primark</span>
                      </LedgerRow>
                      <LedgerRow label={tr('Chaincode', 'চেইনকোড')}>
                        <span className="mono">doccustody</span>
                      </LedgerRow>
                      <LedgerRow label={tr('Endorsement policy', 'অনুমোদন নীতি')}>
                        AND({b.owner_msp}, BVCertificationMSP)
                      </LedgerRow>
                      <LedgerRow label={tr('Salt policy', 'সল্ট নীতি')}>
                        {tr(
                          '128-bit per-row salt, released only with a scoped proof',
                          'প্রতি সারিতে ১২৮-বিট সল্ট, কেবল অনুমোদিত প্রমাণে প্রকাশিত',
                        )}
                      </LedgerRow>
                      <LedgerRow label={tr('Storage', 'সংরক্ষণ')}>
                        {tr(
                          'Off-chain encrypted factory vault. The ledger stores roots only.',
                          'অফ-চেইন এনক্রিপ্টেড ফ্যাক্টরি ভল্ট। লেজারে কেবল রুট হ্যাশ থাকে।',
                        )}
                      </LedgerRow>
                    </Disclosure>
                  </Tech>
                </section>

                <aside>
                  <h2 className="rec__h2">{tr('Who can see this', 'কারা এটি দেখতে পারে')}</h2>
                  {grants.length === 0 ? (
                    <p className="small rec__none">{tr('Nobody yet.', 'এখনও কাউকে অনুমতি দেওয়া হয়নি।')}</p>
                  ) : (
                    <ul className="grants">
                      {grants.map((g) => (
                        <GrantRow
                          key={g.grant_id}
                          grant={g}
                          label={labelOf(g.field_name)}
                          canRevoke={role?.id === 'factory' && g.status === 'active'}
                          onChange={main.reload}
                        />
                      ))}
                    </ul>
                  )}
                  <p className="small rec__note">
                    {tr(
                      'Each permission covers exactly one column.',
                      'প্রতিটি অনুমতি কেবল একটি নির্দিষ্ট কলামের জন্য প্রযোজ্য।',
                    )}
                  </p>
                </aside>
              </div>
            </>
          );
        }}
      </Result>
    </div>
  );
}

/** One grant entry with guarded permanent revocation requiring a recorded reason. */
function GrantRow({
  grant, label, canRevoke, onChange,
}: {
  grant: Grant;
  label: string;
  canRevoke: boolean;
  onChange: () => void;
}) {
  const { lang, tr } = useLang();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [failure, setFailure] = useState<ApiError | null>(null);

  const purposeText = lang === 'bn'
    ? (PURPOSE_BN[grant.purpose_code] ?? purposeLabel(grant.purpose_code))
    : purposeLabel(grant.purpose_code);
  const statusText = lang === 'bn'
    ? (PERM_STATUS_BN[grant.status] ?? permissionStatus(grant.status))
    : permissionStatus(grant.status);

  const revoke = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await api.revoke(grant.grant_id, reason.trim());
      setAsking(false);
      setReason('');
      onChange();
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('The revocation failed.', 'অনুমতি প্রত্যাহার ব্যর্থ হয়েছে।')),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={`grant is-${grant.status}`}>
      <div className="grant__top">
        <span className="grant__org">{shortMsp(grant.requester_msp)}</span>
        <Seal
          tone={
            grant.status === 'active' ? 'sealed'
              : grant.status === 'pending' ? 'pending'
                : grant.status === 'revoked' ? 'broken' : 'inert'
          }
        >
          {statusText}
        </Seal>
      </div>
      <p className="grant__field">{label}</p>
      <p className="small grant__meta">
        {purposeText} · {tr('until', 'মেয়াদ')} {longDate(grant.expires_at)}
      </p>
      {grant.revoked_reason && <p className="small grant__meta">{grant.revoked_reason}</p>}
      {failure && <Failed error={failure} />}
      {canRevoke && (asking ? (
        <div className="grant__ask">
          <input
            className="input"
            placeholder={tr('Why is this being withdrawn?', 'কেন অনুমতি প্রত্যাহার করছেন?')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            autoFocus
          />
          <p className="small grant__asknote">
            {reason.trim().length < 4
              ? tr(
                'Enter at least 4 characters. This reason is written permanently to the ledger.',
                'কমপক্ষে ৪ অক্ষরের কারণ লিখুন। এটি লেজারে স্থায়ীভাবে সংরক্ষিত হবে।',
              )
              : tr(
                'Permanent on the ledger. You can issue a new permission later.',
                'এটি লেজারে স্থায়ী থাকবে। পরবর্তীতে চাইলে নতুন অনুমতি দেওয়া যাবে।',
              )}
          </p>
          <div className="grant__askrow">
            <button
              type="button"
              className="btn btn--danger btn--sm"
              onClick={() => void revoke()}
              disabled={busy || reason.trim().length < 4}
            >
              {busy
                ? tr('Withdrawing...', 'প্রত্যাহার হচ্ছে...')
                : tr('Withdraw, permanently', 'স্থায়ীভাবে প্রত্যাহার করুন')}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setAsking(false);
                setReason('');
                setFailure(null);
              }}
            >
              {tr('Cancel', 'বাতিল')}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn--danger btn--sm grant__revoke"
          onClick={() => {
            setFailure(null);
            setAsking(true);
          }}
        >
          {tr('Withdraw access', 'অনুমতি প্রত্যাহার করুন')}
        </button>
      ))}
    </li>
  );
}

function Fig({ n, l }: { n: string; l: string }) {
  return (
    <div className="rfig">
      <span className="rfig__n">{n}</span>
      <span className="small rfig__l">{l}</span>
    </div>
  );
}
