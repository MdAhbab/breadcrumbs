import { FileSearch, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { ApiError, api, type Absence } from '../lib/api';
import { useLang } from '../lib/i18n';
import { Failed } from './states';
import { Tech } from './Tech';
import { Seal } from './ui';
import './mechanisms.css';

/**
 * Bezout non-membership proof lookup: checks whether a certificate or document
 * reference was ever committed up to the latest RSA accumulator epoch.
 */
export function AbsenceProof() {
  const { tr } = useLang();
  const [value, setValue] = useState('ISO45001-FORGED-Q3-2026');
  const [result, setResult] = useState<Absence | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (e?: FormEvent) => {
    e?.preventDefault();
    const key = value.trim();
    if (!key) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await api.nonMembership(key));
    } catch (err) {
      setResult(null);
      setError(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('The non-membership proof could not be run.', 'নন-মেম্বারশিপ যাচাই চালানো যায়নি।')),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="absence">
      <form className="absence__form" onSubmit={(e) => void run(e)}>
        <label className="field__label" htmlFor="ref">
          {tr('Certificate or document reference', 'সনদ বা নথি রেফারেন্স নম্বর')}
        </label>
        <div className="absence__row">
          <input
            id="ref"
            className="input mono"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="ISO45001-PASS-Q3-2026"
          />
          <button
            type="submit"
            className="btn btn--primary btn--md"
            disabled={busy || !value.trim()}
          >
            <Search size={14} /> {busy ? tr('Checking…', 'যাচাই চলছে…') : tr('Check', 'যাচাই করুন')}
          </button>
        </div>
        <p className="small field__hint">
          {tr(
            'Enter any reference to verify cryptographically whether it was ever committed to the ledger.',
            'যেকোনো রেফারেন্স লিখে ক্রিপ্টোগ্রাফিকভাবে যাচাই করুন এটি কখনো লেজারে জমা হয়েছিল কিনা।',
          )}
        </p>
      </form>

      {error && <Failed error={error} />}

      {result && (
        <div className={`absence__out ${result.never_committed ? 'is-absent' : 'is-present'}`}>
          <header className="absence__head">
            <FileSearch size={17} />
            <div>
              <p className="absence__verdict">
                {result.never_committed
                  ? tr('Proven absent. Never committed to the ledger.', 'প্রমাণিত অনুপস্থিত। এটি কখনোই লেজারে জমা হয়নি।')
                  : tr('Present on the ledger.', 'এটি লেজারে বিদ্যমান রয়েছে।')}
              </p>
              <p className="small">
                {result.never_committed
                  ? tr(
                    `Cryptographically verified via Bezout witness${result.epoch === null ? '' : ` up to epoch ${result.epoch}`}. Does not cover records added afterward.`,
                    `বেজৌট প্রমাণ দ্বারা যাচাইকৃত${result.epoch === null ? '' : ` (এপোক ${result.epoch} পর্যন্ত)`}। এর পরে যুক্ত নথি এর আওতাভুক্ত নয়।`,
                  )
                  : tr(
                    'This reference exists on the ledger, so no non-membership witness applies.',
                    'এই রেফারেন্সটি লেজারে আছে, তাই নন-মেম্বারশিপ প্রমাণের প্রয়োজন নেই।',
                  )}
              </p>
            </div>
          </header>

          <div className="absence__rows">
            <div className="absence__r">
              <span className="stamp-type">{tr('Ledger lookup', 'লেজার অনুসন্ধান')}</span>
              <Seal tone={result.ledger_holds_record ? 'sealed' : 'inert'}>
                {result.ledger_holds_record ? tr('found', 'পাওয়া গেছে') : tr('not found', 'পাওয়া যায়নি')}
              </Seal>
            </div>
            <div className="absence__r">
              <span className="stamp-type">{tr('Accumulator proof', 'অ্যাঙ্কর প্রমাণ')}</span>
              <Seal tone={result.proof_ok ? 'sealed' : 'broken'}>
                {result.provable
                  ? result.proof_ok
                    ? tr('never added', 'কখনো যুক্ত হয়নি')
                    : tr('failed', 'ব্যর্থ')
                  : tr('not needed', 'প্রযোজ্য নয়')}
              </Seal>
            </div>
            <Tech>
              <div className="absence__r">
                <span className="stamp-type">{tr('Checked at', 'যাচাইকৃত এপোক')}</span>
                <span className="mono">
                  {result.epoch === null ? tr('no epoch', 'এপোক নেই') : `${tr('epoch', 'এপোক')} ${result.epoch}`}
                </span>
              </div>
            </Tech>
          </div>

          {result.reason && <p className="small absence__reason">{result.reason}</p>}
          <Tech><p className="small absence__scope">{result.scope}</p></Tech>
        </div>
      )}
    </div>
  );
}

