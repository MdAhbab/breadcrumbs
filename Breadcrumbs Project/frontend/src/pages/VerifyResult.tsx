import { ArrowLeft, Check, Search, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { DocumentCheck } from '../components/DocumentCheck';
import { Result } from '../components/states';
import { Tech } from '../components/Tech';
import { Disclosure, LedgerRow, Seal } from '../components/ui';
import {
  api, shortMsp,
  type Grant, type LedgerRecord, type PublicReceipt,
} from '../lib/api';
import { commas, dateTime, longDate, period } from '../lib/format';
import { recordLabelLocalized, useLang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { useApi } from '../lib/useApi';
import { useFieldLabel } from '../lib/useFieldLabel';
import './verify.css';

/**
 * Document and receipt prover:
 * - Public receipt URL (`/verify/:id`): checks receipt root against the ledger without exposing private values.
 * - Signed-in view (`/verify`): opens granted/readable documents and runs live row-level Merkle proofs.
 */
export default function VerifyResult() {
  const { id } = useParams();
  const { role } = useSession();
  return id ? <FromReceipt id={id} /> : <LiveProof signedIn={role !== null} />;
}

function useWayBack(): { to: string; label: string } {
  const { role } = useSession();
  return role
    ? { to: role.landing, label: role.workspace }
    : { to: '/', label: 'Breadcrumbs' };
}

function Bar({ children }: { children?: React.ReactNode }) {
  const { role } = useSession();
  const back = useWayBack();
  if (role) return null;
  return (
    <header className="lb__bar">
      <Link to={back.to} className="lb__back"><ArrowLeft size={15} /> {back.label}</Link>
      {children}
    </header>
  );
}

function ReceiptLookup() {
  const { tr } = useLang();
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const receipt = value.trim().replace(/\/+$/, '').split('/').pop() ?? '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (receipt) navigate(`/verify/${encodeURIComponent(receipt)}`);
  };

  return (
    <form className="receiptbox" onSubmit={submit}>
      <label className="receiptbox__label" htmlFor="receipt">
        {tr('Receipt number or link', 'রিসিট নম্বর বা লিংক')}
      </label>
      <div className="receiptbox__row">
        <input
          id="receipt"
          className="input mono"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="vr-001"
          autoComplete="off"
          spellCheck={false}
        />
        <button type="submit" className="btn btn--primary btn--md" disabled={!receipt}>
          <Search size={15} /> {tr('Check it', 'যাচাই করুন')}
        </button>
      </div>
      <p className="small receiptbox__note">
        {tr(
          'Checking any row produces a receipt. Public lookup confirms the match without revealing private figures.',
          'যেকোনো সারি যাচাই করলে রিসিট তৈরি হয়। পাবলিক যাচাইয়ে গোপন সংখ্যা না দেখিয়েই সত্যতা নিশ্চিত হয়।',
        )}
      </p>
    </form>
  );
}

/* -- the public path ------------------------------------------------------ */
function FromReceipt({ id }: { id: string }) {
  const { lang, tr } = useLang();
  const query = useApi(() => api.receipt(id), [id]);
  const labelOf = useFieldLabel();

  return (
    <div className="lb">
      <Bar>
        <Link to="/verify" className="lb__toggle small">
          {tr('Check something else', 'অন্য রিসিট যাচাই করুন')}
        </Link>
      </Bar>

      <main className="lb__main">
        <Result
          query={query}
          pendingLabel={tr('Looking up the receipt on the ledger', 'লেজারে রিসিট খোঁজা হচ্ছে')}
        >
          {(data: PublicReceipt) => {
            const ok = data.root_matches && data.receipt.result === 'match';
            return (
              <>
                <div className={`verdictbar ${ok ? 'is-ok' : 'is-bad'}`}>
                  <span className="verdictbar__mark" aria-hidden="true">
                    {ok ? <Check size={20} strokeWidth={2.5} /> : <X size={20} strokeWidth={2.5} />}
                  </span>
                  <div>
                    <h1 className="verdictbar__head">
                      {ok
                        ? tr('Verified. This receipt matches the ledger.', 'যাচাইকৃত। এই রিসিটটি আসল।')
                        : tr('Verification failed. Do not rely on this document.', 'যাচাই ব্যর্থ হয়েছে। এই নথির ওপর নির্ভর করবেন না।')}
                    </h1>
                    <p className="lead verdictbar__body">
                      {ok ? (
                        tr(
                          `Checked against the fingerprint ${data.record ? shortMsp(data.record.owner_msp) : 'the owner'} published on ${data.record ? longDate(data.record.committed_at) : 'the ledger'}. Nothing has changed since.`,
                          `${data.record ? shortMsp(data.record.owner_msp) : 'মালিক'} কর্তৃক ${data.record ? longDate(data.record.committed_at) : 'লেজারে'} প্রকাশিত ফিঙ্গারপ্রিন্টের সাথে এটি হুবহু মিলেছে। এরপর কোনো পরিবর্তন হয়নি।`,
                        )
                      ) : (
                        tr(
                          'The fingerprint on this receipt does not match the ledger root. Do not treat this as valid evidence.',
                          'এই রিসিটের ফিঙ্গারপ্রিন্ট লেজারের সাথে মেলেনি। এটি প্রমাণ হিসেবে গ্রহণযোগ্য নয়।',
                        )
                      )}
                    </p>
                  </div>
                </div>

                <section className="specimen">
                  <p className="stamp-type specimen__field">
                    {labelOf(data.record?.record_type ?? '', data.receipt.field_name)}
                  </p>
                  <p className="specimen__value specimen__value--withheld">
                    {tr('disclosed privately', 'গোপনভাবে প্রদর্শিত')}
                  </p>
                  <div className="specimen__seal">
                    <Seal tone={ok ? 'sealed' : 'broken'}>
                      {ok ? tr('Genuine', 'আসল') : tr('Failed', 'ব্যর্থ')}
                    </Seal>
                  </div>
                  <p className="specimen__note small">{data.note}</p>
                </section>

                <div className="lb__detail">
                  <Disclosure summary={tr('How this was checked', 'কীভাবে যাচাই করা হয়েছে')}>
                    <p className="small lb__explain">
                      {tr(
                        'The Merkle root was recomputed from the released row and compared with the on-chain root.',
                        'অনুমোদিত সারি থেকে মার্কেল রুট পুনরায় হিসাব করে অন-চেইন রুটের সাথে মেলানো হয়েছে।',
                      )}
                    </p>

                    <div className={`proof ${ok ? '' : 'is-bad'}`}>
                      <div className="proof__side">
                        <p className="stamp-type">{tr('Computed at check time', 'যাচাইয়ের সময় প্রাপ্ত')}</p>
                        <p className="mono proof__hash">{data.receipt.computed_root}</p>
                      </div>
                      <div className="proof__verdict">
                        <span className={`proof__badge stamp-type ${ok ? 'ok' : 'bad'}`}>
                          {data.root_matches ? tr('identical', 'অভিন্ন') : tr('different', 'ভিন্ন')}
                        </span>
                      </div>
                      <div className="proof__side">
                        <p className="stamp-type">{tr('On the ledger now', 'বর্তমানে লেজারে সংরক্ষিত')}</p>
                        <p className="mono proof__hash">
                          {data.on_chain_root ?? tr('no such record', 'কোনো রেকর্ড নেই')}
                        </p>
                      </div>
                    </div>
                  </Disclosure>

                  <Disclosure summary={tr('The receipt', 'রিসিটের বিবরণ')}>
                    <div className="receipt">
                      <LedgerRow label={tr('Receipt', 'রিসিট')}>
                        <span className="mono">{data.receipt.receipt_id}</span>
                      </LedgerRow>
                      <LedgerRow label={tr('Checked by', 'যাচাইকারী')}>
                        {shortMsp(data.receipt.verifier_msp)}
                      </LedgerRow>
                      <LedgerRow label={tr('What was checked', 'যাচাইকৃত কলাম')}>
                        {labelOf(data.record?.record_type ?? '', data.receipt.field_name)}
                      </LedgerRow>
                      <LedgerRow label={tr('Checked at', 'যাচাইয়ের সময়')}>
                        {dateTime(data.receipt.verified_at)}
                      </LedgerRow>
                      <LedgerRow label={tr('Result', 'ফলাফল')}>
                        {data.receipt.result === 'match'
                          ? tr('Matched. The document is genuine.', 'মিলেছে। নথিটি আসল।')
                          : tr('Did not match. Verification failed.', 'মেলেনি। যাচাই ব্যর্থ।')}
                      </LedgerRow>
                      {data.record && (
                        <>
                          <LedgerRow label={tr('Document', 'নথি আইডি')}>
                            <span className="mono">{data.record.record_id}</span>
                          </LedgerRow>
                          <LedgerRow label={tr('What it is', 'নথির ধরন')}>
                            {recordLabelLocalized(data.record.record_type, lang)} ·{' '}
                            {period(data.record.period)} · {data.record.site}
                          </LedgerRow>
                          <LedgerRow label={tr('Rows in the document', 'মোট সারি')}>
                            {tr(
                              `${commas(data.record.row_count)}, of which one was released`,
                              `মোট ${commas(data.record.row_count)}টি সারি (১টি প্রদর্শিত)`,
                            )}
                          </LedgerRow>
                        </>
                      )}
                      <Tech>
                        <LedgerRow label={tr('Permission', 'অনুমতি আইডি')}>
                          <span className="mono">{data.receipt.grant_id}</span>
                        </LedgerRow>
                      </Tech>
                    </div>
                  </Disclosure>

                  <Afterword />
                </div>
              </>
            );
          }}
        </Result>
      </main>
    </div>
  );
}

/* -- the signed-in path --------------------------------------------------- */
const PAGE = 12;

type Scope = 'held' | 'read' | 'all';

const SCOPES: { id: Scope; en: string; bn: string }[] = [
  { id: 'held', en: 'Released to me', bn: 'আমার জন্য অনুমোদিত' },
  { id: 'read', en: 'Read only', bn: 'শুধু পঠনযোগ্য' },
  { id: 'all', en: 'All', bn: 'সব নথি' },
];

function LiveProof({ signedIn }: { signedIn: boolean }) {
  const { lang, tr } = useLang();
  const back = useWayBack();
  const [params] = useSearchParams();
  const labelOf = useFieldLabel();

  const records = useApi(
    () => (signedIn ? api.records() : Promise.resolve([] as LedgerRecord[])),
    [signedIn],
  );
  const grants = useApi(
    () => (signedIn ? api.grants() : Promise.resolve([] as Grant[])),
    [signedIn],
  );

  const [chosen, setChosen] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<Scope>('held');
  const [listed, setListed] = useState(PAGE);

  const link = `${params.get('grant') ?? ''}|${params.get('record') ?? ''}`;
  useEffect(() => { setChosen(null); setPicking(false); }, [link]);

  useEffect(() => { setListed(PAGE); }, [query, scope]);

  if (!signedIn) {
    return (
      <div className="lb">
        <Bar />
        <main className="lb__main">
          <div className="verdictbar">
            <div>
              <h1 className="verdictbar__head">{tr('Check a receipt.', 'রিসিট যাচাই করুন।')}</h1>
              <p className="lead verdictbar__body">
                {tr(
                  'Paste a verification receipt ID or link below. Sign in to inspect granted documents.',
                  'রিসিট নম্বর বা লিংক নিচে পেস্ট করুন। অনুমোদিত নথি দেখতে সাইন ইন করুন।',
                )}
              </p>
            </div>
          </div>
          <section className="specimen">
            <ReceiptLookup />
          </section>
          <div className="lb__detail"><Afterword /></div>
        </main>
      </div>
    );
  }

  return (
    <div className="lb">
      <Bar />

      <main className="lb__main lb__main--wide">
        <Result
          query={records}
          pendingLabel={tr('Reading what you can open', 'অনুমোদিত নথি লোড হচ্ছে')}
        >
          {(all: LedgerRecord[]) => {
            if (all.length === 0) {
              return (
                <>
                  <div className="verdictbar">
                    <div>
                      <h1 className="verdictbar__head">
                        {tr('Nothing to check yet.', 'এখনও যাচাই করার মতো নথি নেই।')}
                      </h1>
                      <p className="lead verdictbar__body">
                        {tr(
                          'No document columns have been released to you yet. Request a column from a factory first.',
                          'আপনাকে এখনও কোনো নথির কলাম অনুমোদন করা হয়নি। প্রথমে কারখানার কাছে অনুরোধ পাঠান।',
                        )}
                      </p>
                    </div>
                  </div>
                  <section className="specimen">
                    <ReceiptLookup />
                  </section>
                </>
              );
            }

            const live = (grants.data ?? []).filter((g) => g.status === 'active');
            const held = new Set(live.map((g) => g.record_id));

            const askedGrant = params.get('grant');
            const grantNamed = askedGrant
              ? (grants.data ?? []).find((g) => g.grant_id === askedGrant)
              : undefined;
            const wanted = grantNamed?.record_id ?? params.get('record') ?? null;
            const reachable = wanted && all.some((r) => r.record_id === wanted) ? wanted : null;
            const missed =
              !grants.loading
              && Boolean(askedGrant || params.get('record'))
              && !reachable;

            const ordered = [...all].sort(
              (a, b) => Number(held.has(b.record_id)) - Number(held.has(a.record_id)),
            );
            const recordId = chosen ?? reachable ?? ordered[0].record_id;
            const record = all.find((r) => r.record_id === recordId) ?? ordered[0];
            const mine = live.filter((g) => g.record_id === record.record_id);
            const releasable = ordered.filter((r) => held.has(r.record_id));
            const readOnly = ordered.filter((r) => !held.has(r.record_id));

            const pool = scope === 'held' ? releasable : scope === 'read' ? readOnly : ordered;
            const needle = query.trim().toLowerCase();
            const matching = needle
              ? pool.filter((r) =>
                [
                  recordLabelLocalized(r.record_type, lang),
                  r.record_type,
                  period(r.period),
                  r.period,
                  r.site,
                  r.record_id,
                  shortMsp(r.owner_msp),
                ].join(' ').toLowerCase().includes(needle))
              : pool;

            return (
              <>
                <div className="verdictbar">
                  <div>
                    <h1 className="verdictbar__head">{tr('Verify a document', 'নথি যাচাই করুন')}</h1>
                    <p className="lead verdictbar__body">
                      {tr(
                        'Open a document and verify its disclosed rows against the on-chain root.',
                        'নথি খুলুন এবং প্রতিটি অনুমোদিত সারি অন-চেইন রুটের সাথে যাচাই করুন।',
                      )}
                    </p>
                  </div>
                </div>

                <div className="lb__detail">
                  {missed && (
                    <p className="lb__missed">
                      {tr(
                        'That grant link is no longer open (permission may have been withdrawn). Showing another available document below.',
                        'লিংকের নথিটি এখন আর খোলা যাবে না (সম্ভবত অনুমতি প্রত্যাহার করা হয়েছে)। নিচে অন্য একটি অনুমোদিত নথি দেখানো হচ্ছে।',
                      )}
                    </p>
                  )}

                  <section className="docbar">
                    <div className="docbar__now">
                      <div className="docbar__what">
                        <p className="docbar__name">
                          {recordLabelLocalized(record.record_type, lang)} · {period(record.period)} ·{' '}
                          {record.site}
                        </p>
                        <p className="small docbar__meta">
                          {shortMsp(record.owner_msp)} · {tr('published', 'প্রকাশিত')}{' '}
                          {longDate(record.committed_at)}
                          <Tech> · <span className="mono">{record.record_id}</span></Tech>
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={() => setPicking((open) => !open)}
                        aria-expanded={picking}
                      >
                        <Search size={13} />
                        {picking ? tr('Close', 'বন্ধ করুন') : tr('Change document', 'নথি পরিবর্তন')}
                      </button>
                    </div>

                    {mine.length > 0 ? (
                      <ul className="docbar__held">
                        {mine.map((g) => (
                          <li key={g.grant_id} className="docbar__grant">
                            <Seal tone="sealed">
                              {labelOf(record.record_type, g.field_name)}
                            </Seal>
                            <span className="small docbar__until">
                              {tr('until', 'মেয়াদ')} {longDate(g.expires_at)}
                            </span>
                          </li>
                        ))}
                        <li className="small docbar__note">
                          {tr('Released to you. You can prove these rows.', 'আপনার জন্য অনুমোদিত। আপনি এগুলো যাচাই করতে পারবেন।')}
                        </li>
                      </ul>
                    ) : (
                      <p className="small docbar__note">{tr('Read only.', 'শুধু পঠনযোগ্য।')}</p>
                    )}

                    {picking && (
                      <div className="docpick">
                        <div className="docpick__controls">
                          <label className="docpick__search">
                            <span className="visually-hidden">
                              {tr('Search documents', 'নথি খুঁজুন')}
                            </span>
                            <Search size={14} aria-hidden="true" />
                            <input
                              className="input"
                              type="search"
                              value={query}
                              placeholder={tr('Month, site or document type…', 'মাস, কারখানা বা নথির ধরন…')}
                              onChange={(e) => setQuery(e.target.value)}
                              autoFocus
                            />
                          </label>
                          <div
                            className="docpick__scopes"
                            role="group"
                            aria-label={tr('Which documents', 'কোন নথিসমূহ')}
                          >
                            {SCOPES.map(({ id, en, bn }) => (
                              <button
                                key={id}
                                type="button"
                                className={`docpick__scope ${scope === id ? 'is-on' : ''}`}
                                aria-pressed={scope === id}
                                onClick={() => setScope(id)}
                              >
                                {lang === 'bn' ? bn : en}
                                <span className="docpick__count">
                                  {commas(
                                    id === 'held' ? releasable.length
                                      : id === 'read' ? readOnly.length
                                        : ordered.length,
                                  )}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>

                        {matching.length === 0 ? (
                          <p className="small docpick__none">
                            {scope === 'held' && readOnly.length > 0
                              ? tr('Nothing matches. Try "Read only".', 'কিছু পাওয়া যায়নি। "শুধু পঠনযোগ্য" চেষ্টা করুন।')
                              : tr('Nothing matches. Try a month or site.', 'কিছু পাওয়া যায়নি। অন্য মাস বা সাইট লিখুন।')}
                          </p>
                        ) : (
                          <>
                            <p className="small docpick__tally">
                              {matching.length === ordered.length
                                ? tr(`${commas(matching.length)} documents`, `মোট ${commas(matching.length)}টি নথি`)
                                : tr(
                                  `${commas(matching.length)} of ${commas(ordered.length)} documents`,
                                  `${commas(ordered.length)}টির মধ্যে ${commas(matching.length)}টি নথি`,
                                )}
                            </p>
                            <ul className="docpick__list">
                              {matching.slice(0, listed).map((r) => (
                                <li key={r.record_id}>
                                  <button
                                    type="button"
                                    className={`docpick__row ${
                                      r.record_id === record.record_id ? 'is-on' : ''}`}
                                    onClick={() => {
                                      setChosen(r.record_id);
                                      setPicking(false);
                                    }}
                                  >
                                    <span className="docpick__rowname">
                                      {recordLabelLocalized(r.record_type, lang)} · {period(r.period)} ·{' '}
                                      {r.site}
                                    </span>
                                    <span className="small docpick__rowmeta">
                                      <Tech><span className="mono">{r.record_id}</span> · </Tech>
                                      {commas(r.row_count)} {tr('rows', 'সারি')} · {shortMsp(r.owner_msp)}
                                    </span>
                                    <span className={`docpick__tag ${
                                      held.has(r.record_id) ? 'is-held' : ''}`}
                                    >
                                      {held.has(r.record_id)
                                        ? tr(
                                          `${commas(live.filter((g) => g.record_id === r.record_id).length)} released`,
                                          `${commas(live.filter((g) => g.record_id === r.record_id).length)}টি অনুমোদিত`,
                                        )
                                        : tr('read only', 'পঠনযোগ্য')}
                                    </span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                            {matching.length > listed && (
                              <button
                                type="button"
                                className="btn btn--ghost btn--sm"
                                onClick={() => setListed((n) => n + PAGE)}
                              >
                                {tr(
                                  `Show ${Math.min(PAGE, matching.length - listed)} more`,
                                  `আরও ${Math.min(PAGE, matching.length - listed)}টি দেখুন`,
                                )}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </section>

                  <DocumentCheck key={record.record_id} recordId={record.record_id} />

                  <Disclosure summary={tr('Look up a public receipt ID', 'পাবলিক রিসিট নম্বর যাচাই করুন')}>
                    <ReceiptLookup />
                  </Disclosure>
                </div>

                <footer className="lb__after">
                  {mine.length > 0 && (
                    <p className="lb__after-lede">
                      {tr(
                        'Anyone can verify the receipt left by a row check without seeing private values.',
                        'যেকোনো পক্ষ গোপন মান না দেখেই যাচাই রিসিটটি পরীক্ষা করতে পারবে।',
                      )}
                    </p>
                  )}
                  <div className="lb__after-actions">
                    <Link to={back.to} className="btn btn--primary btn--md">
                      {tr(`Back to ${back.label}`, `${back.label}-এ ফিরে যান`)}
                    </Link>
                  </div>
                </footer>
              </>
            );
          }}
        </Result>
      </main>
    </div>
  );
}

function Afterword() {
  const { role } = useSession();
  const { tr } = useLang();
  return (
    <footer className="lb__after">
      <p className="lb__after-lede">
        {tr(
          'Anyone with a receipt link can run this check without an account.',
          'রিসিট লিংক থাকলে অ্যাকাউন্ট ছাড়াই এই যাচাই করা যায়।',
        )}
      </p>
      <div className="lb__after-actions">
        {role ? (
          <Link to={role.landing} className="btn btn--primary btn--md">
            {tr(`Back to ${role.workspace}`, `${role.workspace}-এ ফিরে যান`)}
          </Link>
        ) : (
          <>
            <Link to="/" className="btn btn--primary btn--md">
              {tr('What Breadcrumbs is', 'Breadcrumbs সম্পর্কে জানুন')}
            </Link>
            <Link to="/login" className="btn btn--secondary btn--md">
              {tr('Sign in', 'সাইন ইন করুন')}
            </Link>
          </>
        )}
      </div>
    </footer>
  );
}

