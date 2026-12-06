import { Check, Download, FileText, PenLine } from 'lucide-react';
import { useState } from 'react';

import {
  ApiError, api, shortMsp,
  type RecordReviews, type ReviewConfirmation, type ReviewOutcome,
} from '../lib/api';
import { commas, dateTime, longDate } from '../lib/format';
import { useLang, type Lang } from '../lib/i18n';
import { useApi, type Query } from '../lib/useApi';
import { Failed, Result } from './states';
import { Tech } from './Tech';
import { Seal } from './ui';
import './review.css';

/**
 * Per-document review confirmation panel. Signs once per organisation and
 * cites the ledger verification receipts produced on this document.
 */
export function ReviewSignoff({
  recordId,
  refreshSignal = 0,
}: {
  recordId: string;
  refreshSignal?: number;
}) {
  const reviews = useApi(() => api.recordReviews(recordId), [recordId, refreshSignal]);
  return <ReviewSignoffPanel recordId={recordId} query={reviews} />;
}

export function ReviewSignoffPanel({
  recordId, query,
}: {
  recordId: string;
  query: Query<RecordReviews>;
}) {
  const { tr } = useLang();
  return (
    <section className="rev">
      <Result
        query={query}
        pendingLabel={tr('Loading review confirmations', 'পর্যালোচনা তথ্য লোড হচ্ছে')}
      >
        {(data: RecordReviews) => (
          <Panel data={data} recordId={recordId} onSigned={query.reload} />
        )}
      </Result>
    </section>
  );
}

const OUTCOME_TONE: Record<ReviewOutcome, 'sealed' | 'pending' | 'broken'> = {
  accepted: 'sealed',
  qualified: 'pending',
  rejected: 'broken',
};

export const OUTCOME_WORD: Record<ReviewOutcome, string> = {
  accepted: 'Reviewed and accepted',
  qualified: 'Accepted with reservations',
  rejected: 'Not accepted',
};

const OUTCOME_WORD_BN: Record<ReviewOutcome, string> = {
  accepted: 'পর্যালোচিত ও গৃহীত',
  qualified: 'শর্তসাপেক্ষে গৃহীত',
  rejected: 'গৃহীত হয়নি',
};

function outcomeText(outcome: ReviewOutcome, lang: Lang): string {
  return lang === 'bn' ? OUTCOME_WORD_BN[outcome] : OUTCOME_WORD[outcome];
}

const MINIMUM_WORDS = 3;

const wordsIn = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

