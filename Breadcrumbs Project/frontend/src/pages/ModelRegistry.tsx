import { Link } from 'react-router-dom';

import { Result } from '../components/states';
import { Tech } from '../components/Tech';
import { HashChip, Seal } from '../components/ui';
import {
  api, taskLabel,
  type Benchmark, type DetectorStatus, type HighWater, type MemoryBank,
  type ModelVersion, type TrainingRound,
} from '../lib/api';
import { useDetail } from '../lib/detail';
import { bp, bpDelta, commas, longDate } from '../lib/format';
import { useLang, type Lang } from '../lib/i18n';
import { plainReason, updateName, updateNumbers } from '../lib/plainReason';
import { useApi } from '../lib/useApi';
import './registry.css';

const TASK_SHORT: Record<string, { en: string; bn: string }> = {
  wage_register_inconsistency: { en: 'Wage register', bn: 'বেতন রেজিস্টার' },
  forged_certificate: { en: 'Certificates', bn: 'সনদপত্র যাচাই' },
  chemical_misreporting: { en: 'Chemical', bn: 'কেমিক্যাল রেজিস্টার' },
};

const BLIND_LABEL: Record<string, { en: string; bn: string }> = {
  cross_inconsistency: {
    en: 'two separate documents that look clean alone but disagree with each other',
    bn: 'আলাদাভাবে সঠিক মনে হলেও পরস্পরবিরোধী দুটি নথির অমিল',
  },
};

function shortTask(taskId: string, lang: Lang): string {
  const entry = TASK_SHORT[taskId];
  if (entry) return lang === 'bn' ? entry.bn : entry.en;
  return taskId.replace(/_/g, ' ');
}

/**
 * AI model history: shows promoted, superseded, and rejected model candidates
 * alongside the live 18 KB CPU detector metrics and high-water marks.
 */
export default function ModelRegistry() {
  const { lang, tr } = useLang();
  const world = useApi(
    () => Promise.all([
      api.registry(), api.currentModel(), api.rounds(), api.benchmarks(),
      api.memoryBank(), api.highWater(), api.detector(),
    ]) as Promise<[
      ModelVersion[], ModelVersion | null, TrainingRound[], Benchmark[], MemoryBank,
      HighWater, DetectorStatus,
    ]>,
    [],
  );

  const { technical } = useDetail();

  return (
    <div className="reg">
      <header className="reg__head">
        <h1>{tr('AI model history', 'AI মডেল ইতিহাস')}</h1>
        <p className="lead reg__lede">
          {tr(
            'Every evaluated update to the shared anomaly detector, newest first. Refused updates remain on record with their exact reason.',
            'শেয়ার্ড অ্যানোমালি ডিটেক্টরের প্রতিটি যাচাইকৃত আপডেট, নতুন থেকে পুরোনো। প্রত্যাখ্যাত আপডেটগুলো কারণসহ সংরক্ষিত থাকে।',
          )}
        </p>
      </header>

      <Result
        query={world}
        pendingLabel={tr('Loading AI model history', 'AI মডেল ইতিহাস লোড হচ্ছে')}
        isEmpty={([registry]) => registry.length === 0}
        empty={{
          title: tr('No update has been tested yet', 'এখনও কোনো আপডেট পরীক্ষা হয়নি'),
          detail: tr(
            'Benchmarks are ready, but no candidate update has been submitted yet.',
            'পরীক্ষার মানদণ্ড প্রস্তুত, তবে এখনও কোনো আপডেট জমা পড়েনি।',
          ),
        }}
      >
        {([registry, current, rounds, benchmarks, bank, highWater, deployed]) => {
          const numbers = updateNumbers(registry);
          return (
            <>
              <ol className="lineage">
                {[...registry]
                  .sort((a, b) => b.decided_at.localeCompare(a.decided_at))
                  .map((m) => {
                    const inForce = current?.model_id === m.model_id;
                    return (
                      <li key={m.model_id} className={`ver is-${inForce ? 'in_force' : m.status}`}>
                        <div className="ver__spine" aria-hidden="true">
                          <span className="ver__node" />
                        </div>

                        <div className="ver__body">
                          <div className="ver__top">
                            <span className="ver__id">{updateName(m.model_id, numbers)}</span>
                            <Tech><span className="mono small dim">{m.model_id}</span></Tech>
                            <Seal
                              tone={
                                m.status === 'rejected' ? 'broken'
                                  : m.status === 'superseded' ? 'inert' : 'sealed'
                              }
                            >
                              {statusWord(m.status, inForce, tr)}
                            </Seal>
                            <span className="small ver__date">{longDate(m.decided_at)}</span>
                          </div>

                          <p className="ver__reason">
                            {technical ? m.outcome_reason : plainReason(m.outcome_reason)}
                          </p>

                          <div className="ver__acc">
                            {m.per_task.map((t) => (
                              <span key={t.task_id} className={`acc ${t.pass ? '' : 'is-fail'}`}>
                                <span className="stamp-type acc__t">
                                  {shortTask(t.task_id, lang)}
                                </span>
                                <span className="mono acc__v">
                                  {bp(t.candidate_bp)}%
                                  <span className={`acc__d ${t.change_bp < 0 ? 'is-down' : 'is-up'}`}>
                                    {' '}{bpDelta(t.change_bp)}
                                  </span>
                                </span>
                                <span className="acc__bar" aria-hidden="true">
                                  <span style={{ width: `${t.candidate_bp / 100}%` }} />
                                </span>
                              </span>
                            ))}
                          </div>

                          <div className="ver__foot">
                            <span className="small ver__meta">
                              {tr(
                                `Tested by ${commas(m.endorsers.length)} members`,
                                `${commas(m.endorsers.length)}টি সদস্য সংস্থা যাচাই করেছে`,
                              )}
                              <Tech>
                                {' '}· {tr('built on', 'ভিত্তি')} <span className="mono">{m.parent_id}</span> ·{' '}
                                <span className="mono">{m.round_id}</span>
                              </Tech>
                            </span>
                            <Tech><HashChip value={m.memory_bank_hash} /></Tech>
                            <Link to={`/model/gate/${m.model_id}`} className="ver__link">
                              {tr('See the decision →', 'সিদ্ধান্ত দেখুন →')}
                            </Link>
                          </div>
                        </div>
                      </li>
                    );
                  })}
              </ol>

              <Deployed status={deployed} />
              <Tech>
                <LearningPlane
                  rounds={rounds}
                  benchmarks={benchmarks}
                  bank={bank}
                  highWater={highWater}
                />
              </Tech>
            </>
          );
        }}
      </Result>
    </div>
  );
}

