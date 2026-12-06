import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Empty, Result } from '../components/states';
import { Tech } from '../components/Tech';
import { HashChip, Seal } from '../components/ui';
import { api, recordLabel, shortMsp, type LedgerRecord } from '../lib/api';
import { commas, longDate, period } from '../lib/format';
import { recordLabelLocalized, useLang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { useApi } from '../lib/useApi';
import './records.css';

const PAGE = 40;

/**
 * Every committed document this caller is entitled to inspect, with live filters.
 */
export default function Records() {
  const { role } = useSession();
  const { lang, tr } = useLang();
  const auditor = role?.id === 'auditor';
  const records = useApi(() => api.records(), []);
  const [type, setType] = useState('');
  const [site, setSite] = useState('');
  const [per, setPer] = useState('');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);

  const hasFilters = Boolean(type || site || per || query.trim());
  const clearFilters = () => {
    setType('');
    setSite('');
    setPer('');
    setQuery('');
    setShown(PAGE);
  };

  return (
    <div className="recs">
      <Result query={records} pendingLabel={tr('Loading documents', 'নথিপত্র লোড হচ্ছে')}>
        {(all) => {
          const facets = {
            types: [...new Set(all.map((r) => r.record_type))].sort(),
            sites: [...new Set(all.map((r) => r.site))].sort(),
            periods: [...new Set(all.map((r) => r.period))].sort().reverse(),
          };
          const needle = query.trim().toLowerCase();
          const filtered = all
            .filter(
              (r) =>
                (!type || r.record_type === type)
                && (!site || r.site === site)
                && (!per || r.period === per)
                && (!needle
                  || [
                    recordLabel(r.record_type),
                    recordLabelLocalized(r.record_type, lang),
                    r.record_type,
                    period(r.period),
                    r.period,
                    r.site,
                    r.record_id,
                    shortMsp(r.owner_msp),
                  ].join(' ').toLowerCase().includes(needle)),
            )
            .sort((a, b) => b.committed_at.localeCompare(a.committed_at));

          return (
            <>
              <header className="recs__head">
                <div>
                  <p className="stamp-type recs__eyebrow">{role?.org}</p>
                  <h1>
                    {auditor
                      ? tr('All documents', 'সকল নথিপত্র')
                      : tr('My documents', 'আমার নথিপত্র')}
                  </h1>
                  <p className="lead recs__lede">
                    {tr(
                      `${commas(filtered.length)} of ${commas(all.length)} documents.`,
                      `${commas(all.length)}টির মধ্যে ${commas(filtered.length)}টি নথি।`,
                    )}
                    {auditor && (
                      <> {tr('You can open any of them.', 'আপনি যেকোনো নথি খুলে যাচাই করতে পারেন।')}</>
                    )}
                  </p>
                </div>
              </header>

              {facets.types.length > 1 && (
                <div className="recs__pills" role="group" aria-label={tr('Filter by document type', 'নথির ধরন অনুযায়ী বাছাই')}>
                  <button
                    type="button"
                    className={`recs__pill ${type === '' ? 'is-on' : ''}`}
                    aria-pressed={type === ''}
                    onClick={() => { setType(''); setShown(PAGE); }}
                  >
                    {tr('All types', 'সব ধরন')} ({commas(all.length)})
                  </button>
                  {facets.types.map((t) => {
                    const count = all.filter((r) => r.record_type === t).length;
                    return (
                      <button
                        key={t}
                        type="button"
                        className={`recs__pill ${type === t ? 'is-on' : ''}`}
                        aria-pressed={type === t}
                        onClick={() => { setType(type === t ? '' : t); setShown(PAGE); }}
                      >
                        {recordLabelLocalized(t, lang)} ({commas(count)})
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="recs__filters">
                <Pick
                  id="pick-type"
                  label={tr('Document type', 'নথির ধরন')}
                  allLabel={tr('All', 'সব')}
                  value={type}
                  onChange={(v) => { setType(v); setShown(PAGE); }}
                  options={facets.types}
                  render={(t) => recordLabelLocalized(t, lang)}
                />
                <Pick
                  id="pick-site"
                  label={tr('Site', 'কারখানা / সাইট')}
                  allLabel={tr('All', 'সব')}
                  value={site}
                  onChange={(v) => { setSite(v); setShown(PAGE); }}
                  options={facets.sites}
                />
                <Pick
                  id="pick-period"
                  label={tr('Month', 'মাস')}
                  allLabel={tr('All', 'সব')}
                  value={per}
                  onChange={(v) => { setPer(v); setShown(PAGE); }}
                  options={facets.periods}
                  render={period}
                />
                <label className="recs__search">
                  <span className="stamp-type">{tr('Search', 'খুঁজুন')}</span>
                  <input
                    className="input"
                    type="search"
                    value={query}
                    placeholder={tr('Type, month, site or ID', 'ধরন, মাস, কারখানা বা আইডি')}
                    onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
                  />
                </label>
                {hasFilters && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm recs__clear"
                    onClick={clearFilters}
                  >
                    {tr('Clear filters', 'ফিল্টার মুছুন')}
                  </button>
                )}
              </div>

              {filtered.length === 0 ? (
                <Empty
                  title={tr('Nothing matches', 'কিছু মেলেনি')}
                  detail={tr('Try fewer filters or clear your search.', 'ফিল্টার কমিয়ে আবার চেষ্টা করুন।')}
                />
              ) : (
                <>
                  <div className="scroll-x">
                    <table className="recstable">
                      <thead>
                        <tr>
                          <th scope="col">{tr('Document', 'নথি')}</th>
                          <th scope="col">{tr('Month', 'মাস')}</th>
                          <th scope="col">{tr('Site', 'কারখানা')}</th>
                          <th scope="col">{tr('Rows', 'সারি')}</th>
                          <th scope="col">{tr('Counter-signed', 'কাউন্টার-স্বাক্ষর')}</th>
                          <Tech><th scope="col">{tr('Fingerprint', 'ফিঙ্গারপ্রিন্ট')}</th></Tech>
                          <th scope="col">{tr('Published', 'প্রকাশিত')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.slice(0, shown).map((r) => (
                          <Row key={r.record_id} r={r} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {shown < filtered.length && (
                    <button
                      type="button"
                      className="btn btn--ghost recs__more"
                      onClick={() => setShown((n) => n + PAGE)}
                    >
                      {tr(
                        `Show ${Math.min(PAGE, filtered.length - shown)} more`,
                        `আরও ${Math.min(PAGE, filtered.length - shown)}টি দেখুন`,
                      )}
                    </button>
                  )}
                </>
              )}
            </>
          );
        }}
      </Result>
    </div>
  );
}

function Row({ r }: { r: LedgerRecord }) {
  const { lang, tr } = useLang();
  return (
    <tr className={r.status === 'superseded' ? 'is-superseded' : ''}>
      <th scope="row">
        <Link to={`/factory/records/${encodeURIComponent(r.record_id)}`}>
          {recordLabelLocalized(r.record_type, lang)}
        </Link>
        {r.status === 'superseded' && (
          <>
            {' '}
            <Seal tone="inert">{tr('Corrected', 'সংশোধিত')}</Seal>
          </>
        )}
        <Tech><span className="mono small dim"> {r.record_id}</span></Tech>
      </th>
      <td>{period(r.period)}</td>
      <td>{r.site}</td>
      <td className="mono num">{commas(r.row_count)}</td>
      <td>
        {r.witnesses.length > 0 ? (
          <Seal tone="sealed">{tr('Yes', 'হ্যাঁ')}</Seal>
        ) : (
          <span className="small dim">{tr('No', 'না')}</span>
        )}
      </td>
      <Tech><td><HashChip value={r.merkle_root} /></td></Tech>
      <td className="mono dim">{longDate(r.committed_at)}</td>
    </tr>
  );
}

function Pick({
  id, label, allLabel, value, onChange, options, render,
}: {
  id: string;
  label: string;
  allLabel: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  render?: (v: string) => string;
}) {
  return (
    <label className="recs__pick" htmlFor={id}>
      <span className="stamp-type">{label}</span>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o} value={o}>{render ? render(o) : o}</option>
        ))}
      </select>
    </label>
  );
}
