import { AlertTriangle, Check, X } from 'lucide-react';

import type { Verification } from '../lib/api';
import { useDetail } from '../lib/detail';
import { useLang, type Lang } from '../lib/i18n';
import './mechanisms.css';

/**
 * Three independent anchor verification rows. Kept strictly separate so a
 * forged accumulator witness cannot hide a failure on ledger or index checks.
 */
const PLAIN_LABEL: Record<string, { en: string; bn: string }> = {
  ledger: {
    en: 'The ledger holds this document and its root matches',
    bn: 'নথিটি লেজারে আছে এবং এর রুট হুবহু মিলেছে',
  },
  witness: {
    en: 'The RSA accumulator witness covers it',
    bn: 'RSA অ্যাকিউমুলেটর প্রমাণে এটি অন্তর্ভুক্ত আছে',
  },
  index: {
    en: 'It was appended on a recorded epoch in the open',
    bn: 'এটি নির্দিষ্ট এপোকে স্বচ্ছভাবে যুক্ত হয়েছে',
  },
};

const PLAIN_OK_DETAIL: Record<string, { en: string; bn: string }> = {
  witness: {
    en: 'The ledger-wide tamper accumulator includes this document.',
    bn: 'সম্পূর্ণ লেজারের ট্যাম্পার অ্যাঙ্করে এই নথিটি অন্তর্ভুক্ত রয়েছে।',
  },
};

function checkLabel(id: string, fallback: string, lang: Lang): string {
  const item = PLAIN_LABEL[id];
  if (item) return lang === 'bn' ? item.bn : item.en;
  return fallback;
}

export function ThreeChecks({ result }: { result: Verification }) {
  const { technical } = useDetail();
  const { lang, tr } = useLang();

  if (!result.anchored) {
    return (
      <section className="tcheck tcheck--off">
        <p className="tcheck__title">
          {tr('Not anchored in an accumulator epoch yet', 'এখনও অ্যাঙ্কর এপোকে যুক্ত হয়নি')}
        </p>
        <p className="small">
          {result.reason || tr('The tamper accumulator is not initialized yet.', 'ট্যাম্পার যাচাই এখনও চালু হয়নি।')}
        </p>
      </section>
    );
  }

  return (
    <section className={`tcheck ${result.verified ? 'is-ok' : 'is-bad'}`}>
      <header className="tcheck__head">
        <span className="tcheck__mark" aria-hidden="true">
          {result.verified ? <Check size={17} strokeWidth={2.5} /> : <X size={17} strokeWidth={2.5} />}
        </span>
        <div>
          <p className="tcheck__title">
            {result.verified
              ? tr('All three independent checks pass. Unaltered.', 'তিনটি স্বতন্ত্র যাচাই উত্তীর্ণ। কোনো পরিবর্তন হয়নি।')
              : tr(
                `${result.checks.filter((c) => !c.ok).length} of 3 independent checks failed`,
                `৩টির মধ্যে ${result.checks.filter((c) => !c.ok).length}টি যাচাই ব্যর্থ হয়েছে`,
              )}
          </p>
        </div>
      </header>

      <ol className="tcheck__list">
        {result.checks.map((c, i) => {
          const okDetail = PLAIN_OK_DETAIL[c.id];
          return (
            <li key={c.id} className={`tcheck__row ${c.ok ? 'is-ok' : 'is-bad'}`}>
              <span className="mono tcheck__n">{i + 1}</span>
              <span className="tcheck__state" aria-hidden="true">
                {c.ok ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}
              </span>
              <div className="tcheck__body">
                <p className="tcheck__label">
                  {technical ? c.label : checkLabel(c.id, c.plain_label, lang)}
                </p>
                <p className="small tcheck__detail">
                  {technical
                    ? c.detail
                    : (c.ok && okDetail ? (lang === 'bn' ? okDetail.bn : okDetail.en) : c.plain_detail)}
                </p>
                {technical && c.forgeable_by_trapdoor && (
                  <p className="small tcheck__forge">
                    <AlertTriangle size={12} /> {result.note}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

