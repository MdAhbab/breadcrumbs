import { useState } from 'react';

import { ConsortiumMesh } from '../components/ConsortiumMesh';
import { Failed, Result } from '../components/states';
import { Tech } from '../components/Tech';
import { ApiError, api, shortMsp, type Org, type Proposal } from '../lib/api';
import { commas, longDate } from '../lib/format';
import { useLang, type Lang } from '../lib/i18n';
import { channelLabel } from '../lib/plainReason';
import { useSession } from '../lib/session';
import { useApi } from '../lib/useApi';
import './chamber.css';

const KIND_BN: Record<Proposal['kind'], string> = {
  new_member: 'নতুন সদস্য অন্তর্ভুক্তি',
  policy_change: 'নীতিমালা পরিবর্তন',
  suspension: 'সদস্যপদ স্থগিত',
};

function kindText(kind: Proposal['kind'], lang: Lang): string {
  if (lang === 'bn' && KIND_BN[kind]) return KIND_BN[kind];
  return kind.replace(/_/g, ' ');
}

function localizedChannel(channel: string, lang: Lang): string {
  if (lang === 'bn') {
    if (channel.startsWith('documents')) return 'নথিপত্র চ্যানেল';
    if (channel.startsWith('model')) return 'AI মডেল চ্যানেল';
  }
  return channelLabel(channel);
}

/**
 * BGMEA consortium governance console: motions docket, endorsement voting,
 * network topology mesh, and member register.
 */
