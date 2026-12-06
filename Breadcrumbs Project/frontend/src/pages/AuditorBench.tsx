import { PenLine, Play, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Empty, Failed, Result } from '../components/states';
import { Tech } from '../components/Tech';
import { Field, Seal } from '../components/ui';
import { OUTCOME_WORD } from '../components/ReviewSignoff';
import {
  ApiError, api, shortMsp,
  type AuditQueue, type QueueItem, type ReviewConfirmation, type ReviewOutcome,
} from '../lib/api';
import { commas, longDate, period } from '../lib/format';
import { recordLabelLocalized, useLang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { useApi } from '../lib/useApi';
import { useFieldLabel } from '../lib/useFieldLabel';
import './bench.css';

type Running = Record<string, 'checking' | 'passed' | 'failed' | undefined>;

const OUTCOME_BN: Record<ReviewOutcome, string> = {
  accepted: 'পর্যালোচিত ও গৃহীত',
  qualified: 'শর্তসাপেক্ষে গৃহীত',
  rejected: 'গৃহীত হয়নি',
};

/**
 * Auditor workspace: run live Merkle verification checks (single or batch)
 * against on-chain roots, then sign an audit attestation backed by receipts.
 */
export default function AuditorBench() {
  const { role } = useSession();
  const { lang, tr } = useLang();
  const queue = useApi(() => api.auditQueue(), []);
  const labelOf = useFieldLabel();
  const [live, setLive] = useState<Running>({});
  const [running, setRunning] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);

  const stateOf = (item: QueueItem) => live[item.grant_id] ?? item.state;

  const verifyItem = async (item: QueueItem) => {
    setLive((s) => ({ ...s, [item.grant_id]: 'checking' }));
    try {
      const proof = await api.proveRow({
        grant_id: item.grant_id,
        record_id: item.record_id,
        row_index: 0,
        field_name: item.field_name,
        receipt_id: `vr-${item.grant_id}-${Date.now().toString(36)}`,
      });
      setLive((s) => ({ ...s, [item.grant_id]: proof.verified ? 'passed' : 'failed' }));
    } catch (err) {
      setLive((s) => ({ ...s, [item.grant_id]: 'failed' }));
      if (err instanceof ApiError) setFailure(err);
    }
  };

  const runOne = async (item: QueueItem) => {
    if (running) return;
    setRunning(true);
    setFailure(null);
    await verifyItem(item);
    setRunning(false);
    queue.reload();
  };

  const runBatch = async (items: QueueItem[]) => {
    const targets = items.filter((i) => stateOf(i) === 'queued');
    if (!targets.length) return;
    setRunning(true);
    setFailure(null);
    for (const item of targets) {
      await verifyItem(item);
    }
    setRunning(false);
    queue.reload();
  };

  return (
    <div className="bench">
      <Result
        query={queue}
        pendingLabel={tr('Collecting your audit queue', 'আপনার অডিট তালিকা লোড হচ্ছে')}
      >
        {(data: AuditQueue) => {
          const items = data.items;
          const queued = items.filter((i) => stateOf(i) === 'queued');
          const passed = items.filter((i) => stateOf(i) === 'passed').length;
          const failed = items.filter((i) => stateOf(i) === 'failed').length;
          const allRun = queued.length === 0 && !running;

          return (
            <>
              <header className="bench__head">
                <div>
                  <p className="stamp-type bench__eyebrow">
                    {role?.org} · {commas(items.length)} {tr('to check', 'টি যাচাই')}
                  </p>
                  <h1>{tr('My audit checks', 'আমার অডিট যাচাই')}</h1>
                  <p className="lead bench__lede">
                    {tr(
                      'Verify each disclosed column against the ledger root, then sign off. Every check writes a verifiable receipt.',
                      'প্রতিটি অনুমোদিত কলাম লেজার রুটের সাথে যাচাই করুন এবং প্রত্যয়ন স্বাক্ষর করুন। প্রতিটি যাচাই লেজারে রিসিট তৈরি করে।',
                    )}
                  </p>
                </div>
                <div className="bench__tally">
                  <Tally n={passed} label={tr('passed', 'উত্তীর্ণ')} tone="ok" />
                  <Tally n={failed} label={tr('failed', 'ব্যর্থ')} tone="bad" />
                  <Tally n={queued.length} label={tr('not run', 'বাকি')} tone="wait" />
                </div>
              </header>

              {failure && <Failed error={failure} />}

              <div className="bench__body">
                <section className="surface">
                  <div className="bench__bar">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => { setLive({}); queue.reload(); }}
                      disabled={running}
                    >
                      <RotateCcw size={13} /> {tr('Reload from the ledger', 'লেজার থেকে রিফ্রেশ')}
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => void runBatch(items)}
                      disabled={!queued.length || running}
                    >
                      <Play size={13} />
                      {running
                        ? tr('Checking…', 'যাচাই চলছে…')
                        : tr(`Run all ${commas(queued.length)}`, `সব ${commas(queued.length)}টি যাচাই করুন`)}
                    </button>
                  </div>
                  {items.length === 0 ? (
                    <Empty
                      title={tr('No checks queued', 'কোনো অডিট যাচাই বাকি নেই')}
                      detail={tr(
                        'Active field grants assigned to your audit firm appear here automatically.',
                        'আপনার অডিট প্রতিষ্ঠানের জন্য অনুমোদিত নথিগুলো এখানে স্বয়ংক্রিয়ভাবে যুক্ত হবে।',
                      )}
                    />
                  ) : (
                    <div className="scroll-x">
                      <table className="benchtable">
                        <thead>
                          <tr>
                            <th scope="col">{tr('Factory', 'কারখানা')}</th>
                            <th scope="col">{tr('Document', 'নথি')}</th>
                            <th scope="col">{tr('Month', 'মাস')}</th>
                            <th scope="col">{tr('Which figure', 'কোন কলাম')}</th>
                            <Tech><th scope="col">{tr('Document id', 'নথি আইডি')}</th></Tech>
                            <th scope="col">{tr('Result', 'ফলাফল')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {items.map((it) => {
                            const state = stateOf(it);
                            const label = lang === 'bn' ? STATE_WORD[state].bn : STATE_WORD[state].en;
                            return (
                              <tr key={it.grant_id} className={state === 'failed' ? 'is-fail' : ''}>
                                <th scope="row">{shortMsp(it.owner_msp)}</th>
                                <td>
                                  <Link to={`/factory/records/${encodeURIComponent(it.record_id)}`}>
                                    {recordLabelLocalized(it.record_type, lang)}
                                  </Link>
                                </td>
                                <td>{period(it.period)}</td>
                                <td>{labelOf(it.record_type, it.field_name)}</td>
                                <Tech>
                                  <td className="mono dim">{it.record_id}</td>
                                </Tech>
                                <td>
                                  <div className="bench__res">
                                    <Seal
                                      tone={
                                        state === 'passed' ? 'sealed'
                                          : state === 'failed' ? 'broken'
                                            : state === 'checking' ? 'pending' : 'inert'
                                      }
                                    >
                                      {label}
                                    </Seal>
                                    {state === 'queued' && (
                                      <button
                                        type="button"
                                        className="btn btn--ghost btn--sm"
                                        disabled={running}
                                        onClick={() => void runOne(it)}
                                      >
                                        {tr('Check', 'যাচাই')}
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <div className="bench__aside">
                  <Signing
                    allRun={allRun}
                    queued={queued.length}
                    existing={data.attestations}
                    onSigned={queue.reload}
                  />
                  <Confirmations />
                </div>
              </div>
            </>
          );
        }}
      </Result>
    </div>
  );
}

const STATE_WORD: Record<QueueItem['state'] | 'checking', { en: string; bn: string }> = {
  queued: { en: 'Not run', bn: 'বাকি' },
  checking: { en: 'Checking…', bn: 'যাচাই চলছে…' },
  passed: { en: 'Passed', bn: 'উত্তীর্ণ' },
  failed: { en: 'Failed', bn: 'ব্যর্থ' },
  revoked: { en: 'Withdrawn', bn: 'প্রত্যাহৃত' },
};

/**
 * Batch attestation signing panel. The API verifies on-chain receipts before
 * accepting an attestation.
 */
function Signing({
  allRun, queued, existing, onSigned,
}: {
  allRun: boolean;
  queued: number;
  existing: AuditQueue['attestations'];
  onSigned: () => void;
}) {
  const { tr } = useLang();
  const [claim, setClaim] = useState('ISO45001-PASS-2027');
  const [scope, setScope] = useState('All records in this batch');
  const [statement, setStatement] = useState('');
  const [signed, setSigned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);

  const trimmedLen = statement.trim().length;

  const submit = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await api.attest({ claim_code: claim.trim(), evidence_scope: scope, statement: statement.trim() });
      setSigned(true);
      onSigned();
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('Signing off failed.', 'প্রত্যয়ন স্বাক্ষর ব্যর্থ হয়েছে।')),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className={`signing grain ${signed ? 'is-signed' : ''}`}>
      <p className="stamp-type signing__head">{tr('Sign off', 'অডিট প্রত্যয়ন')}</p>

      {signed ? (
        <div className="wax">
          <div className="wax__seal" aria-hidden="true"><PenLine size={22} /></div>
          <h3 className="wax__head">{tr('Signed and submitted.', 'স্বাক্ষর ও জমা সম্পন্ন।')}</h3>
          <p className="small wax__body">
            {tr(
              'Recorded against the verification receipts it rests on.',
              'যাচাই রিসিটগুলোর বিপরীতে প্রত্যয়নটি সংরক্ষিত হয়েছে।',
            )}
          </p>
          <button
            type="button"
            className="btn btn--onDark btn--sm"
            onClick={() => { setSigned(false); setStatement(''); }}
          >
            {tr('Write another', 'নতুন প্রত্যয়ন লিখুন')}
          </button>
        </div>
      ) : (
        <>
          <Field label={tr('Certificate code', 'সনদ কোড')} id="claim">
            <input
              id="claim"
              className="input mono"
              value={claim}
              onChange={(e) => { setClaim(e.target.value); setFailure(null); }}
            />
          </Field>
          <Field label={tr('Which documents', 'কোন নথিসমূহ')} id="scope">
            <select id="scope" className="input" value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="All records in this batch">
                {tr('All documents in this batch', 'এই ব্যাচের সকল নথি')}
              </option>
              <option value="Passed records only">
                {tr('Only documents that passed', 'কেবল উত্তীর্ণ নথিসমূহ')}
              </option>
              <option value="Selected records">
                {tr('Selected documents', 'নির্বাচিত নথিসমূহ')}
              </option>
            </select>
          </Field>
          <Field label={tr('Your findings', 'আপনার পর্যবেক্ষণ')} id="stmt">
            <textarea
              id="stmt"
              className="input"
              rows={5}
              placeholder={tr('What you examined, and what you concluded…', 'আপনি কী যাচাই করেছেন এবং কী সিদ্ধান্তে পৌঁছেছেন…')}
              value={statement}
              onChange={(e) => { setStatement(e.target.value); setFailure(null); }}
            />
          </Field>

          {failure && <Failed error={failure} />}

          <button
            type="button"
            className="btn btn--primary btn--md btn--full"
            disabled={busy || !allRun || trimmedLen < 12 || claim.trim().length < 3}
            onClick={() => void submit()}
          >
            <PenLine size={15} /> {busy ? tr('Signing…', 'স্বাক্ষর চলছে…') : tr('Sign off', 'স্বাক্ষর ও জমা দিন')}
          </button>
          <p className="small signing__why">
            {!allRun
              ? tr(
                `Run the last ${commas(queued)} check${queued === 1 ? '' : 's'} first.`,
                `প্রথমে বাকি ${commas(queued)}টি যাচাই সম্পন্ন করুন।`,
              )
              : trimmedLen < 12
                ? tr(
                  `Write at least 12 characters of findings (${trimmedLen}/12).`,
                  `কমপক্ষে ১২ অক্ষরের পর্যবেক্ষণ লিখুন (${trimmedLen}/১২)।`,
                )
                : tr('Saved against your certificate code.', 'আপনার সনদ কোডের সাথে সংরক্ষিত হবে।')}
          </p>
        </>
      )}

      {existing.length > 0 && (
        <div className="signing__past">
          <p className="stamp-type">{tr('Signed before', 'পূর্ববর্তী প্রত্যয়ন')}</p>
          <ul>
            {existing.map((a) => (
              <li key={a.id}>
                <span className="mono">{a.claim_code}</span>
                <span className="small"> · {longDate(a.signed_at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}

/**
 * Individual per-document review confirmations signed by this auditor.
 */
function Confirmations() {
  const { lang, tr } = useLang();
  const mine = useApi(() => api.reviews(), []);
  const rows: ReviewConfirmation[] = mine.data ?? [];

  return (
    <aside className="confirms">
      <p className="stamp-type confirms__head">
        {tr('Confirmations of review', 'একক নথি পর্যালোচনা')}
      </p>
      {rows.length === 0 ? (
        <p className="small confirms__none">
          {tr(
            'None yet. Sign one at the foot of any document.',
            'এখনও নেই। যেকোনো নথির নিচে পর্যালোচনা স্বাক্ষর করুন।',
          )}
        </p>
      ) : (
        <>
          <ul className="confirms__list">
            {rows.slice(0, 8).map((r) => (
              <li key={r.id} className="confirms__row">
                <Link
                  to={`/factory/records/${encodeURIComponent(r.record_id)}`}
                  className="mono confirms__doc"
                >
                  {r.record_id}
                </Link>
                <span className="small confirms__meta">
                  {r.id} · {lang === 'bn' ? OUTCOME_BN[r.outcome] : OUTCOME_WORD[r.outcome]} ·{' '}
                  {longDate(r.signed_at)} ·{' '}
                  {r.checks_cited.length === 1
                    ? tr('1 check', '১টি যাচাই')
                    : tr(`${commas(r.checks_cited.length)} checks`, `${commas(r.checks_cited.length)}টি যাচাই`)}
                </span>
              </li>
            ))}
          </ul>
          {rows.length > 8 && (
            <p className="small confirms__none">
              {tr(`Showing 8 of ${commas(rows.length)}.`, `মোট ${commas(rows.length)}টির মধ্যে ৮টি প্রদর্শিত।`)}
            </p>
          )}
        </>
      )}
    </aside>
  );
}

function Tally({ n, label, tone }: { n: number; label: string; tone: 'ok' | 'bad' | 'wait' }) {
  return (
    <div className={`tally tally--${tone}`}>
      <span className="tally__n">{n}</span>
      <span className="stamp-type tally__l">{label}</span>
    </div>
  );
}

