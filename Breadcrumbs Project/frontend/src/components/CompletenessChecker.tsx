import { AlertTriangle, Check, Loader2, RotateCcw, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import {
  ApiError, api, purposeLabel,
  type Completeness, type Grant, type LedgerRecord, type PeriodSeal,
} from '../lib/api';
import { commas, longDate, shortHash } from '../lib/format';
import { useLang } from '../lib/i18n';
import { useFieldLabel } from '../lib/useFieldLabel';
import { Failed } from './states';
import { Tech } from './Tech';
import './mechanisms.css';
import './completeness.css';

type Filter = 'all' | 'provable' | 'unprovable' | 'signed' | 'excluded';

/**
 * Monthly completeness checker: verifies whether the set of disclosed document
 * IDs matches the sealed period count and sorted Merkle root on the ledger.
 */
export function CompletenessChecker({
  seal,
  given,
  grants,
  readsEverything = false,
}: {
  seal: PeriodSeal;
  given: LedgerRecord[];
  grants: Grant[];
  readsEverything?: boolean;
}) {
  const { tr } = useLang();
  const ids = useMemo(() => given.map((r) => r.record_id).sort(), [given]);
  const [disclosed, setDisclosed] = useState<string[]>(ids);
  const [result, setResult] = useState<Completeness | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  const key = ids.join('|');
  useEffect(() => setDisclosed(ids.slice()), [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let live = true;
    setBusy(true);
    setError(null);
    api
      .completeness({
        owner_msp: seal.owner_msp,
        site: seal.site,
        record_type: seal.record_type,
        period: seal.period,
        disclosed_record_ids: [...new Set(disclosed)],
      })
      .then((r) => live && setResult(r))
      .catch((err: unknown) => {
        if (!live) return;
        setResult(null);
        setError(
          err instanceof ApiError
            ? err
            : new ApiError(0, tr('The completeness check failed.', 'সম্পূর্ণতা যাচাই ব্যর্থ হয়েছে।')),
        );
      })
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, [disclosed, seal, tr]);

  const toggle = (id: string) =>
    setDisclosed((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));

  const shortfall = Math.max(
    0,
    (result?.sealed_count ?? 0) - (result?.disclosed_count ?? 0),
  );

  const whatIf = disclosed.length !== ids.length;

  return (
    <div className="cchk">
      <Given
        given={given}
        grants={grants}
        disclosed={disclosed}
        onToggle={toggle}
        readsEverything={readsEverything}
      />

      {error ? (
        <Failed error={error} />
      ) : result === null ? (
        <div className="cchk__verdict">
          <div className="cchk__banner">
            <Loader2 size={18} /> <span>{tr('Checking the ledger…', 'লেজার যাচাই করা হচ্ছে…')}</span>
          </div>
        </div>
      ) : !result.sealed ? (
        <div className="cchk__verdict is-short">
          <div className="cchk__banner">
            <AlertTriangle size={18} />
            <span>
              {result.status === 'reopened'
                ? tr(
                  'This month was reopened and has not been re-sealed yet.',
                  'এই মাসটি পুনরায় খোলা হয়েছে এবং এখনও পুনঃসিল করা হয়নি।',
                )
                : tr('This month has not been sealed yet.', 'এই মাসটি এখনও সিল করা হয়নি।')}
            </span>
          </div>
          <p className="cchk__reason">{result.reason}</p>
        </div>
      ) : (
        <div className={`cchk__verdict ${result.complete ? 'is-ok' : 'is-short'}`}>
          <div className="cchk__banner">
            {result.complete ? <Check size={18} strokeWidth={2.5} /> : <AlertTriangle size={18} />}
            <span>
              {result.complete
                ? readsEverything
                  ? tr(
                    'Every sealed document in this month is visible to your audit role.',
                    'এই সিলকৃত মাসের সকল নথি আপনার অডিট রোলে দৃশ্যমান।',
                  )
                  : tr(
                    'Complete. Nothing is missing from this sealed month.',
                    'সম্পূর্ণ। এই সিলকৃত মাস থেকে কোনো নথি বাদ পড়েনি।',
                  )
                : shortfall > 0
                  ? tr(
                    `Gap detected: ${commas(result.disclosed_count ?? 0)} disclosed vs. ${commas(result.sealed_count ?? 0)} sealed.`,
                    `ঘাটতি শনাক্ত: ${commas(result.sealed_count ?? 0)}টি সিলকৃত নথির মধ্যে ${commas(result.disclosed_count ?? 0)}টি দেখানো হয়েছে।`,
                  )
                  : tr(
                    'Disclosed documents do not match the sealed month root.',
                    'প্রদর্শিত নথিগুলো সিলকৃত মাসের রুটের সাথে মিলছে না।',
                  )}
            </span>
            {busy && <span className="small dim">{tr('rechecking…', 'পুনরায় যাচাই হচ্ছে…')}</span>}
          </div>

          {whatIf && (
            <div className="cchk__whatif">
              <span>
                {tr(
                  `What-if test: you unchecked ${commas(ids.length - disclosed.length)}. Checking ${commas(disclosed.length)} remaining.`,
                  `পরীক্ষামূলক মোড: আপনি ${commas(ids.length - disclosed.length)}টি বাদ দিয়েছেন। বাকি ${commas(disclosed.length)}টি যাচাই হচ্ছে।`,
                )}
              </span>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setDisclosed(ids.slice())}
              >
                <RotateCcw size={12} /> {tr('Restore all', 'সব ফিরিয়ে আনুন')}
              </button>
            </div>
          )}

          <div className="cchk__counts">
            <div>
              <span className="cchk__n">{result.sealed_count}</span>
              <span className="stamp-type">{tr('sealed on ledger', 'লেজারে সিলকৃত')}</span>
            </div>
            <span className="cchk__vs" aria-hidden="true">/</span>
            <div>
              <span className="cchk__n">{result.disclosed_count}</span>
              <span className="stamp-type">
                {readsEverything
                  ? tr('readable by auditor', 'অডিটরের জন্য দৃশ্যমান')
                  : tr('disclosed to you', 'আপনাকে প্রদর্শিত')}
              </span>
            </div>
          </div>

          <p className="small cchk__when">
            {tr(
              `Sealed on ${longDate(seal.sealed_at)}, before selective sharing.`,
              `শেয়ারিংয়ের আগেই ${longDate(seal.sealed_at)} তারিখে সিলকৃত।`,
            )}
          </p>

          <Tech>
            <div className="cchk__roots">
              <div className="cchk__root">
                <span className="stamp-type">{tr('Sealed month root', 'সিলকৃত মাসের রুট')}</span>
                <span className="mono">{shortHash(result.sealed_root ?? '')}</span>
              </div>
              <div className={`cchk__root ${result.complete ? '' : 'is-bad'}`}>
                <span className="stamp-type">{tr('Root of disclosed set', 'প্রদর্শিত সেটের রুট')}</span>
                <span className="mono">{shortHash(result.computed_root ?? '')}</span>
              </div>
            </div>
          </Tech>

          <p className="cchk__reason">
            {result.complete
              ? readsEverything
                ? tr(
                  'Auditors read the full channel; buyers see only documents disclosed to them.',
                  'অডিটররা পুরো চ্যানেল দেখতে পান; ক্রেতারা কেবল তাদের জন্য অনুমোদিত নথি দেখেন।',
                )
                : tr('All sealed records are accounted for.', 'সকল সিলকৃত নথি সঠিকভাবে উপস্থিত আছে।')
              : shortfall > 0
                ? tr(
                  `${commas(shortfall)} document${shortfall === 1 ? ' is' : 's are'} missing from the disclosed set. Counts and roots diverge.`,
                  `প্রদর্শিত তালিকা থেকে ${commas(shortfall)}টি নথি অনুপস্থিত। সংখ্যা ও মার্কেল রুট মিলছে না।`,
                )
                : tr(
                  'The disclosed records do not match the sealed month commitment.',
                  'প্রদর্শিত নথিগুলো সিলকৃত মাসের কমিটমেন্টের সাথে মিলছে না।',
                )}
            <Tech><span className="small dim"> {result.reason}</span></Tech>
          </p>

          {!result.complete && !readsEverything && (
            <p className="small cchk__cannot">
              {tr(
                'Missing document IDs cannot be named here because they were never disclosed to you.',
                'অনুপস্থিত নথির আইডি এখানে দেখানো সম্ভব নয়, কারণ সেগুলো আপনাকে শেয়ার করা হয়নি।',
              )}
            </p>
          )}

          {(result.amendment_count ?? 0) > 0 && (
            <p className="small cchk__amend">
              {tr(
                `This month was amended ${result.amendment_count} time${result.amendment_count === 1 ? '' : 's'}. See amendment history below.`,
                `এই মাসটি ${result.amendment_count} বার সংশোধন করা হয়েছে। নিচে সংশোধনের ইতিহাস দেখুন।`,
              )}
            </p>
          )}

          <p className="small cchk__limit">
            {tr(
              'Scope limit: this check proves omission of committed records, not files never uploaded to the ledger.',
              'যাচাইয়ের পরিধি: এই যাচাই কেবল লেজারে তোলা নথির গোপন করা ধরে, আপলোড না হওয়া নথি নয়।',
            )}
          </p>
        </div>
      )}
    </div>
  );
}

function Given({
  given, grants, disclosed, onToggle, readsEverything,
}: {
  given: LedgerRecord[];
  grants: Grant[];
  disclosed: string[];
  onToggle: (id: string) => void;
  readsEverything: boolean;
}) {
  const { tr } = useLang();
  const fieldLabel = useFieldLabel();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [shown, setShown] = useState(10);

  useEffect(() => setShown(10), [query, filter]);

  const provable = new Set(grants.map((g) => g.record_id));
  const rows = given.reduce((n, r) => n + r.row_count, 0);
  const sizes = given.map((r) => r.row_count);
  const signed = given.filter((r) => r.witnesses.length > 0).length;
  const dates = [...new Set(given.map((r) => r.committed_at))].sort();
  const columns = [...new Set(grants.map((g) => g.field_name))]
    .map((f) => fieldLabel(given[0]?.record_type ?? '', f));
  const purposes = [...new Set(grants.map((g) => g.purpose_code))];

  const options: { id: Filter; label: string }[] = [
    { id: 'all', label: tr(`All ${given.length}`, `সবগুলো (${given.length})`) },
    ...(provable.size > 0 && provable.size < given.length
      ? [
        {
          id: 'provable' as Filter,
          label: tr(`Released to you (${provable.size})`, `অনুমোদিত (${provable.size})`),
        },
        {
          id: 'unprovable' as Filter,
          label: tr(`Read only (${given.length - provable.size})`, `শুধু পঠনযোগ্য (${given.length - provable.size})`),
        },
      ]
      : []),
    ...(signed > 0 && signed < given.length
      ? [{ id: 'signed' as Filter, label: tr(`Counter-signed (${signed})`, `সাক্ষী-স্বাক্ষরিত (${signed})`) }]
      : []),
    ...(disclosed.length < given.length
      ? [{
        id: 'excluded' as Filter,
        label: tr(`Unchecked (${given.length - disclosed.length})`, `বাদ দেওয়া (${given.length - disclosed.length})`),
      }]
      : []),
  ];

  const needle = query.trim().toLowerCase();
  const matching = given.filter((r) => {
    if (needle && !r.record_id.toLowerCase().includes(needle)) return false;
    if (filter === 'provable') return provable.has(r.record_id);
    if (filter === 'unprovable') return !provable.has(r.record_id);
    if (filter === 'excluded') return !disclosed.includes(r.record_id);
    if (filter === 'signed') return r.witnesses.length > 0;
    return true;
  });

  if (given.length === 0) {
    return (
      <div className="cchk__input">
        <p className="stamp-type cchk__label">{tr('Disclosed documents', 'প্রদর্শিত নথিসমূহ')}</p>
        <p className="small cchk__hint">
          {tr('No documents from this month are disclosed to your account.', 'এই মাসের কোনো নথি আপনার অ্যাকাউন্টে প্রদর্শিত নেই।')}
        </p>
      </div>
    );
  }

  return (
    <div className="cchk__input">
      <p className="stamp-type cchk__label">
        {readsEverything
          ? tr('Readable documents in this month', 'এই মাসের দৃশ্যমান নথিসমূহ')
          : tr('Disclosed to you', 'আপনাকে প্রদর্শিত নথিসমূহ')}
      </p>

      <p className="small cchk__summary">
        <strong>
          {tr(
            `${commas(given.length)} document${given.length === 1 ? '' : 's'}`,
            `${commas(given.length)}টি নথি`,
          )}
        </strong>
        {' · '}{commas(rows)} {tr('rows total', 'মোট সারি')}
        {sizes.length > 1 && tr(
          `, ${commas(Math.min(...sizes))} to ${commas(Math.max(...sizes))} each`,
          `, প্রতিটিতে ${commas(Math.min(...sizes))}-${commas(Math.max(...sizes))} সারি`,
        )}
        {dates.length === 1
          ? ` · ${tr('published', 'প্রকাশিত')} ${longDate(dates[0])}`
          : ` · ${tr('published', 'প্রকাশিত')} ${longDate(dates[0])} - ${longDate(dates[dates.length - 1])}`}
        {signed > 0 && ` · ${commas(signed)} ${tr('counter-signed', 'সাক্ষী-স্বাক্ষরিত')}`}
      </p>

      {columns.length > 0 && (
        <p className="small cchk__released">
          {tr('Shared columns:', 'শেয়ারকৃত কলাম:')} {columns.join(', ')}
          {purposes.length === 1 && `, ${purposeLabel(purposes[0]).toLowerCase()}`}.
        </p>
      )}

      <div className="cchk__tools">
        <label className="cchk__search">
          <span className="visually-hidden">{tr('Search these documents', 'নথি খুঁজুন')}</span>
          <Search size={13} aria-hidden="true" />
          <input
            className="input"
            type="search"
            value={query}
            placeholder={tr('Find a document ID…', 'নথি আইডি খুঁজুন…')}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {options.length > 1 && (
          <select
            className="input cchk__filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
            aria-label={tr('Filter documents', 'নথি ফিল্টার')}
          >
            {options.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        )}
      </div>

      {matching.length === 0 ? (
        <p className="small cchk__hint">
          {tr('No documents match that filter.', 'এই ফিল্টারে কোনো নথি পাওয়া যায়নি।')}
        </p>
      ) : (
        <>
          <ul className="cchk__list">
            {matching.slice(0, shown).map((r) => {
              const on = disclosed.includes(r.record_id);
              return (
                <li key={r.record_id}>
                  <button
                    type="button"
                    className={`cchk__item ${on ? 'is-on' : ''}`}
                    onClick={() => onToggle(r.record_id)}
                    aria-pressed={on}
                  >
                    <span className="cchk__box" aria-hidden="true">
                      {on && <Check size={12} strokeWidth={3} />}
                    </span>
                    <span className="mono cchk__id">{r.record_id}</span>
                    <span className="small cchk__rows">
                      {commas(r.row_count)} {tr('rows', 'সারি')}
                    </span>
                    {!on && (
                      <span className="small cchk__held">
                        {tr('excluded in test', 'পরীক্ষায় বাদ দেওয়া')}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="cchk__more">
            {matching.length > shown && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setShown((n) => n + 20)}
              >
                {tr(
                  `Show ${Math.min(20, matching.length - shown)} more`,
                  `আরও ${Math.min(20, matching.length - shown)}টি দেখুন`,
                )}
              </button>
            )}
            <p className="small cchk__hint">
              {matching.length < given.length
                ? tr(
                  `Showing ${commas(Math.min(shown, matching.length))} of ${commas(matching.length)} matching. Untick any row to test omission detection.`,
                  `মিল পাওয়া ${commas(matching.length)}টির মধ্যে ${commas(Math.min(shown, matching.length))}টি প্রদর্শিত। বাদ পড়ার প্রভাব দেখতে যেকোনোটি আনটিক করুন।`,
                )
                : tr(
                  `Showing ${commas(Math.min(shown, matching.length))} of ${commas(given.length)}. Untick any row to test omission detection.`,
                  `মোট ${commas(given.length)}টির মধ্যে ${commas(Math.min(shown, matching.length))}টি প্রদর্শিত। বাদ পড়ার প্রভাব দেখতে যেকোনোটি আনটিক করুন।`,
                )}
            </p>
          </div>
        </>
      )}
    </div>
  );
}

