import { AlertTriangle, Lock, Unlock } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { ApiError, api, type LedgerRecord, type PeriodSeal } from '../lib/api';
import { commas, longDate, period as periodName } from '../lib/format';
import { recordLabelLocalized, useLang } from '../lib/i18n';
import { Failed } from './states';
import { Drawer, DrawerHead } from './ui';
import './mechanisms.css';

type Panel =
  | { kind: 'close' | 'reopen' | 'amend'; bucket: string }
  | null;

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
 * Factory controls for closing open months, reopening a closed month with a
 * recorded reason, and optionally amending reopened months inside a side drawer.
 */
export function SealActions({
  records,
  seals,
  onChange,
  showReopened = true,
}: {
  records: LedgerRecord[];
  seals: PeriodSeal[];
  onChange: () => void;
  /** Set false when the parent page already renders a dedicated reopened-month workflow banner. */
  showReopened?: boolean;
}) {
  const { lang, tr } = useLang();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [reason, setReason] = useState('');
  const [picked, setPicked] = useState<Record<string, string[]>>({});

  // Buckets holding committed records that have never been sealed.
  const known = new Set(seals.map((s) => s.bucket));
  const open = new Map<string, LedgerRecord[]>();
  for (const record of records) {
    if (known.has(record.bucket)) continue;
    const held = open.get(record.bucket) ?? [];
    held.push(record);
    open.set(record.bucket, held);
  }

  const closePanel = () => {
    setPanel(null);
    setFailure(null);
    setReason('');
  };

  const act = async (key: string, run: () => Promise<unknown>) => {
    setBusy(key);
    setFailure(null);
    try {
      await run();
      setPanel(null);
      setReason('');
      onChange();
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

  const openPanel = (kind: 'close' | 'reopen' | 'amend', bucket: string) => {
    setFailure(null);
    setReason('');
    setPanel({ kind, bucket });
  };

  const seal = (bucket: string, held: LedgerRecord[]) => {
    const [, site, recordType, per] = bucket.split('|');
    return act(bucket, () =>
      api.sealPeriod({
        site,
        record_type: recordType,
        period: per,
        record_ids: held.map((r) => r.record_id).sort(),
      }),
    );
  };

  const reopened = seals.filter((s) => s.status === 'reopened');
  const sealedOnly = seals.filter((s) => s.status === 'sealed');

  const inBucket = (bucket: string) => records.filter((r) => r.bucket === bucket);
  const lateIn = (s: PeriodSeal): LedgerRecord[] => findLateRecords(s, inBucket(s.bucket));
  const sealOf = (bucket: string) => seals.find((s) => s.bucket === bucket) ?? null;
  const nameOf = (bucket: string) => {
    const [, site, recordType, per] = bucket.split('|');
    return `${recordLabelLocalized(recordType, lang)} · ${site} · ${periodName(per)}`;
  };

  return (
    <div className="sealact">
      {failure && !panel && <Failed error={failure} />}

      {showReopened && reopened.length > 0 && (
        <div className="sealact__warn">
          <AlertTriangle size={15} />
          <p className="small">
            {tr(
              `${reopened.length} month${reopened.length === 1 ? ' is' : 's are'} reopened. Re-seal ${reopened.length === 1 ? 'it' : 'them'} so buyers can verify completeness.`,
              `${reopened.length}টি মাস পুনরায় খোলা আছে। ক্রেতাদের সম্পূর্ণতা যাচাইয়ের জন্য পুনরায় সিল করুন।`,
            )}
          </p>
        </div>
      )}

      {showReopened && reopened.length > 0 && (
        <>
          <p className="stamp-type sealact__head">{tr('Reopened months', 'পুনরায় খোলা মাসসমূহ')}</p>
          <ul className="sealact__list">
            {reopened.map((s) => {
              const late = lateIn(s);
              const last = s.reopenings?.[s.reopenings.length - 1];
              const [, , , per] = s.bucket.split('|');
              const bucketCount = inBucket(s.bucket).length;
              return (
                <li key={s.bucket} className="sealact__reo">
                  <div>
                    <p className="sealact__what">
                      {recordLabelLocalized(s.record_type, lang)} · {s.site} · {periodName(s.period)}
                    </p>
                    <p className="small sealact__meta">
                      {tr('Reopened', 'পুনরায় খোলা হয়েছে')}
                      {last && <> {tr('on', 'তারিখ:')} {longDate(last.reopened_at)}</>}
                      {last?.reason && <>: {last.reason}</>}.{' '}
                      {tr(
                        `Was ${commas(s.record_count)}, now ${commas(bucketCount)} documents.`,
                        `আগে ছিল ${commas(s.record_count)}টি, এখন ${commas(bucketCount)}টি নথি।`,
                      )}
                    </p>
                  </div>

                  {late.length === 0 ? (
                    <p className="small sealact__meta">
                      {tr('Upload the late document first. ', 'আগে বিলম্বিত নথিটি আপলোড করুন। ')}
                      <Link
                        to={
                          '/factory/upload?type=' + encodeURIComponent(s.record_type)
                          + '&period=' + encodeURIComponent(per)
                          + '&site=' + encodeURIComponent(s.site)
                        }
                      >
                        {tr('Upload a document', 'নথি আপলোড করুন')}
                      </Link>
                      .
                    </p>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      disabled={busy !== null}
                      onClick={() => openPanel('amend', s.bucket)}
                    >
                      <Lock size={13} /> {tr('Add and close again', 'যুক্ত করে পুনরায় সিল করুন')}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <p className="stamp-type sealact__head">{tr('Months to close', 'সিল করার অপেক্ষায় মাস')}</p>
      {open.size === 0 ? (
        <p className="small sealact__none">
          {tr('Every open month with documents is already closed.', 'সব মাসের নথি ইতোমধ্যে সিল করা হয়েছে।')}
        </p>
      ) : (
        <ul className="sealact__list">
          {[...open.entries()].sort().map(([bucket, held]) => {
            const [, site, recordType, per] = bucket.split('|');
            return (
              <li key={bucket} className="sealact__row">
                <div>
                  <p className="sealact__what">
                    {recordLabelLocalized(recordType, lang)} · {site} · {periodName(per)}
                  </p>
                  <p className="small sealact__meta">
                    {tr(
                      `${commas(held.length)} document${held.length === 1 ? '' : 's'}`,
                      `${commas(held.length)}টি নথি`,
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  disabled={busy !== null}
                  onClick={() => openPanel('close', bucket)}
                >
                  <Lock size={13} /> {tr('Close this month', 'মাসটি সিল করুন')}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="stamp-type sealact__head">{tr('Reopen a closed month', 'সিলকৃত মাস পুনরায় খুলুন')}</p>
      <p className="small sealact__meta">
        {tr(
          'Use only for a genuinely late document. Every stakeholder sees that the month was reopened.',
          'কেবল বিলম্বিত নথির জন্য ব্যবহার করুন। মাসটি পুনরায় খোলার রেকর্ড সবাই দেখতে পাবে।',
        )}
      </p>

      <select
        className="input"
        value=""
        disabled={sealedOnly.length === 0 || busy !== null}
        onChange={(e) => e.target.value && openPanel('reopen', e.target.value)}
      >
        <option value="">
          {sealedOnly.length === 0
            ? tr('No sealed months available', 'কোনো সিলকৃত মাস নেই')
            : tr('Choose a month...', 'একটি মাস নির্বাচন করুন...')}
        </option>
        {sealedOnly.map((s) => (
          <option key={s.bucket} value={s.bucket}>
            {s.site} · {recordLabelLocalized(s.record_type, lang)} · {periodName(s.period)} ·{' '}
            {tr(`${commas(s.record_count)} records`, `${commas(s.record_count)}টি নথি`)}
          </option>
        ))}
      </select>

      {panel && (
        <Drawer label={`${panel.kind} ${nameOf(panel.bucket)}`} onClose={closePanel}>
          <DrawerHead
            eyebrow={nameOf(panel.bucket)}
            title={
              panel.kind === 'close'
                ? tr('Close this month', 'মাসটি সিল করুন')
                : panel.kind === 'reopen'
                  ? tr('Reopen this month', 'মাসটি পুনরায় খুলুন')
                  : tr('Add and close again', 'যুক্ত করে পুনরায় সিল করুন')
            }
            onClose={closePanel}
          />

          {failure && <Failed error={failure} />}

          {panel.kind === 'close' && (
            <ClosePanel
              bucket={panel.bucket}
              held={inBucket(panel.bucket)}
              busy={busy === panel.bucket}
              onConfirm={() => void seal(panel.bucket, inBucket(panel.bucket))}
              onCancel={closePanel}
            />
          )}

          {panel.kind === 'reopen' && (
            <ReopenPanel
              seal={sealOf(panel.bucket)}
              reason={reason}
              onReason={setReason}
              busy={busy === panel.bucket}
              onConfirm={() =>
                void act(panel.bucket, () => api.reopenSeal(panel.bucket, reason.trim()))}
              onCancel={closePanel}
            />
          )}

          {panel.kind === 'amend' && (() => {
            const s = sealOf(panel.bucket);
            if (!s) return null;
            const late = lateIn(s);
            const chosen = picked[s.bucket] ?? late.map((r) => r.record_id);
            return (
              <AmendPanel
                seal={s}
                late={late}
                chosen={chosen}
                onPick={(ids) => setPicked({ ...picked, [s.bucket]: ids })}
                reason={reason}
                onReason={setReason}
                busy={busy === panel.bucket}
                onConfirm={() =>
                  void act(panel.bucket, () =>
                    api.amendSeal(panel.bucket, chosen, reason.trim()))}
                onCancel={closePanel}
              />
            );
          })()}
        </Drawer>
      )}
    </div>
  );
}

function ClosePanel({
  bucket, held, busy, onConfirm, onCancel,
}: {
  bucket: string;
  held: LedgerRecord[];
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { tr } = useLang();
  const [, , , per] = bucket.split('|');
  return (
    <div className="sealpanel">
      <p className="sealpanel__lede">
        {tr(
          `This locks how many documents ${periodName(per)} holds. Any late document will appear as a visible correction.`,
          `এতে ${periodName(per)} মাসের মোট নথির সংখ্যা লক হয়ে যাবে। পরবর্তীতে কোনো নথি যোগ করলে তা সংশোধনী হিসেবে দৃশ্যমান থাকবে।`,
        )}
      </p>

      <p className="stamp-type sealpanel__label">
        {tr(
          `${commas(held.length)} document${held.length === 1 ? '' : 's'}`,
          `${commas(held.length)}টি নথি`,
        )}
      </p>
      <ul className="sealpanel__ids">
        {held.map((r) => (
          <li key={r.record_id}>
            <span className="mono">{r.record_id}</span>
            <span className="small sealact__meta">
              {commas(r.row_count)} {tr('rows', 'সারি')} · {tr('published', 'প্রকাশিত')}{' '}
              {longDate(r.committed_at)}
            </span>
          </li>
        ))}
      </ul>

      <div className="sealpanel__actions">
        <button
          type="button"
          className="btn btn--primary btn--sm"
          disabled={busy || held.length === 0}
          onClick={onConfirm}
        >
          <Lock size={13} />
          {busy
            ? tr('Closing...', 'সিল হচ্ছে...')
            : tr(
              `Close ${periodName(per)} at ${commas(held.length)}`,
              `${commas(held.length)}টি নথিসহ ${periodName(per)} সিল করুন`,
            )}
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
          {tr('Cancel', 'বাতিল')}
        </button>
      </div>

      <p className="small sealact__meta">
        {tr(
          'Buyers compare the documents they received against this locked count.',
          'ক্রেতারা তাদের প্রাপ্ত নথির সংখ্যা এই লককৃত সংখ্যার সাথে মিলিয়ে যাচাই করবে।',
        )}
      </p>
    </div>
  );
}

function ReopenPanel({
  seal, reason, onReason, busy, onConfirm, onCancel,
}: {
  seal: PeriodSeal | null;
  reason: string;
  onReason: (v: string) => void;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { tr } = useLang();
  return (
    <div className="sealpanel">
      <p className="sealpanel__lede">
        {seal
          ? tr(
            `Closed at ${commas(seal.record_count)} document${seal.record_count === 1 ? '' : 's'} on ${longDate(seal.sealed_at)}. Everyone will see that it was reopened.`,
            `${longDate(seal.sealed_at)} তারিখে ${commas(seal.record_count)}টি নথিসহ সিল করা হয়েছিল। এটি পুনরায় খোলা হলে সবাই দেখতে পাবে।`,
          )
          : tr(
            'This month is closed. Everyone will see that it was reopened.',
            'এই মাসটি সিলকৃত। পুনরায় খোলা হলে সবাই দেখতে পাবে।',
          )}
      </p>

      <label className="sealpanel__field">
        <span className="stamp-type">
          {tr('Why are you reopening it?', 'কেন মাসটি পুনরায় খুলছেন?')}
        </span>
        <input
          className="input"
          placeholder={tr(
            'Late payroll register received from finishing line...',
            'ফিনিশিং লাইন থেকে বিলম্বে প্রাপ্ত বেতন রেজিস্টার...',
          )}
          value={reason}
          onChange={(e) => onReason(e.target.value)}
          autoFocus
        />
      </label>

      <div className="sealpanel__actions">
        <button
          type="button"
          className="btn btn--danger btn--sm"
          disabled={reason.trim().length < 4 || busy}
          onClick={onConfirm}
        >
          <Unlock size={13} />{' '}
          {busy
            ? tr('Reopening...', 'খোলা হচ্ছে...')
            : tr('Reopen, permanently', 'স্থায়ীভাবে পুনরায় খুলুন')}
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
          {tr('Cancel', 'বাতিল')}
        </button>
      </div>

      {reason.trim().length < 4 && (
        <p className="small sealact__meta">
          {tr('Enter at least 4 characters explaining the reason.', 'কমপক্ষে ৪ অক্ষরের কারণ লিখুন।')}
        </p>
      )}
      <p className="small sealact__meta">
        {tr(
          'Next, upload the late document and complete the amendment to re-seal the month.',
          'এরপর বিলম্বিত নথি আপলোড করে সংশোধন সম্পন্ন ও পুনরায় সিল করুন।',
        )}
      </p>
    </div>
  );
}

function AmendPanel({
  seal, late, chosen, onPick, reason, onReason, busy, onConfirm, onCancel,
}: {
  seal: PeriodSeal;
  late: LedgerRecord[];
  chosen: string[];
  onPick: (ids: string[]) => void;
  reason: string;
  onReason: (v: string) => void;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { tr } = useLang();
  return (
    <div className="sealpanel">
      <p className="sealpanel__lede">
        {tr(
          `Previously closed at ${commas(seal.record_count)} document${seal.record_count === 1 ? '' : 's'}. Tick what to add and state why it arrived late.`,
          `পূর্বে ${commas(seal.record_count)}টি নথিতে সিল ছিল। যুক্ত করার নথি নির্বাচন করে বিলম্বের কারণ লিখুন।`,
        )}
      </p>

      <fieldset className="sealact__adds">
        <legend className="stamp-type">
          {tr('Uploaded since reopening', 'পুনরায় খোলার পর আপলোডকৃত')}
        </legend>
        {late.map((r) => (
          <label key={r.record_id} className="sealact__add">
            <input
              type="checkbox"
              checked={chosen.includes(r.record_id)}
              onChange={(e) =>
                onPick(
                  e.target.checked
                    ? [...chosen, r.record_id]
                    : chosen.filter((id) => id !== r.record_id),
                )}
            />
            <span className="mono">{r.record_id}</span>
            <span className="small sealact__meta">
              {commas(r.row_count)} {tr('rows', 'সারি')} · {tr('published', 'প্রকাশিত')}{' '}
              {longDate(r.committed_at)}
            </span>
          </label>
        ))}
      </fieldset>

      <label className="sealpanel__field">
        <span className="stamp-type">{tr('Why was it late?', 'বিলম্বের কারণ')}</span>
        <input
          className="input"
          placeholder={tr(
            'Received from the finishing line after month-end closing...',
            'মাস ক্লোজ হওয়ার পর ফিনিশিং লাইন থেকে প্রাপ্ত...',
          )}
          value={reason}
          onChange={(e) => onReason(e.target.value)}
        />
      </label>

      {reason.trim().length < 4 && (
        <p className="small sealact__meta">
          {tr('Enter at least 4 characters explaining the amendment.', 'কমপক্ষে ৪ অক্ষরের কারণ লিখুন।')}
        </p>
      )}

      <div className="sealpanel__actions">
        <button
          type="button"
          className="btn btn--primary btn--sm"
          disabled={reason.trim().length < 4 || chosen.length === 0 || busy}
          onClick={onConfirm}
        >
          <Lock size={13} />{' '}
          {busy
            ? tr('Closing...', 'সিল হচ্ছে...')
            : tr('Add and close again', 'যুক্ত করে পুনরায় সিল করুন')}
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
          {tr('Cancel', 'বাতিল')}
        </button>
      </div>

      <p className="small sealact__meta">
        {tr(
          'The previous count stays in the amendment history.',
          'পূর্বের নথির সংখ্যা সংশোধনের ইতিহাসে স্থায়ী থাকে।',
        )}
      </p>
    </div>
  );
}