function Panel({
  data, recordId, onSigned,
}: {
  data: RecordReviews;
  recordId: string;
  onSigned: () => void;
}) {
  const { tr } = useLang();
  const [outcome, setOutcome] = useState<ReviewOutcome>('accepted');
  const [statement, setStatement] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);

  const others = data.reviews.filter((r) => r.reviewer_msp !== data.you.msp_id);
  const written = wordsIn(statement);
  const short = written < MINIMUM_WORDS;

  const sign = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await api.confirmReview(recordId, { outcome, statement: statement.trim() });
      setStatement('');
      onSigned();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Already confirmed by this organisation: reload to show the standing confirmation.
        onSigned();
      } else {
        setFailure(
          err instanceof ApiError
            ? err
            : new ApiError(0, tr('The confirmation could not be saved.', 'পর্যালোচনা সংরক্ষণ করা যায়নি।')),
        );
        onSigned();
      }
    } finally {
      setBusy(false);
    }
  };

  if (!data.yours && !data.may_confirm) {
    return (
      <>
        <header className="rev__head">
          <div>
            <h3 className="rev__title">{tr('Confirmation of review', 'পর্যালোচনা নিশ্চিতকরণ')}</h3>
            <p className="small rev__sub">
              {others.length === 0
                ? tr('No external reviewer has confirmed this document yet.', 'এখনও কোনো বাইরের পর্যালোচক এই নথি নিশ্চিত করেননি।')
                : tr(
                  `Confirmed by ${others.length} reviewer${others.length === 1 ? '' : 's'}.`,
                  `${others.length} জন পর্যালোচক এটি নিশ্চিত করেছেন।`,
                )}
            </p>
          </div>
        </header>
        {others.length > 0 && (
          <div className="rev__others">
            {others.map((r) => (
              <Confirmation key={r.id} review={r} />
            ))}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <header className="rev__head">
        <div>
          <h3 className="rev__title">{tr('Confirmation of review', 'পর্যালোচনা নিশ্চিতকরণ')}</h3>
          <p className="small rev__sub">
            {data.yours
              ? tr(
                'You have confirmed this document. Download the standalone confirmation below.',
                'আপনি এই নথিটি নিশ্চিত করেছেন। নিচ থেকে সনদপত্রটি ডাউনলোড করতে পারবেন।',
              )
              : tr(
                'Record your conclusion and sign an individual review confirmation under your name.',
                'আপনার সিদ্ধান্ত লিখে নিজের নামে একক পর্যালোচনা নিশ্চিতকরণ স্বাক্ষর করুন।',
              )}
          </p>
        </div>
        {data.yours && <Seal tone={OUTCOME_TONE[data.yours.outcome]}>{data.yours.id}</Seal>}
      </header>

      {data.yours ? (
        <Confirmation review={data.yours} yours />
      ) : data.may_confirm ? (
        <div className="rev__form">
          <p className="rev__who">
            <PenLine size={14} aria-hidden="true" />
            {tr('Signing as', 'স্বাক্ষরকারী:')} <strong>{data.you.name}</strong>, {data.you.org}
            <span className="small rev__whorole"> · {data.you.label}</span>
          </p>

          <label className="rev__field">
            <span className="stamp-type">{tr('What you concluded', 'আপনার সিদ্ধান্ত')}</span>
            <select
              className="input"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as ReviewOutcome)}
            >
              <option value="accepted">{tr('Reviewed and accepted', 'পর্যালোচিত ও গৃহীত')}</option>
              <option value="qualified">{tr('Accepted, with reservations', 'শর্তসাপেক্ষে গৃহীত')}</option>
              <option value="rejected">{tr('Not accepted', 'গৃহীত হয়নি')}</option>
            </select>
          </label>

          <label className="rev__field">
            <span className="stamp-type">{tr('In your own words', 'সংক্ষিপ্ত মন্তব্য')}</span>
            <textarea
              className="input"
              rows={3}
              placeholder={tr('What you examined, and what you concluded…', 'আপনি কী যাচাই করেছেন এবং কী সিদ্ধান্তে পৌঁছেছেন…')}
              value={statement}
              onChange={(e) => { setStatement(e.target.value); setFailure(null); }}
            />
          </label>

          <p className="small rev__rests">
            {data.checks_you_ran.length > 0
              ? tr(
                `Cites ${data.checks_you_ran.length === 1 ? '1 ledger check' : `${commas(data.checks_you_ran.length)} ledger checks`} you ran on this document.`,
                `এই নথিতে আপনার চালানো ${commas(data.checks_you_ran.length)}টি লেজার যাচাই এর সাথে যুক্ত হবে।`,
              )
              : data.may_check
                ? tr(
                  'No row checked yet; confirmation will state it rests on visual review only.',
                  'এখনও কোনো সারি যাচাই হয়নি; এটি কেবল নথি পঠন হিসেবে নথিভুক্ত হবে।',
                )
                : tr(
                  'No provable columns were released to you; confirmation records review only.',
                  'এই নথিতে কোনো যাচাইযোগ্য কলাম নেই; এটি কেবল পর্যালোচনা হিসেবে সংরক্ষিত হবে।',
                )}
          </p>

          {failure && <Failed error={failure} />}

          <div className="rev__actions">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              disabled={busy || short}
              onClick={() => void sign()}
            >
              <PenLine size={13} />
              {busy ? tr('Signing…', 'স্বাক্ষর চলছে…') : tr('Sign the confirmation', 'পর্যালোচনা স্বাক্ষর করুন')}
            </button>
            {short && (
              <span className="small rev__why">
                {written === 0
                  ? tr(`Write at least ${MINIMUM_WORDS} words first.`, `কমপক্ষে ${MINIMUM_WORDS}টি শব্দ লিখুন।`)
                  : tr(
                    `${written} word${written === 1 ? '' : 's'} so far. Write at least ${MINIMUM_WORDS}.`,
                    `এখন পর্যন্ত ${written}টি শব্দ লিখেছেন। কমপক্ষে ${MINIMUM_WORDS}টি লিখুন।`,
                  )}
              </span>
            )}
          </div>
        </div>
      ) : null}

      {others.length > 0 && (
        <div className="rev__others">
          <p className="stamp-type rev__othershead">
            {data.yours
              ? tr('Also confirmed by', 'অন্যান্য পর্যালোচক')
              : tr('Confirmed by', 'যারা নিশ্চিত করেছেন')}
          </p>
          {others.map((r) => (
            <Confirmation key={r.id} review={r} />
          ))}
        </div>
      )}
    </>
  );
}