export default function Chamber() {
  const { role } = useSession();
  const { lang, tr } = useLang();
  const [tab, setTab] = useState<'motions' | 'network' | 'register'>('motions');
  const world = useApi(
    () => Promise.all([api.proposals(), api.orgs()]) as Promise<[Proposal[], Org[]]>,
    [],
  );

  const tabLabels: Record<'motions' | 'network' | 'register', string> = {
    motions: tr('Votes', 'ভোট ও প্রস্তাব'),
    network: tr('Who is connected', 'নেটওয়ার্ক সংযোগ'),
    register: tr('Members', 'সদস্যবৃন্দ'),
  };

  return (
    <div className="chamber">
      <Result query={world} pendingLabel={tr('Loading governance votes', 'ভোটের তালিকা লোড হচ্ছে')}>
        {([motions, orgs]) => (
          <>
            <header className="ch__head">
              <div>
                <p className="stamp-type ch__eyebrow">{role?.org}</p>
                <h1>{tr('Members & voting', 'সদস্য ও ভোটিং')}</h1>
                <p className="lead ch__lede">
                  {tr(
                    `${commas(motions.filter((m) => m.status === 'pending').length)} votes open · ${commas(orgs.length)} members`,
                    `${commas(motions.filter((m) => m.status === 'pending').length)}টি ভোট চলমান · ${commas(orgs.length)}টি সদস্য সংস্থা`,
                  )}
                </p>
              </div>
              <div className="ch__tabs" role="tablist">
                {(['motions', 'network', 'register'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={tab === t}
                    className={`ch__tab ${tab === t ? 'is-on' : ''}`}
                    onClick={() => setTab(t)}
                  >
                    {tabLabels[t]}
                  </button>
                ))}
              </div>
            </header>

            {tab === 'network' && <ConsortiumMesh />}

            {tab === 'motions' && (
              <ol className="docket">
                {motions.map((m, i) => (
                  <Motion
                    key={m.id}
                    motion={m}
                    index={i}
                    mspId={role?.mspId ?? ''}
                    onEndorsed={world.reload}
                  />
                ))}
              </ol>
            )}

            {tab === 'register' && (
              <div className="register">
                <div className="scroll-x">
                  <table className="regtable">
                    <thead>
                      <tr>
                        <th scope="col">{tr('Organisation', 'সংস্থা')}</th>
                        <Tech><th scope="col">{tr('Network identity', 'নেটওয়ার্ক আইডি')}</th></Tech>
                        <th scope="col">{tr('Role', 'ভূমিকা')}</th>
                        <th scope="col">{tr('Country', 'দেশ')}</th>
                        <th scope="col">{tr('Can see', 'অনুমোদিত চ্যানেল')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orgs.map((o) => (
                        <tr key={o.msp_id}>
                          <th scope="row">
                            {o.name}
                            {o.is_you && <span className="small dim"> · {tr('you', 'আপনি')}</span>}
                          </th>
                          <Tech><td className="mono">{o.msp_id}</td></Tech>
                          <td className="regtable__role">{o.kind_label}</td>
                          <td>{o.country}</td>
                          <td className="mono dim">
                            {o.channels.length === 0
                              ? tr('none', 'নেই')
                              : o.channels.map((ch) => localizedChannel(ch, lang)).join(', ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="small register__note">
                  {tr(
                    'Adding or suspending a member requires a consortium quorum vote. No single operator can act alone.',
                    'নতুন সদস্য যুক্ত বা স্থগিত করতে কনসোর্টিয়ামের যৌথ ভোট প্রয়োজন। কোনো একক অপারেটর একতরফা সিদ্ধান্ত নিতে পারে না।',
                  )}
                </p>
              </div>
            )}
          </>
        )}
      </Result>
    </div>
  );
}

function Motion({
  motion: m, index, mspId, onEndorsed,
}: {
  motion: Proposal;
  index: number;
  mspId: string;
  onEndorsed: () => void;
}) {
  const { lang, tr } = useLang();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);

  const carried = m.threshold_reached;
  const mine = m.endorsers.includes(mspId);

  const endorse = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await api.endorse(m.id);
      onEndorsed();
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('Your vote was not recorded.', 'আপনার ভোট নথিভুক্ত করা যায়নি।')),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={`motion ${carried ? 'is-carried' : ''}`}>
      <div className="motion__margin">
        <Tech>
          <p className="mono motion__case">
            BGMEA/M-{String(index + 41).padStart(3, '0')} · {m.id}
          </p>
        </Tech>
        <p className="stamp-type motion__kind">{kindText(m.kind, lang)}</p>
        <p className="small motion__dates">
          {tr('opened', 'শুরু')} {longDate(m.opened_at)}
          <br />
          {carried ? tr('decided', 'চূড়ান্ত') : `${tr('closes', 'শেষ')} ${longDate(m.closes_at)}`}
        </p>
      </div>

      <div className="motion__body">
        <h2 className="motion__title">{m.title}</h2>
        <p className="motion__prose">{m.body}</p>

        <div className="seals">
          <p className="stamp-type seals__label">
            {tr(
              `${commas(m.endorsement_count)} of ${commas(m.required)} members have agreed`,
              `প্রয়োজনীয় ${commas(m.required)}টির মধ্যে ${commas(m.endorsement_count)}টি সংস্থা সম্মতি দিয়েছে`,
            )}
          </p>
          <div className="seals__row">
            {Array.from({ length: m.required }, (_, i) => {
              const org = m.endorsers[i];
              return (
                <span
                  key={i}
                  className={`impression ${org ? 'is-filled' : ''}`}
                  title={org ?? tr('has not voted yet', 'এখনও ভোট দেয়নি')}
                >
                  {org ? org.replace('MSP', '').slice(0, 2).toUpperCase() : ''}
                </span>
              );
            })}
          </div>
          <p className="small seals__who">
            {m.endorsers.length
              ? m.endorsers.map(shortMsp).join(' · ')
              : tr('Nobody has agreed yet.', 'এখনও কেউ সম্মতি দেয়নি।')}
          </p>
        </div>

        {failure && <Failed error={failure} />}

        {carried ? (
          <div className="carried">
            <span className="carried__stamp stamp-type">{tr('Approved', 'অনুমোদিত')}</span>
            <p className="small carried__note">
              {tr(
                'Quorum reached. The decision is permanently recorded on the ledger.',
                'প্রয়োজনীয় সংখ্যাগরিষ্ঠতা অর্জিত হয়েছে। সিদ্ধান্তটি লেজারে স্থায়ীভাবে সংরক্ষিত।',
              )}
            </p>
          </div>
        ) : (
          <div className="motion__actions">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => void endorse()}
              disabled={mine || busy}
            >
              {mine
                ? tr('You have agreed', 'আপনি সম্মতি দিয়েছেন')
                : busy
                  ? tr('Recording…', 'সংরক্ষণ চলছে…')
                  : tr('Agree to this', 'এই প্রস্তাবে সম্মতি দিন')}
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