function statusWord(
  status: ModelVersion['status'],
  inForce: boolean,
  tr: (en: string, bn: string) => string,
): string {
  if (inForce) return tr('In use', 'সক্রিয়');
  return status === 'rejected'
    ? tr('Refused', 'প্রত্যাখ্যাত')
    : tr('Approved', 'অনুমোদিত');
}

function Deployed({ status }: { status: DetectorStatus }) {
  const { lang, tr } = useLang();

  if (!status.trained) {
    return (
      <section className="deployed deployed--none">
        <p className="stamp-type plane__head">{tr('The AI model in use', 'বর্তমানে সক্রিয় AI মডেল')}</p>
        <p className="plane__note">
          {tr(
            'No trained AI detector is loaded yet, so documents cannot be scored.',
            'এখনও কোনো প্রশিক্ষিত AI মডেল লোড হয়নি, তাই নথি স্কোর করা যাচ্ছে না।',
          )}
        </p>
        <Tech><p className="small plane__note mono">{status.reason}</p></Tech>
      </section>
    );
  }

  const m = status.measured;
  const pc = (v: number | null | undefined) =>
    v === null || v === undefined ? 'n/a' : `${(v * 100).toFixed(1)}%`;
  const blindEntry = status.blind_to ? BLIND_LABEL[status.blind_to.kind] : undefined;
  const blind = status.blind_to
    ? blindEntry
      ? (lang === 'bn' ? blindEntry.bn : blindEntry.en)
      : status.blind_to.kind.replace(/_/g, ' ')
    : null;

  return (
    <section className="deployed">
      <p className="stamp-type plane__head">{tr('The AI model in use', 'বর্তমানে সক্রিয় AI মডেল')}</p>
      <p className="deployed__sum">
        {tr(
          `Catches ${pc(m?.detection)} of single-document anomalies with ${pc(m?.false_positive)} false positives.${blind ? ` Scope limit: cannot catch ${blind}.` : ''}`,
          `একক নথির ${pc(m?.detection)} অসঙ্গতি শনাক্ত করে (ভুল সতর্কতা ${pc(m?.false_positive)})।${blind ? ` সীমাবদ্ধতা: ${blind} এটি ধরতে পারে না।` : ''}`,
        )}
      </p>

      <Tech>
        <div className="deployed__figures">
          <Figure n={String(status.parameters?.toLocaleString('en-GB'))} l={tr('parameters', 'প্যারামিটার')} />
          <Figure n={`${Math.round((status.weights_bytes ?? 0) / 1024)} KB`} l={tr('on disk', 'ডিস্কে আকার')} />
          <Figure n={String(status.features)} l={tr('features per document', 'প্রতি নথিতে ফিচার')} />
          <Figure n={pc(m?.roc_auc)} l="ROC-AUC" />
        </div>

        <p className="plane__note">
          {tr(
            `Runs on CPU inside the API process. Threshold ${status.threshold?.toFixed(3)}, tuned for a ${pc(status.false_positive_budget)} false-positive budget on a ${status.chosen_on}.`,
            `API সার্ভারের CPU-তেই চলে। থ্রেশহোল্ড ${status.threshold?.toFixed(3)}, ${pc(status.false_positive_budget)} ফলস-পজিটিভ বাজেটে নির্ধারিত।`,
          )}
        </p>

        {status.detection_by_kind && (
          <div className="deployed__kinds">
            <p className="stamp-type">{tr('Detection rate by anomaly class', 'ধরন অনুযায়ী শনাক্তকরণ হার')}</p>
            <ul className="plane__list">
              {Object.entries(status.detection_by_kind)
                .filter(([kind]) => kind !== 'clean')
                .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
                .map(([kind, rate]) => (
                  <li key={kind} className="deployed__kind">
                    <span className="deployed__kindname">{kind.replace(/_/g, ' ')}</span>
                    <span className="deployed__kindbar" aria-hidden="true">
                      <span style={{ width: `${(rate ?? 0) * 100}%` }} />
                    </span>
                    <span className="mono">{pc(rate)}</span>
                  </li>
                ))}
            </ul>
          </div>
        )}

        {status.blind_to && <p className="plane__note">{status.blind_to.why}</p>}
        <p className="plane__note">{status.note}</p>
      </Tech>
    </section>
  );
}