function Confirmation({ review, yours = false }: { review: ReviewConfirmation; yours?: boolean }) {
  const { lang, tr } = useLang();
  return (
    <article className={`revdoc ${yours ? 'is-yours' : ''}`}>
      <header className="revdoc__head">
        <span className="mono revdoc__ref">{review.id}</span>
        <Seal tone={OUTCOME_TONE[review.outcome]}>{outcomeText(review.outcome, lang)}</Seal>
      </header>

      <p className="revdoc__by">
        <strong>{review.reviewer_name}</strong>, {review.reviewer_org}
        <Tech><span className="small"> · {shortMsp(review.reviewer_msp)}</span></Tech>
      </p>
      <p className="small revdoc__when">
        {tr('Confirmed', 'নিশ্চিতকৃত')} {longDate(review.signed_at)}
        <Tech> · {tr('document', 'নথি')} <span className="mono">{review.record_id}</span></Tech>
      </p>

      <p className="revdoc__statement">{review.statement}</p>

      <p className="small revdoc__rests">
        {review.checks_cited.length > 0 ? (
          <>
            {tr(
              `Based on ${review.checks_cited.length === 1 ? '1 check' : `${commas(review.checks_cited.length)} checks`} on the ledger.`,
              `লেজারে সম্পন্ন ${commas(review.checks_cited.length)}টি যাচাইয়ের ওপর ভিত্তি করে।`,
            )}
            <Tech> {review.checks_cited.join(', ')}</Tech>
          </>
        ) : tr(
          'Based on no row check. Confirms the document was read, not that figures were proved.',
          'কোনো সারি যাচাই ছাড়াই। এটি কেবল নথি পঠন নিশ্চিত করে।',
        )}
      </p>

      <div className="revdoc__foot">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => download(review)}
        >
          <Download size={13} /> {tr('Download this confirmation', 'নিশ্চিতকরণ ডাউনলোড করুন')}
        </button>
        <span className="small revdoc__note">
          <FileText size={11} aria-hidden="true" />{' '}
          {tr('Sharing it exposes no private rows.', 'এটি শেয়ার করলে নথির গোপন তথ্য প্রকাশ হয় না।')}
        </span>
      </div>
    </article>
  );
}

function download(review: ReviewConfirmation) {
  const lines = [
    'BREADCRUMBS - CONFIRMATION OF REVIEW',
    '',
    `Reference       ${review.id}`,
    `Document        ${review.record_id}`,
    `Reviewed by     ${review.reviewer_name}, ${review.reviewer_org}`,
    `Organisation    ${review.reviewer_msp}`,
    `Signed          ${dateTime(review.signed_at)}`,
    `Outcome         ${OUTCOME_WORD[review.outcome]}`,
    '',
    'Statement',
    review.statement,
    '',
    'Evidence on the ledger',
    review.checks_cited.length > 0
      ? review.checks_cited.map((c) => `  receipt ${c}`).join('\n')
      : '  none - confirms the document was read, not that a figure was proved',
    `  root at the time of review ${review.merkle_root}`,
    '',
    'This confirmation is a professional statement about one document. It is held',
    'off the ledger and can be withdrawn; the verification receipts it cites are on',
    'the ledger and cannot be.',
    '',
  ].join('\n');

  const url = URL.createObjectURL(new Blob([lines], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${review.id}-${review.record_id}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ReviewedMark({ n }: { n: number }) {
  const { tr } = useLang();
  if (n === 0) return null;
  return (
    <span className="revmark small">
      <Check size={11} strokeWidth={3} />{' '}
      {tr(
        `${n} confirmation${n === 1 ? '' : 's'} of review`,
        `${n}টি পর্যালোচনা নিশ্চিতকরণ`,
      )}
    </span>
  );
}

