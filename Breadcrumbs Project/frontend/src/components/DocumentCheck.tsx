import { Check, Eye, Lock, Play, X } from 'lucide-react';
import { useState } from 'react';

import {
  ApiError, api,
  type Grant, type RecordPreview as Preview, type RecordReviews,
} from '../lib/api';
import { commas } from '../lib/format';
import { useLang } from '../lib/i18n';
import { useApi, type Query } from '../lib/useApi';
import { ReviewSignoff, ReviewSignoffPanel } from './ReviewSignoff';
import { Failed, Result } from './states';
import './documentcheck.css';

type RowState = 'checking' | 'passed' | 'failed' | undefined;

/**
 * Redacted document table paired with live per-row and batch Merkle verification
 * against the on-chain root, plus individual review confirmation below.
 */
export function DocumentCheck({
  recordId, reviews,
}: {
  recordId: string;
  reviews?: Query<RecordReviews>;
}) {
  const { tr } = useLang();
  const preview = useApi(() => api.recordPreview(recordId, 500), [recordId]);
  const grants = useApi(() => api.grants(), []);

  const [state, setState] = useState<Record<number, RowState>>({});
  const [running, setRunning] = useState(false);
  const [at, setAt] = useState(0);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [receiptTick, setReceiptTick] = useState(0);

  const provable: Grant[] = (grants.data ?? []).filter(
    (g) => g.record_id === recordId && g.status === 'active',
  );

  const syncReviewReceipts = () => {
    if (reviews) {
      reviews.reload();
    } else {
      setReceiptTick((n) => n + 1);
    }
  };

  const checkRow = async (index: number, notifyReviews = true) => {
    if (!provable.length) return false;
    setState((s) => ({ ...s, [index]: 'checking' }));
    let ok = true;
    for (const grant of provable) {
      try {
        const proof = await api.proveRow({
          grant_id: grant.grant_id,
          record_id: recordId,
          row_index: index,
          field_name: grant.field_name,
          receipt_id: `vr-${grant.grant_id}-${index}-${Date.now().toString(36)}`,
        });
        if (!proof.verified) ok = false;
      } catch (err) {
        ok = false;
        if (err instanceof ApiError) setFailure(err);
      }
    }
    setState((s) => ({ ...s, [index]: ok ? 'passed' : 'failed' }));
    if (notifyReviews) syncReviewReceipts();
    return ok;
  };

  const checkAll = async (count: number) => {
    setRunning(true);
    setFailure(null);
    for (let i = 0; i < count; i += 1) {
      setAt(i + 1);
      await checkRow(i, false);
    }
    setRunning(false);
    setAt(0);
    syncReviewReceipts();
  };

  return (
    <>
      <section className="doc">
        <Result
          query={preview}
          pendingLabel={tr('Opening the document', 'নথি খোলা হচ্ছে')}
        >
          {(p: Preview) => {
            const checked = Object.values(state).filter((v) => v === 'passed').length;
            const failed = Object.values(state).filter((v) => v === 'failed').length;
            const receipts = p.shown_rows * provable.length;

            return (
              <>
                <header className="doc__head">
                  <div>
                    <h2 className="doc__title">
                      {tr('Disclosed rows and ledger proof', 'দৃশ্যমান সারি ও লেজার যাচাই')}
                    </h2>
                    <p className="small doc__sub">
                      {tr(
                        `${commas(p.shown_rows)} row${p.shown_rows === 1 ? '' : 's'} · ${p.readable_columns} of ${p.total_columns} columns visible`,
                        `${commas(p.shown_rows)}টি সারি · মোট ${p.total_columns}টির মধ্যে ${p.readable_columns}টি কলাম দৃশ্যমান`,
                      )}
                    </p>
                  </div>
                  {provable.length > 0 && (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => void checkAll(p.shown_rows)}
                      disabled={running}
                      title={tr(
                        `Writes ${commas(receipts)} receipt${receipts === 1 ? '' : 's'} to the ledger`,
                        `লেজারে ${commas(receipts)}টি যাচাই রিসিট সংরক্ষণ করবে`,
                      )}
                    >
                      <Play size={13} />
                      {running
                        ? tr(
                          `Checking row ${commas(at)} of ${commas(p.shown_rows)}…`,
                          `সারি ${commas(at)} / ${commas(p.shown_rows)} যাচাই হচ্ছে…`,
                        )
                        : tr('Check every row against the ledger', 'সব সারি লেজারের সাথে যাচাই করুন')}
                    </button>
                  )}
                </header>

                {p.access !== 'owner' && (
                  <div className="doc__explain">
                    <p className="doc__explainline">
                      {provable.length > 0
                        ? tr(
                          'Each check recomputes the salted Merkle path against the factory root and writes a receipt under your name.',
                          'প্রতিটি যাচাই কারখানার রুটের সাথে মার্কেল পথ মিলিয়ে দেখে এবং আপনার নামে রিসিট সংরক্ষণ করে।',
                        )
                        : tr(
                          'No provable field grant is active on this document.',
                          'এই নথির কোনো কলামের ওপর আপনার যাচাই অনুমতি সক্রিয় নেই।',
                        )}
                    </p>
                  </div>
                )}

                {(checked > 0 || failed > 0) && (
                  <p className={`doc__tally ${failed ? 'is-bad' : 'is-ok'}`}>
                    {failed === 0
                      ? tr(
                        `${commas(checked)} row${checked === 1 ? '' : 's'} checked against the ledger. Every row matched.`,
                        `${commas(checked)}টি সারি লেজারের সাথে যাচাই করা হয়েছে। প্রতিটি সারি হুবহু মিলেছে।`,
                      )
                      : tr(
                        `${commas(checked)} matched, ${commas(failed)} did not match. A mismatch indicates post-commit tampering.`,
                        `${commas(checked)}টি মিলেছে, ${commas(failed)}টি মেলেনি। অমিল মানে নথি প্রকাশের পর পরিবর্তন হয়েছে।`,
                      )}
                  </p>
                )}

                {failure && <Failed error={failure} />}

                <div className="doc__scroll scroll-x">
                  <table className="doc__table">
                    <thead>
                      <tr>
                        {provable.length > 0 && (
                          <th scope="col" className="doc__checkcol">{tr('Check', 'যাচাই')}</th>
                        )}
                        <th scope="col" className="doc__rowno">{tr('Row', 'সারি')}</th>
                        {p.columns.map((c) => (
                          <th
                            key={c.name}
                            scope="col"
                            className={c.visible ? '' : 'is-hidden'}
                            title={c.reason}
                          >
                            <span className="doc__th">
                              {c.visible
                                ? <Eye size={11} className="doc__eye" aria-hidden="true" />
                                : <Lock size={11} aria-hidden="true" />}
                              {c.label}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {p.rows.map((row, i) => {
                        const rowState = state[i];
                        return (
                          <tr key={i} className={rowState ? `is-${rowState}` : ''}>
                            {provable.length > 0 && (
                              <td className="doc__checkcol">
                                <button
                                  type="button"
                                  className={`doc__check is-${rowState ?? 'idle'}`}
                                  onClick={() => void checkRow(i)}
                                  disabled={running || rowState === 'checking'}
                                  aria-label={tr(
                                    `Check row ${i + 1} against the ledger`,
                                    `সারি ${i + 1} লেজারের সাথে যাচাই করুন`,
                                  )}
                                >
                                  {rowState === 'passed' ? <Check size={12} strokeWidth={3} />
                                    : rowState === 'failed' ? <X size={12} strokeWidth={3} />
                                      : rowState === 'checking' ? '…'
                                        : tr('check', 'যাচাই')}
                                </button>
                              </td>
                            )}
                            <td className="doc__rowno mono">{i + 1}</td>
                            {p.columns.map((c) => (
                              <td key={c.name} className={c.visible ? '' : 'is-hidden'}>
                                {c.visible ? (
                                  cell(row[c.name], tr)
                                ) : (
                                  <span className="doc__redacted" title={c.reason}>███</span>
                                )}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {p.total_rows > p.shown_rows && (
                  <p className="small doc__note">
                    {tr(
                      `Showing ${commas(p.shown_rows)} of ${commas(p.total_rows)} rows.`,
                      `মোট ${commas(p.total_rows)}টি সারির মধ্যে ${commas(p.shown_rows)}টি প্রদর্শিত।`,
                    )}
                  </p>
                )}
                {p.readable_columns < p.total_columns && (
                  <p className="small doc__note">
                    {tr(
                      'Locked columns stay hidden from external parties. Worker identities remain strictly inside the factory vault.',
                      'তালাবদ্ধ কলামগুলো বাইরের পক্ষের কাছে গোপন থাকে। কর্মীদের ব্যক্তিগত তথ্য কেবল কারখানার ভল্টে সংরক্ষিত থাকে।',
                    )}
                  </p>
                )}
              </>
            );
          }}
        </Result>
      </section>

      {reviews
        ? <ReviewSignoffPanel recordId={recordId} query={reviews} />
        : <ReviewSignoff recordId={recordId} refreshSignal={receiptTick} />}
    </>
  );
}

function cell(value: unknown, tr: (en: string, bn: string) => string) {
  if (value === null || value === undefined || value === '') {
    return <span className="dim">{tr('empty', 'খালি')}</span>;
  }
  if (typeof value === 'boolean') return value ? tr('yes', 'হ্যাঁ') : tr('no', 'না');
  if (Array.isArray(value)) {
    return value.length ? value.join(', ') : <span className="dim">{tr('none', 'নেই')}</span>;
  }
  if (typeof value === 'number') {
    return <span className="doc__num">{value.toLocaleString('en-GB')}</span>;
  }
  return String(value);
}