function Figure({ n, l }: { n: string; l: string }) {
  return (
    <div className="deployed__fig">
      <span className="deployed__n">{n}</span>
      <span className="small">{l}</span>
    </div>
  );
}

function LearningPlane({
  rounds, benchmarks, bank, highWater,
}: {
  rounds: TrainingRound[];
  benchmarks: Benchmark[];
  bank: MemoryBank;
  highWater: HighWater;
}) {
  const { tr } = useLang();
  return (
    <section className="plane">
      <h2 className="reg__h2">
        {tr('Tests, rounds, high-water marks, and shared memory', 'পরীক্ষা, রাউন্ড, সর্বোচ্চ স্কোর ও শেয়ার্ড মেমরি')}
      </h2>

      <div className="plane__grid">
        <div className="plane__col">
          <p className="stamp-type plane__head">
            {tr('Benchmarks committed before training', 'প্রশিক্ষণের আগে স্থিরকৃত বেঞ্চমার্ক')}
          </p>
          <ul className="plane__list">
            {benchmarks.map((b) => (
              <li key={b.task_id} className="plane__row">
                <span className="plane__what">{taskLabel(b.task_id)}</span>
                <span className="small dim">
                  {tr(
                    `${commas(b.size)} rows held back · fixed ${longDate(b.committed_at)}`,
                    `${commas(b.size)} সারি সংরক্ষিত · তারিখ ${longDate(b.committed_at)}`,
                  )}
                </span>
                <HashChip value={b.benchmark_hash} />
                <Seal tone={b.revealed ? 'inert' : 'sealed'}>
                  {b.revealed ? tr('revealed', 'প্রকাশিত') : tr('still hidden', 'গোপন')}
                </Seal>
              </li>
            ))}
          </ul>
        </div>

        <div className="plane__col">
          <p className="stamp-type plane__head">{tr('Training rounds', 'প্রশিক্ষণ রাউন্ড')}</p>
          <ul className="plane__list">
            {rounds.map((r) => (
              <li key={r.round_id} className="plane__row">
                <span className="plane__what mono">{r.round_id}</span>
                <span className="small dim">
                  {tr(
                    `${r.contributors.length} members trained · opened ${longDate(r.opened_at)}`,
                    `${r.contributors.length}টি সদস্য প্রশিক্ষিত · শুরু ${longDate(r.opened_at)}`,
                  )}
                </span>
                <Seal tone={r.decision === 'promote' ? 'sealed' : r.decision ? 'broken' : 'pending'}>
                  {r.decision === 'promote'
                    ? tr('Approved', 'অনুমোদিত')
                    : r.decision
                      ? tr('Refused', 'প্রত্যাখ্যাত')
                      : tr('Waiting', 'অপেক্ষমাণ')}
                </Seal>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="plane__col plane__col--wide">
        <p className="stamp-type plane__head">
          {tr('Cumulative high-water marks (best ever)', 'সর্বোচ্চ স্কোরের রেকর্ড (High-Water Marks)')}
        </p>
        <ul className="plane__list">
          {Object.entries(highWater.marks).map(([task, mark]) => (
            <li key={task} className="plane__row plane__row--tight">
              <span className="plane__what">{taskLabel(task)}</span>
              {mark === null ? (
                <span className="small dim plane__nobase">{tr('none yet', 'এখনও নেই')}</span>
              ) : (
                <span className="mono">{bp(mark)}%</span>
              )}
            </li>
          ))}
        </ul>
        <p className="small plane__note">{highWater.note}</p>
      </div>

      <div className="plane__col plane__col--wide">
        <p className="stamp-type plane__head">
          {tr('Shared memory bank anchors', 'শেয়ার্ড মেমরি ব্যাংক অ্যাঙ্কর')}
        </p>
        <p className="plane__note">{bank.contains}</p>
        <p className="plane__note plane__note--warn">{bank.privacy_note}</p>
        <ul className="plane__list">
          {bank.anchored_hashes.map((h) => (
            <li key={h.round_id} className="plane__row plane__row--tight">
              <span className="mono">{h.round_id}</span>
              <HashChip value={h.memory_bank_hash} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

