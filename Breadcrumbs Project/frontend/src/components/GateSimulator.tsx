import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { api, taskLabel, type GateDecision, type GateTask } from '../lib/api';
import { bp, bpDelta } from '../lib/format';
import { useLang, type Lang } from '../lib/i18n';
import { plainReason } from '../lib/plainReason';
import { useApi } from '../lib/useApi';
import { useReducedMotion } from '../lib/useMotionPref';
import { Seal } from './ui';
import './gate.css';

type Phase = 'idle' | 'running' | 'promote' | 'reject';

const GATE_STEPS: { en: string; bn: string }[] = [
  { en: 'Verify committed benchmark hashes', bn: 'পূর্বনির্ধারিত বেঞ্চমার্ক হ্যাশ যাচাই' },
  { en: 'Collect signed member evaluations', bn: 'সদস্যদের স্বাক্ষরিত ফলাফল সংগ্রহ' },
  { en: 'Verify evaluator quorum (k)', bn: 'ন্যূনতম যাচাইকারী সদস্য (k) পরীক্ষা' },
  { en: 'Check evaluator agreement (δ)', bn: 'যাচাইকারীদের ফলাফল সামঞ্জস্য (δ) যাচাই' },
  { en: 'Compute per-task median score', bn: 'প্রতিটি কাজের মধ্যম স্কোর হিসাব' },
  { en: 'Check minimum gain on new task (γ)', bn: 'নতুন কাজে ন্যূনতম উন্নতি (γ) যাচাই' },
  { en: 'Check single-round (τ) & cumulative (σ) regression', bn: 'পুরোনো কাজে পতন (τ) ও সর্বোচ্চ সীমা (σ) যাচাই' },
];

const TASK_BN: Record<string, string> = {
  wage_register_inconsistency: 'বেতন রেজিস্টার অসঙ্গতি',
  forged_certificate: 'জাল কমপ্লায়েন্স সনদ',
  chemical_misreporting: 'কেমিক্যাল ভুল তথ্য',
};

function localizedTask(taskId: string, lang: Lang): string {
  if (lang === 'bn' && TASK_BN[taskId]) return TASK_BN[taskId];
  return taskLabel(taskId);
}

function evaluateTask(
  t: GateTask,
  gammaBp: number,
  tauBp: number,
  sigmaBp: number,
): boolean {
  if (t.is_new_task) {
    return t.change_bp >= gammaBp;
  }
  const withinRound = t.change_bp >= -tauBp;
  const withinCumulative =
    t.drift_from_best_bp === null || sigmaBp <= 0 || t.drift_from_best_bp <= sigmaBp;
  return withinRound && withinCumulative;
}

/**
 * Continuity Gate lock simulator: replays real on-chain decisions across all
 * seven deterministic checks and lets consortium operators adjust policy
 * thresholds (gamma, tau, sigma) interactively to test what-if outcomes.
 */
