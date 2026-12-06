import { Brain, Search, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';

import { ApiError, api, type Screening as Result } from '../lib/api';
import { useLang } from '../lib/i18n';
import { Failed } from './states';
import { Tech } from './Tech';
import './mechanisms.css';

const pct = (v: number | null | undefined) =>
  v === null || v === undefined ? 'n/a' : `${(v * 100).toFixed(1)}%`;

const KIND_BN: Record<string, string> = {
  'no anomaly': 'কোনো অসঙ্গতি নেই',
  'arithmetic or overtime': 'হিসাব বা ওভারটাইম অসঙ্গতি',
  'checksum or back-dating': 'চেকসাম বা পূর্ব-তারিখ অসঙ্গতি',
  'chemical or outlier': 'কেমিক্যাল বা অস্বাভাবিক মাত্রা',
};

/**
 * Shared CPU anomaly detector triage score.
 *
 * Kept distinct from cryptographic proofs above it: the score is a triage
 * hint computed on demand, never written to the ledger, and always paired
 * with its measured error rates and blind spots.
 */
export function Screening({ recordId }: { recordId: string }) {
  const { lang, tr } = useLang();
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setResult(null);
    setError(null);
    setBusy(false);
  }, [recordId]);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await api.screen(recordId));
    } catch (err) {
      setResult(null);
      setError(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('The AI screening request failed.', 'AI স্কোরিং অনুরোধ ব্যর্থ হয়েছে।')),
      );
    } finally {
      setBusy(false);
    }
  };

  const localizedVerdict = (r: Result) => {
    if (lang === 'bn') {
      return r.flagged ? 'যাচাই করা দরকার' : 'স্বাভাবিক মনে হচ্ছে';
    }
    return r.verdict ?? (r.flagged ? 'Worth a look' : 'Nothing stands out');
  };

  const localizedCaveat = (r: Result) => {
    if (lang === 'bn') {
      return r.flagged
        ? 'এটি কেবল AI মডেলের প্রাথমিক ইঙ্গিত, কোনো চূড়ান্ত প্রমাণ নয়। এটি লেজারে সংরক্ষিত বা স্বাক্ষরিত নয়। মানুষের পর্যালোচনার ক্রম নির্ধারণের জন্য এটি ব্যবহৃত হয়; এই সীমায় প্রতি ৩টি চিহ্নিত নথির মধ্যে প্রায় ১টি স্বাভাবিক হতে পারে।'
        : 'এই নথিটি সতর্কতা সীমা অতিক্রম করেনি। তবুও এটি সম্পূর্ণ নিশ্চয়তা নয়: মডেলটি প্রায় প্রতি ৪টি অসঙ্গতির ১টি মিস করতে পারে এবং দুটি ভিন্ন নথির পারস্পরিক অমিল ধরতে পারে না।';
    }
    return r.caveat;
  };

  const localizedKind = (kind: string) => (lang === 'bn' ? (KIND_BN[kind] ?? kind) : kind);

  return (
    <section className="screen">
      {!result && (
        <div className="screen__ask">
          <Brain size={16} />
          <div>
            <p className="small screen__sub">
              {tr(
                'Runs the 18 KB CPU triage model on demand (~1 ms). Flags unusual patterns for human review; never written to the ledger.',
                '১৮ KB CPU ট্রায়াজ মডেল তাৎক্ষণিকভাবে চালায় (~১ ms)। অস্বাভাবিক ধরন চিহ্নিত করে; এটি কখনো লেজারে সংরক্ষিত হয় না।',
              )}
            </p>
          </div>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => void run()}
            disabled={busy}
          >
            <Search size={13} />{' '}
            {busy ? tr('Scoring...', 'স্কোর হচ্ছে...') : tr('Score this record', 'নথিটি স্কোর করুন')}
          </button>
        </div>
      )}

      {error && <Failed error={error} onRetry={() => void run()} />}

      {result && !result.trained && (
        <div className="screen__ask">
          <TriangleAlert size={16} />
          <div>
            <p className="screen__title">
              {tr('No AI model is currently loaded', 'কোনো AI মডেল লোড করা নেই')}
            </p>
            <Tech><p className="small screen__sub">{result.reason}</p></Tech>
          </div>
        </div>
      )}

      {result && result.trained && !result.scored && (
        <div className="screen__ask">
          <TriangleAlert size={16} />
          <div>
            <p className="screen__title">
              {tr('Could not score this document', 'এই নথিটি স্কোর করা যায়নি')}
            </p>
            <p className="small screen__sub">
              {result.reason ?? tr('No rows available to score.', 'স্কোর করার জন্য কোনো সারি পাওয়া যায়নি।')}
            </p>
          </div>
        </div>
      )}

      {result && result.scored && (
        <div className={`screen__out ${result.flagged ? 'is-flagged' : 'is-quiet'}`}>
          <header className="screen__head">
            <div>
              <p className="screen__verdict">{localizedVerdict(result)}</p>
              <p className="small screen__sub">
                {tr(
                  `Score ${result.score?.toFixed(3)} (flags at ${result.threshold?.toFixed(3)} or higher).`,
                  `স্কোর ${result.score?.toFixed(3)} (সতর্কতা সীমা ${result.threshold?.toFixed(3)} বা বেশি)।`,
                )}
                {result.likely_kind && (
                  <>
                    {' '}
                    {tr('Closest pattern:', 'সম্ভাব্য ধরন:')}{' '}
                    {localizedKind(result.likely_kind)}.
                  </>
                )}
              </p>
            </div>
            <span className="screen__bar" aria-hidden="true">
              <span
                className="screen__fill"
                style={{ width: `${Math.min(100, (result.score ?? 0) * 100)}%` }}
              />
              <span
                className="screen__tau"
                style={{ left: `${(result.threshold ?? 0) * 100}%` }}
              />
            </span>
          </header>

          <p className="screen__caveat">{localizedCaveat(result)}</p>

          <div className="screen__rates">
            <Rate
              label={tr('Catches anomalies', 'অসঙ্গতি শনাক্ত')}
              value={pct(result.measured?.detection)}
            />
            <Rate
              label={tr('Flags clean records', 'ভুল সতর্কতা')}
              value={pct(result.measured?.false_positive)}
            />
            <Tech>
              <Rate
                label={tr('Balanced accuracy', 'সুষম নির্ভুলতা')}
                value={pct(result.measured?.balanced_accuracy)}
              />
              <Rate
                label={tr('Over seeds', 'মূল্যায়ন সিড')}
                value={String(result.measured?.seeds ?? 'n/a')}
              />
            </Tech>
          </div>

          {result.blind_to && (
            <p className="small screen__blind">
              <TriangleAlert size={12} />
              <span>
                {lang === 'bn' ? (
                  <>
                    <span className="mono">{result.blind_to.kind}</span> ধরনে এই মডেলটি আন্দাজের চেয়ে ভালো নয় ({pct(result.blind_to.detection)} শনাক্তকরণ)। দুটি ভিন্ন নথির অমিল ধরতে লেজারের ক্রস-চেক প্রয়োজন।
                  </>
                ) : (
                  <>
                    No better than guessing on <span className="mono">{result.blind_to.kind}</span>{' '}
                    ({pct(result.blind_to.detection)} detection). {result.blind_to.why}
                  </>
                )}
              </span>
            </p>
          )}

          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setResult(null)}
          >
            {tr('Close', 'বন্ধ করুন')}
          </button>
        </div>
      )}
    </section>
  );
}

function Rate({ label, value }: { label: string; value: string }) {
  return (
    <div className="screen__rate">
      <span className="screen__n">{value}</span>
      <span className="stamp-type">{label}</span>
    </div>
  );
}
