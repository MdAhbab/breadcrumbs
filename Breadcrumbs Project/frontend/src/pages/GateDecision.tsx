import { ShieldCheck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';

import { GateSimulator } from '../components/GateSimulator';
import { Result } from '../components/states';
import { Tech } from '../components/Tech';
import { HashChip, LedgerRow, Seal } from '../components/ui';
import { api, shortMsp, taskLabel, type GateDecision, type ModelVersion } from '../lib/api';
import { useDetail } from '../lib/detail';
import { bp, bpDelta, dateTime, longDate } from '../lib/format';
import { useLang, type Lang } from '../lib/i18n';
import { plainReason, updateName, updateNumbers } from '../lib/plainReason';
import { useApi } from '../lib/useApi';
import './gatepage.css';

const TASK_BN: Record<string, string> = {
  wage_register_inconsistency: 'বেতন রেজিস্টার অসঙ্গতি',
  forged_certificate: 'জাল কমপ্লায়েন্স সনদ',
  chemical_misreporting: 'কেমিক্যাল ভুল তথ্য',
};

function localizedTask(taskId: string, lang: Lang): string {
  if (lang === 'bn' && TASK_BN[taskId]) return TASK_BN[taskId];
  return taskLabel(taskId);
}

/**
 * AI model approvals: lists every Continuity Gate decision and displays full
 * per-task regression, cumulative high-water drift, and quorum endorsement details.
 */
export default function GateDecisionPage() {
  const { id } = useParams();
  return id ? <OneDecision id={id} /> : <DecisionIndex />;
}

function DecisionIndex() {
  const { tr } = useLang();
  const registry = useApi(() => api.registry(), []);

  return (
    <div className="gatepage grain warp">
      <div className="gatepage__inner">
        <header className="gatepage__head">
          <div className="gv">
            <h1 className="gv__head">{tr('AI model approvals', 'AI মডেল অনুমোদন')}</h1>
            <p className="lead gv__body">
              {tr(
                'Every candidate update to the shared AI detector is tested on all prior tasks. Any forgetting beyond consortium bounds is automatically rejected.',
                'শেয়ার্ড AI মডেলের প্রতিটি আপডেট পূর্বের সব কাজের ওপর যাচাই করা হয়। সীমার বেশি দক্ষতা কমলে আপডেটটি স্বয়ংক্রিয়ভাবে প্রত্যাখ্যাত হয়।',
              )}
            </p>
          </div>
        </header>

        <section className="gpsec">
          <Result
            query={registry}
            pendingLabel={tr('Loading AI model decisions', 'AI মডেল অনুমোদন তালিকা লোড হচ্ছে')}
            isEmpty={(rows) => rows.length === 0}
            empty={{
              title: tr('No decisions yet', 'এখনও কোনো সিদ্ধান্ত নেই'),
              detail: tr(
                'Benchmarks are ready, and no candidate update has been submitted yet.',
                'পরীক্ষার মানদণ্ড প্রস্তুত, তবে এখনও কোনো আপডেট জমা পড়েনি।',
              ),
            }}
          >
            {(rows: ModelVersion[]) => {
              const numbers = updateNumbers(rows);
              return (
                <table className="gptable gptable--index">
                  <thead>
                    <tr>
                      <th scope="col">{tr('Update', 'আপডেট')}</th>
                      <th scope="col">{tr('Decided', 'সিদ্ধান্তের তারিখ')}</th>
                      <th scope="col">{tr('Outcome', 'ফলাফল')}</th>
                      <th scope="col">{tr('Why', 'কারণ')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...rows]
                      .sort((a, b) => b.decided_at.localeCompare(a.decided_at))
                      .map((m) => (
                        <tr key={m.model_id} className={m.status === 'rejected' ? 'is-fail' : ''}>
                          <th scope="row">
                            <Link to={`/model/gate/${encodeURIComponent(m.model_id)}`}>
                              {updateName(m.model_id, numbers)}
                            </Link>
                            <Tech>
                              <span className="mono gptable__id">
                                {m.model_id} · {m.round_id} · {tr('built on', 'ভিত্তি')} {m.parent_id}
                              </span>
                            </Tech>
                          </th>
                          <td className="gptable__date">{longDate(m.decided_at)}</td>
                          <td>
                            <span className={`gpverdict stamp-type ${m.status === 'rejected' ? 'bad' : 'ok'}`}>
                              {m.status === 'rejected'
                                ? tr('Refused', 'প্রত্যাখ্যাত')
                                : tr('Approved', 'অনুমোদিত')}
                            </span>
                          </td>
                          <td className="gptable__reason">
                            <Reason text={m.outcome_reason} />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              );
            }}
          </Result>
        </section>

        <section className="gpsec">
          <h2 className="gpsec__title">
            {tr('Replay & simulate a gate decision', 'গেট সিদ্ধান্ত রিপ্লে ও সিমুলেশন')}
          </h2>
          <GateSimulator />
        </section>
      </div>
    </div>
  );
}

function OneDecision({ id }: { id: string }) {
  const { lang, tr } = useLang();
  const query = useApi(
    () => Promise.all([api.decision(id), api.registry().catch(() => [] as ModelVersion[])]),
    [id],
  );

  return (
    <div className="gatepage grain warp">
      <div className="gatepage__inner">
        <Result query={query} pendingLabel={tr('Loading decision', 'সিদ্ধান্ত লোড হচ্ছে')}>
          {([d, rows]: [GateDecision, ModelVersion[]]) => {
            const rejected = d.outcome === 'reject';
            const cumulative = d.reason_code === 'CUMULATIVE_REGRESSION';
            const sigma = d.parameters.sigma_bp ?? 0;
            const name = updateName(d.candidate_id, updateNumbers(rows));

            return (
              <>
                <header className="gatepage__head">
                  <p className="stamp-type gatepage__eyebrow">
                    <Link to="/model/gate">{tr('AI model approvals', 'AI মডেল অনুমোদন')}</Link>
                    <Tech> · {d.round_id}</Tech>
                  </p>

                  <div className={`gv gv--${d.outcome}`}>
                    <Seal tone={rejected ? 'broken' : 'sealed'} dark>
                      {rejected ? tr('Refused', 'প্রত্যাখ্যাত') : tr('Approved', 'অনুমোদিত')}
                    </Seal>
                    <h1 className="gv__head">
                      {!rejected
                        ? tr(
                          'Approved. Improved without forgetting prior tasks.',
                          'অনুমোদিত। পূর্বের কোনো দক্ষতা না হারিয়েই উন্নতি করেছে।',
                        )
                        : cumulative
                          ? tr(
                            'Refused. Cumulative drift exceeded the high-water bound.',
                            'প্রত্যাখ্যাত। সর্বোচ্চ স্কোর থেকে সামগ্রিক পতন সীমা ছাড়িয়েছে।',
                          )
                          : tr(
                            'Refused. Regressed on a previously learned task.',
                            'প্রত্যাখ্যাত। পূর্বের শেখা কাজে দক্ষতা কমে গেছে।',
                          )}
                    </h1>
                    <p className="lead gv__body">
                      {name}, {longDate(d.decided_at)}. <Reason text={d.reason} />
                    </p>
                  </div>
                </header>

                <section className="gpsec">
                  <h2 className="gpsec__title">{tr('Tested on every task', 'প্রতিটি কাজের ফলাফল')}</h2>
                  <div className="gptable-wrap scroll-x--dark">
                    <table className="gptable">
                      <thead>
                        <tr>
                          <th scope="col">{tr('Task', 'কাজ')}</th>
                          <Tech><th scope="col">{tr('Test set', 'টেস্ট সেট')}</th></Tech>
                          <th scope="col">{tr('Before', 'পূর্বে')}</th>
                          <th scope="col">{tr('After', 'পরে')}</th>
                          <th scope="col">{tr('Change', 'পরিবর্তন')}</th>
                          <th scope="col">{tr('Best ever', 'সর্বোচ্চ স্কোর')}</th>
                          <th scope="col">{tr('Below best', 'সর্বোচ্চ থেকে নিচে')}</th>
                          <Tech><th scope="col">{tr('Limit', 'সীমা')}</th></Tech>
                          <th scope="col">{tr('Result', 'ফলাফল')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.per_task.map((t) => (
                          <tr key={t.task_id} className={t.pass ? '' : 'is-fail'}>
                            <th scope="row">
                              {localizedTask(t.task_id, lang)}
                              {t.is_new_task && (
                                <span className="gptable__new stamp-type">
                                  {tr('new task', 'নতুন কাজ')}
                                </span>
                              )}
                            </th>
                            <Tech><td><HashChip value={t.benchmark_hash} dark /></td></Tech>
                            <td className="mono">{bp(t.previous_bp)}%</td>
                            <td className="mono">{bp(t.candidate_bp)}%</td>
                            <td className={`mono ${t.pass ? 'ok' : 'bad'}`}>
                              {bpDelta(t.change_bp)}
                            </td>
                            <td className="mono dim">
                              {t.best_bp === null ? (
                                <span className="gptable__none">{tr('none yet', 'এখনও নেই')}</span>
                              ) : (
                                `${bp(t.best_bp)}%`
                              )}
                            </td>
                            <td className="mono">
                              {t.drift_from_best_bp === null ? (
                                <span className="gptable__none">n/a</span>
                              ) : t.drift_from_best_bp <= 0 ? (
                                <span className="ok">{tr('at or above best', 'সর্বোচ্চ বা ওপরে')}</span>
                              ) : (
                                <span className={sigma > 0 && t.drift_from_best_bp > sigma ? 'bad' : ''}>
                                  {bp(t.drift_from_best_bp)}%
                                </span>
                              )}
                            </td>
                            <Tech>
                              <td className="mono dim">
                                {t.is_new_task
                                  ? `≥ +${bp(t.threshold_bp)}%`
                                  : `≥ ${bp(t.threshold_bp)}%, ≤ ${bp(sigma)}% ${tr('below best', 'নিচে')}`}
                              </td>
                            </Tech>
                            <td>
                              <span className={`gpverdict stamp-type ${t.pass ? 'ok' : 'bad'}`}>
                                {t.pass ? tr('pass', 'উত্তীর্ণ') : tr('fail', 'ব্যর্থ')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="small gpsec__note">
                    {tr(
                      'Benchmark hashes were fixed on-chain before training began so evaluation sets cannot be cherry-picked.',
                      'প্রশিক্ষণ শুরুর আগেই পরীক্ষার মানদণ্ড লেজারে স্থির করা হয়েছিল, যাতে ফলাফল দেখে কেউ তা বদলাতে না পারে।',
                    )}
                  </p>
                </section>

                <section className="gpsec">
                  <h2 className="gpsec__title">
                    {tr('Consortium Continuity Gate policy', 'কনসোর্টিয়াম গেট নীতিমালা')}
                  </h2>
                  <div className="rules">
                    <Rule
                      label={tr('Minimum gain on new task', 'নতুন কাজে ন্যূনতম উন্নতি')}
                      value={`${bp(d.parameters.gamma_bp)}%`}
                      sym="γ"
                    />
                    <Rule
                      label={tr('Max single-round drop on old task', 'পুরোনো কাজে এক রাউন্ডে সর্বোচ্চ পতন')}
                      value={`${bp(d.parameters.tau_bp)}%`}
                      sym="τ"
                    />
                    <Rule
                      label={tr('Max cumulative drop below best ever', 'সর্বোচ্চ স্কোর থেকে সামগ্রিক পতনের সীমা')}
                      value={d.parameters.sigma_bp ? `${bp(d.parameters.sigma_bp)}%` : tr('not set', 'নির্ধারিত নয়')}
                      sym="σ"
                    />
                    <Rule
                      label={tr('Independent evaluating members', 'স্বতন্ত্র যাচাইকারী সদস্য সংখ্যা')}
                      value={`${d.parameters.k}`}
                      sym="k"
                    />
                    <Rule
                      label={tr('Max disagreement among evaluators', 'যাচাইকারীদের ফলাফলে সর্বোচ্চ পার্থক্য')}
                      value={`${bp(d.parameters.delta_bp)}%`}
                      sym="δ"
                    />
                  </div>
                </section>

                <section className="gpsec">
                  <h2 className="gpsec__title">{tr('Who tested it', 'যারা পরীক্ষা করেছেন')}</h2>
                  <p className="small gpsec__lede">
                    {tr(
                      'Each consortium member evaluated the candidate locally and signed its benchmark scores.',
                      'প্রতিটি সদস্য নিজস্ব সার্ভারে আপডেটটি পরীক্ষা করে স্বাক্ষরিত ফলাফল জমা দিয়েছে।',
                    )}
                  </p>
                  <div className="endorsers">
                    {d.endorsers.map((msp) => (
                      <div key={msp} className="endorser">
                        <div className="endorser__top">
                          <span className="endorser__org">{shortMsp(msp)}</span>
                          <span className="endorser__agree stamp-type ok">
                            {tr('accepted', 'গৃহীত')}
                          </span>
                        </div>
                        <Tech><p className="mono endorser__msp">{msp}</p></Tech>
                      </div>
                    ))}
                  </div>

                  {d.rejected_submissions.length > 0 && (
                    <div className="endorsers">
                      {d.rejected_submissions.map((r, i) => (
                        <div key={`${r.endorser_msp}-${i}`} className="endorser endorser--out">
                          <div className="endorser__top">
                            <span className="endorser__org">{shortMsp(r.endorser_msp)}</span>
                            <span className="endorser__agree stamp-type bad">
                              {tr('refused', 'প্রত্যাখ্যাত')}
                            </span>
                          </div>
                          <p className="small endorser__foot">{r.reason}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="median">
                    <span className="stamp-type">{tr('Trained by', 'প্রশিক্ষণদাতা')}</span>
                    <span className="mono median__v">
                      {d.contributors.map(shortMsp).join(' · ')}
                    </span>
                  </div>
                </section>

                <section className="gpsec">
                  <Tech>
                    <h2 className="gpsec__title">
                      {tr('Ledger record', 'লেজারে সংরক্ষিত তথ্য')}
                    </h2>
                    <div className="gprecord">
                      <LedgerRow label={tr('Outcome', 'ফলাফল')} dark>
                        {rejected ? tr('Refused', 'প্রত্যাখ্যাত') : tr('Approved', 'অনুমোদিত')} ·{' '}
                        <span className="mono">{d.reason_code}</span>
                      </LedgerRow>
                      <LedgerRow label={tr('Decided', 'সিদ্ধান্তের সময়')} dark>
                        {dateTime(d.decided_at)}
                      </LedgerRow>
                      <LedgerRow label={tr('Update', 'আপডেট আইডি')} dark>
                        <span className="mono">{d.candidate_id}</span>
                      </LedgerRow>
                      <LedgerRow label={tr('Update fingerprint', 'মডেল ফিঙ্গারপ্রিন্ট')} dark>
                        <HashChip value={d.candidate_hash} dark />
                      </LedgerRow>
                      <LedgerRow label={tr('Built on', 'পূর্ববর্তী মডেল')} dark>
                        <span className="mono">{d.parent_id}</span>
                      </LedgerRow>
                      <LedgerRow label={tr('Round', 'রাউন্ড')} dark>
                        <span className="mono">{d.round_id}</span>
                      </LedgerRow>
                      <LedgerRow label={tr('Shared memory', 'মেমরি ব্যাংক হ্যাশ')} dark>
                        <HashChip value={d.memory_bank_hash} dark />
                      </LedgerRow>
                      <LedgerRow label={tr('Tested by', 'যাচাইকারী')} dark>
                        {d.endorsers.join(', ')}
                      </LedgerRow>
                    </div>
                  </Tech>

                  <div className="recompute">
                    <ShieldCheck size={17} />
                    <div>
                      <p className="recompute__head">
                        {tr('Deterministic & independently verifiable', 'স্বতন্ত্রভাবে পুনরায় যাচাইযোগ্য')}
                      </p>
                      <p className="small recompute__body">
                        {tr(
                          'Every benchmark input is anchored on-chain. Any member can recompute this decision and confirm the same verdict.',
                          'প্রতিটি পরীক্ষার মান লেজারে সংরক্ষিত। যেকোনো সদস্য পুনরায় হিসাব করে একই সিদ্ধান্ত যাচাই করতে পারবে।',
                        )}
                      </p>
                    </div>
                    <Link to="/model/registry" className="btn btn--onDark btn--sm">
                      {tr('AI model history', 'AI মডেল ইতিহাস')}
                    </Link>
                  </div>
                </section>
              </>
            );
          }}
        </Result>
      </div>
    </div>
  );
}

function Rule({ label, value, sym }: { label: string; value: string; sym: string }) {
  return (
    <div className="rule">
      <span className="rule__sym">{sym}</span>
      <div>
        <p className="rule__label small">{label}</p>
        <p className="rule__value mono">{value}</p>
      </div>
    </div>
  );
}

function Reason({ text }: { text: string }) {
  const { technical } = useDetail();
  return <>{technical ? text : plainReason(text)}</>;
}