export function GateSimulator({
  decision, compact = false,
}: { decision?: GateDecision; compact?: boolean }) {
  const { lang, tr } = useLang();
  const reduced = useReducedMotion();
  const about = useApi(
    () => (decision ? Promise.resolve(null) : api.about().then((a) => a.gate)),
    [decision],
  );
  const [phase, setPhase] = useState<Phase>('idle');
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<GateDecision | null>(decision ?? null);
  const [gammaBp, setGammaBp] = useState(200);
  const [tauBp, setTauBp] = useState(500);
  const [sigmaBp, setSigmaBp] = useState(800);
  const [customised, setCustomised] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

  const syncBoundsFrom = (target: GateDecision) => {
    setGammaBp(target.parameters.gamma_bp);
    setTauBp(target.parameters.tau_bp);
    setSigmaBp(target.parameters.sigma_bp ?? 800);
    setCustomised(false);
  };

  // Initialize sliders from the real rejected/promoted decision once loaded.
  useEffect(() => {
    const sample = decision ?? about.data?.rejected ?? about.data?.promoted ?? null;
    if (sample && !customised) {
      setGammaBp(sample.parameters.gamma_bp);
      setTauBp(sample.parameters.tau_bp);
      setSigmaBp(sample.parameters.sigma_bp ?? 800);
    }
  }, [decision, about.data, customised]);

  const run = (target: GateDecision) => {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
    setResult(target);
    syncBoundsFrom(target);

    if (reduced) {
      setStep(GATE_STEPS.length);
      setPhase(target.outcome);
      return;
    }

    setPhase('running');
    setStep(0);
    const stops = target.outcome === 'reject' ? GATE_STEPS.length - 1 : GATE_STEPS.length;
    for (let i = 1; i <= stops; i += 1) {
      timers.current.push(window.setTimeout(() => setStep(i), i * 260));
    }
    timers.current.push(
      window.setTimeout(() => setPhase(target.outcome), stops * 260 + 340),
    );
  };

  const shown = result;
  const activeTarget = shown ?? about.data?.rejected ?? about.data?.promoted ?? null;
  const settled = phase === 'promote' || phase === 'reject';

  // When policy sliders are moved from consortium defaults, recompute live
  // simulated per-task pass/fail so operators can see exact threshold sensitivity.
  const simulatedTasks = shown
    ? shown.per_task.map((t) => ({
      ...t,
      simPass: customised ? evaluateTask(t, gammaBp, tauBp, sigmaBp) : t.pass,
    }))
    : [];
  const simulatedOutcome: 'promote' | 'reject' =
    customised && shown
      ? simulatedTasks.every((t) => t.simPass) ? 'promote' : 'reject'
      : phase === 'promote' ? 'promote' : 'reject';

  const effectivePhase: Phase = settled ? simulatedOutcome : phase;
  const jammedAt = effectivePhase === 'reject' ? GATE_STEPS.length - 1 : -1;
  const stepText = (idx: number) =>
    lang === 'bn' ? GATE_STEPS[idx].bn : GATE_STEPS[idx].en;

  return (
    <div className={`gate ${compact ? 'gate--compact' : ''} is-${effectivePhase}`}>
      <div className="gate__mech">
        <div className="gate__shaft" aria-hidden="true">
          {GATE_STEPS.map((_, i) => {
            const done = effectivePhase === 'promote'
              ? true
              : effectivePhase === 'reject'
                ? i < GATE_STEPS.length - 1
                : i < step;
            const jammed = settled && effectivePhase === 'reject' && i === jammedAt;
            return (
              <span
                key={i}
                className={`tumbler ${done ? 'is-set' : ''} ${jammed ? 'is-jammed' : ''}`}
                style={{ transitionDelay: `${i * 20}ms` }}
              >
                <span className="tumbler__pin" />
              </span>
            );
          })}
        </div>
        <p className="stamp-type gate__mech-label">
          {phase === 'running' && stepText(Math.min(step, GATE_STEPS.length - 1))}
          {effectivePhase === 'promote' && tr('All checks passed', 'সব যাচাই উত্তীর্ণ')}
          {effectivePhase === 'reject' && tr('Check failed', 'যাচাই ব্যর্থ')}
        </p>
      </div>

      <div className="gate__panel">
        {phase === 'idle' && !decision && (
          <>
            <p className="lead on-dark-muted gate__prompt">
              {tr(
                'Replay a real model update across all seven deterministic gate checks. One candidate forgets prior compliance tasks.',
                'সাতটি নির্ধারিত গেট যাচাইয়ের মাধ্যমে একটি বাস্তব মডেল আপডেট চালিয়ে দেখুন। এর একটি পুরোনো দক্ষতা হারিয়ে ফেলে।',
              )}
            </p>
            <div className="gate__actions">
              <button
                type="button"
                className="btn btn--primary btn--md"
                disabled={!about.data?.promoted}
                onClick={() => about.data?.promoted && run(about.data.promoted)}
              >
                {tr('Try a good update', 'ভালো আপডেট যাচাই করুন')}
              </button>
              <button
                type="button"
                className="btn btn--onDark btn--md"
                disabled={!about.data?.rejected}
                onClick={() => about.data?.rejected && run(about.data.rejected)}
              >
                {tr('Try an update that forgets old skills', 'পুরোনো দক্ষতা হারানো আপডেট দেখুন')}
              </button>
            </div>
            {about.error && (
              <p className="small on-dark-muted">
                {tr(
                  'The API is unreachable, so no decisions can be replayed.',
                  'সার্ভারের সাথে সংযোগ নেই, তাই সিদ্ধান্ত রিপ্লে করা যাচ্ছে না।',
                )}
              </p>
            )}
          </>
        )}

        {phase === 'running' && (
          <ol className="gate__steps" aria-live="polite">
            {GATE_STEPS.map((s, i) => (
              <li key={s.en} className={i < step ? 'is-done' : i === step ? 'is-active' : ''}>
                <span className="mono gate__step-n">{String(i + 1).padStart(2, '0')}</span>
                {lang === 'bn' ? s.bn : s.en}
              </li>
            ))}
          </ol>
        )}

        {settled && shown && (
          <div className={`outcome outcome--${effectivePhase}`} aria-live="polite">
            <Seal tone={effectivePhase === 'promote' ? 'sealed' : 'broken'} dark>
              {effectivePhase === 'promote'
                ? tr('Approved', 'অনুমোদিত')
                : tr('Refused', 'প্রত্যাখ্যাত')}
            </Seal>
            <h3 className="outcome__head">
              {effectivePhase === 'promote'
                ? tr('Nothing was forgotten.', 'কোনো দক্ষতা হারায়নি।')
                : tr('Blocked. Old compliance skill degraded.', 'আটকানো হয়েছে। পুরোনো দক্ষতা কমে গেছে।')}
            </h3>
            <p className="outcome__reason">
              {customised
                ? tr(
                  `What-if simulation with γ=${bp(gammaBp)}%, τ=${bp(tauBp)}%, σ=${bp(sigmaBp)}% (ledger policy stays unchanged).`,
                  `কল্পিত সীমা যাচাই: γ=${bp(gammaBp)}%, τ=${bp(tauBp)}%, σ=${bp(sigmaBp)}% (লেজার নীতি অপরিবর্তিত)।`,
                )
                : plainReason(shown.reason)}
            </p>

            <table className="gate__table">
              <thead>
                <tr>
                  <th scope="col">{tr('Task', 'কাজ')}</th>
                  <th scope="col">{tr('Before', 'পূর্বে')}</th>
                  <th scope="col">{tr('After', 'পরে')}</th>
                  <th scope="col">{tr('Change', 'পরিবর্তন')}</th>
                </tr>
              </thead>
              <tbody>
                {simulatedTasks.map((t) => (
                  <tr key={t.task_id} className={t.simPass ? '' : 'is-fail'}>
                    <th scope="row">
                      {localizedTask(t.task_id, lang)}
                      {t.is_new_task && (
                        <span className="gate__new stamp-type">{tr('new', 'নতুন')}</span>
                      )}
                    </th>
                    <td className="mono">{bp(t.previous_bp)}%</td>
                    <td className="mono">{bp(t.candidate_bp)}%</td>
                    <td className={`mono ${t.simPass ? 'ok' : 'bad'}`}>{bpDelta(t.change_bp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {effectivePhase === 'reject' && (
              <p className="outcome__closer">
                {tr(
                  'No single operator can override the Continuity Gate without consortium quorum.',
                  'কনসোর্টিয়ামের যৌথ ভোট ছাড়া কোনো একক অপারেটর এই গেট উপেক্ষা করতে পারবে না।',
                )}
              </p>
            )}

            {!decision && (
              <button
                type="button"
                className="btn btn--ghost btn--sm gate__again"
                onClick={() => {
                  setPhase('idle');
                  setStep(0);
                  setCustomised(false);
                }}
              >
                {tr('Try the other update', 'অন্য আপডেট পরীক্ষা করুন')}
              </button>
            )}

            {decision && (
              <button
                type="button"
                className="btn btn--onDark btn--sm gate__again"
                onClick={() => run(decision)}
              >
                ▷ {tr('Replay this decision', 'পুনরায় চালান')}
              </button>
            )}
          </div>
        )}

        {phase === 'idle' && decision && (
          <button type="button" className="btn btn--primary btn--md" onClick={() => run(decision)}>
            ▷ {tr('Replay this decision', 'সিদ্ধান্তটি রিপ্লে করুন')}
          </button>
        )}

        {!compact && activeTarget && (
          <div className="gate__sliders" aria-label={tr('Policy threshold simulator', 'নীতি সীমা সিমুলেটর')}>
            <div className="gate__shead">
              <p className="stamp-type gate__stitle">
                {tr('Interactive gate policy sliders', 'ইন্টারঅ্যাক্টিভ গেট সীমা স্লাইডার')}
              </p>
              {customised && (
                <button
                  type="button"
                  className="btn btn--onDark btn--sm"
                  onClick={() => syncBoundsFrom(activeTarget)}
                >
                  <RotateCcw size={12} /> {tr('Reset policy', 'রিসেট')}
                </button>
              )}
            </div>

            <div className="gate__sgrid">
              <label className="gate__slider">
                <span className="gate__srow">
                  <span className="small">{tr('New-task min gain (γ)', 'নতুন কাজে ন্যূনতম উন্নতি (γ)')}</span>
                  <span className="mono">{bp(gammaBp)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  step={50}
                  value={gammaBp}
                  onChange={(e) => {
                    if (!shown) {
                      setResult(activeTarget);
                      setPhase(activeTarget.outcome);
                      setStep(GATE_STEPS.length);
                    }
                    setGammaBp(Number(e.target.value));
                    setCustomised(true);
                  }}
                />
              </label>

              <label className="gate__slider">
                <span className="gate__srow">
                  <span className="small">{tr('Max single-round drop (τ)', 'এক রাউন্ডে সর্বোচ্চ পতন (τ)')}</span>
                  <span className="mono">{bp(tauBp)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={4000}
                  step={100}
                  value={tauBp}
                  onChange={(e) => {
                    if (!shown) {
                      setResult(activeTarget);
                      setPhase(activeTarget.outcome);
                      setStep(GATE_STEPS.length);
                    }
                    setTauBp(Number(e.target.value));
                    setCustomised(true);
                  }}
                />
              </label>

              <label className="gate__slider">
                <span className="gate__srow">
                  <span className="small">{tr('Max cumulative drift (σ)', 'সর্বোচ্চ সামগ্রিক পতন (σ)')}</span>
                  <span className="mono">{bp(sigmaBp)}%</span>
                </span>
                <input
                  type="range"
                  min={100}
                  max={4000}
                  step={100}
                  value={sigmaBp}
                  onChange={(e) => {
                    if (!shown) {
                      setResult(activeTarget);
                      setPhase(activeTarget.outcome);
                      setStep(GATE_STEPS.length);
                    }
                    setSigmaBp(Number(e.target.value));
                    setCustomised(true);
                  }}
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

