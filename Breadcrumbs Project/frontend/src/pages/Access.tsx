import { KeyRound, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Empty, Failed, Result } from '../components/states';
import { Tech } from '../components/Tech';
import { PageHead, Seal } from '../components/ui';
import {
  ApiError, api, purposeLabel, recordLabel, shortMsp,
  type AccessRequest, type Grant, type LedgerRecord, type VerificationRow,
} from '../lib/api';
import { commas, longDate, period, permissionStatus } from '../lib/format';
import { recordLabelLocalized, useLang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { useApi } from '../lib/useApi';
import { useFieldLabel } from '../lib/useFieldLabel';
import './access.css';

const PAGE = 30;

const PERM_STATUS_BN: Record<string, string> = {
  active: 'সক্রিয়',
  pending: 'অপেক্ষমাণ',
  revoked: 'প্রত্যাহারকৃত',
  expired: 'মেয়াদোত্তীর্ণ',
};

const PURPOSE_BN: Record<string, string> = {
  'ETH-WAGE-VERIFY': 'সঠিক মজুরি প্রদান যাচাই',
  'MACH-SAFETY-CHECK': 'মেশিনের নিরাপত্তা যাচাই',
  'REACH-COMPLIANCE': 'কেমিক্যাল ও ZDHC বিধি যাচাই',
  'CERT-SAFETY-AUDIT': 'নিরাপত্তা ও সনদপত্র অডিট',
  'PROD-CAPACITY-VERIFY': 'উৎপাদন ও সাব-কন্ট্রাক্টিং যাচাই',
  'ESG-LEED-VERIFY': 'LEED ও পরিবেশগত তথ্য যাচাই',
};

/**
 * Factory access management: answer incoming requests, review prior decisions,
 * inspect live grants by counterparty, and trace verification receipts.
 */
export default function Access() {
  const { role } = useSession();
  const { tr } = useLang();
  const world = useApi(
    () => Promise.all([api.requests(), api.grants(), api.records(), api.verifications()]) as
      Promise<[AccessRequest[], Grant[], LedgerRecord[], VerificationRow[]]>,
    [],
  );

  return (
    <div className="acc">
      <Result query={world} pendingLabel={tr('Loading permissions', 'অনুমতির তথ্য লোড হচ্ছে')}>
        {([requests, grants, records, verifications]) => {
          const pending = requests.filter((r) => r.status === 'pending');
          const answered = requests.filter((r) => r.status !== 'pending');
          const active = grants.filter((g) => g.status === 'active');

          return (
            <>
              <PageHead
                eyebrow={role?.org ?? ''}
                title={tr('Sharing & permissions', 'শেয়ার ও অনুমতি')}
                lede={tr(
                  'Answer requests and see who can read each column. Every permission covers one column of one document.',
                  'অনুরোধের উত্তর দিন এবং কে কোন কলাম দেখতে পারে তা দেখুন। প্রতিটি অনুমতি একটি নথির একটি কলামের জন্য।',
                )}
                aside={
                  <div className="acc__counts">
                    <Tally
                      n={pending.length}
                      label={tr('to answer', 'অপেক্ষমাণ')}
                      tone={pending.length ? 'warn' : 'calm'}
                    />
                    <Tally n={active.length} label={tr('active', 'সক্রিয়')} tone="calm" />
                    <Tally n={grants.length - active.length} label={tr('ended', 'সমাপ্ত')} tone="calm" />
                    <Tally n={verifications.length} label={tr('checks run', 'যাচাই সম্পন্ন')} tone="calm" />
                  </div>
                }
              />

              <Awaiting requests={pending} records={records} onDone={world.reload} />
              <Answered requests={answered} records={records} onDone={world.reload} />
              <Issued grants={grants} records={records} onDone={world.reload} />
              <Verifications rows={verifications} />
            </>
          );
        }}
      </Result>
    </div>
  );
}

/* -- shared write action hook --------------------------------------------- */
function useAction(onDone: () => void) {
  const { tr } = useLang();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<ApiError | null>(null);

  const act = async (key: string, run: () => Promise<unknown>) => {
    setBusy(key);
    setFailure(null);
    try {
      await run();
      onDone();
      return true;
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('Action failed. Please try again.', 'কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।')),
      );
      return false;
    } finally {
      setBusy(null);
    }
  };

  return { busy, failure, clearFailure: () => setFailure(null), act };
}

/* -- 1. pending requests -------------------------------------------------- */
function groupRequests(requests: AccessRequest[]): AccessRequest[][] {
  const groups = new Map<string, AccessRequest[]>();
  requests.forEach((r) => {
    const key = r.batch_id
      ?? `${r.requester_msp}|${r.record_type}|${r.period}|${r.purpose_code}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  });
  return [...groups.values()];
}

function Awaiting({
  requests, records, onDone,
}: {
  requests: AccessRequest[];
  records: LedgerRecord[];
  onDone: () => void;
}) {
  const { lang, tr } = useLang();
  const labelOf = useFieldLabel();
  const { busy, failure, clearFailure, act } = useAction(onDone);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [declining, setDeclining] = useState<string | null>(null);
  // Independent per-row draft reasons keyed by request ID.
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [partial, setPartial] = useState<Record<string, string>>({});

  const draft = (id: string) => reasons[id] ?? '';
  const setDraft = (id: string, value: string) =>
    setReasons((current) => ({ ...current, [id]: value }));
  const clearDraft = (id: string) =>
    setReasons((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });

  const purposeText = (code: string) =>
    lang === 'bn' ? (PURPOSE_BN[code] ?? purposeLabel(code)) : purposeLabel(code);

  const groups = groupRequests(requests);

  return (
    <section className="acc__section">
      <h2 className="acc__h2">{tr('Requests to answer', 'অপেক্ষমাণ অনুরোধ')}</h2>
      <p className="acc__lede">
        {tr('Pick the document, then approve or refuse.', 'নথি নির্বাচন করুন, তারপর অনুমোদন বা প্রত্যাখ্যান করুন।')}
      </p>
      {failure && <Failed error={failure} />}

      {groups.length === 0 ? (
        <Empty
          title={tr('Nothing to answer', 'কোনো অনুরোধ অপেক্ষমাণ নেই')}
          detail={
            <>
              {tr('You can also share without a request, from ', 'অনুরোধ ছাড়াই সরাসরি শেয়ার করতে পারেন: ')}
              <Link to="/periods">{tr('Month-end closing', 'মাস সমাপনী সিল')}</Link>.
            </>
          }
        />
      ) : (
        <ul className="acc__list">
          {groups.map((group) => {
            const first = group[0];
            const groupKey = first.batch_id ?? first.id;
            const candidates = records.filter(
              (x) => x.record_type === first.record_type && x.period === first.period,
            );
            const pick = chosen[groupKey] || candidates[0]?.record_id || '';
            const ids = group.map((r) => r.id);
            const working = busy === groupKey;
            const refusing = declining && ids.includes(declining) ? declining : null;
            const refusingField = refusing
              ? (group.find((r) => r.id === refusing)?.field_name ?? first.field_name)
              : first.field_name;

            return (
              <li key={groupKey} className="areq">
                <div className="areq__head">
                  <div>
                    <p className="areq__who">{shortMsp(first.requester_msp)}</p>
                    <p className="small areq__what">
                      {tr('wants', 'চাইছেন')}{' '}
                      {group.length === 1 ? (
                        <strong>{labelOf(first.record_type, first.field_name)}</strong>
                      ) : (
                        <strong>
                          {tr(`${group.length} figures`, `${group.length}টি তথ্য কলাম`)}
                        </strong>
                      )}{' '}
                      {tr('from', 'নথি:')} {recordLabelLocalized(first.record_type, lang)},{' '}
                      {period(first.period)} · <span>{purposeText(first.purpose_code)}</span>
                    </p>
                    <p className="small areq__when">
                      {tr('asked', 'অনুরোধ:')} {longDate(first.requested_at)} ·{' '}
                      {tr('until', 'মেয়াদ:')} {longDate(first.expires_at)}
                    </p>
                  </div>
                  <Seal tone="pending">
                    {group.length === 1
                      ? tr('Waiting', 'অপেক্ষমাণ')
                      : tr(`${group.length} waiting`, `${group.length}টি অপেক্ষমাণ`)}
                  </Seal>
                </div>

                {group.length > 1 && (
                  <ul className="areq__cols">
                    {group.map((r) => (
                      <li key={r.id} className="areq__col">
                        <span>{labelOf(r.record_type, r.field_name)}</span>
                        <button
                          type="button"
                          className="areq__colrefuse"
                          disabled={busy !== null}
                          onClick={() => {
                            clearFailure();
                            setDeclining(r.id);
                          }}
                        >
                          {tr('refuse this one', 'এটি প্রত্যাখ্যান করুন')}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {candidates.length === 0 ? (
                  <p className="small areq__none">
                    {tr(
                      `You have no ${recordLabel(first.record_type).toLowerCase()} for ${period(first.period)} yet. Upload it first, or refuse.`,
                      `${period(first.period)}-এর জন্য কোনো ${recordLabelLocalized(first.record_type, lang)} এখনও আপলোড করা হয়নি। আগে আপলোড করুন বা প্রত্যাখ্যান করুন।`,
                    )}
                  </p>
                ) : (
                  <label className="areq__pick">
                    <span className="stamp-type">{tr('Which document', 'কোন নথি')}</span>
                    <select
                      className="input"
                      value={pick}
                      onChange={(e) => setChosen({ ...chosen, [groupKey]: e.target.value })}
                    >
                      {candidates.map((c) => (
                        <option key={c.record_id} value={c.record_id}>
                          {c.site} · {commas(c.row_count)} {tr('rows', 'সারি')} ·{' '}
                          {tr('published', 'প্রকাশিত')} {longDate(c.committed_at)}
                        </option>
                      ))}
                    </select>
                    {pick && (
                      <span className="small areq__pickmeta">
                        {group.length === 1
                          ? tr(
                            `They see only ${labelOf(first.record_type, first.field_name)} from this document.`,
                            `তারা এই নথি থেকে কেবল ${labelOf(first.record_type, first.field_name)} দেখতে পারবে।`,
                          )
                          : tr(
                            `They see only these ${group.length} figures from this document.`,
                            `তারা এই নথি থেকে কেবল নির্বাচিত ${group.length}টি কলাম দেখতে পারবে।`,
                          )}
                      </span>
                    )}
                  </label>
                )}

                {partial[groupKey] && (
                  <p className="small areq__partial">{partial[groupKey]}</p>
                )}

                {refusing ? (
                  <div className="areq__reason">
                    <p className="small areq__note">
                      {tr('Refusing', 'প্রত্যাখ্যান করা হচ্ছে:')}{' '}
                      <strong>{labelOf(first.record_type, refusingField)}</strong>.
                    </p>
                    <input
                      className="input"
                      placeholder={tr(
                        'Why are you refusing? The buyer is told.',
                        'প্রত্যাখ্যানের কারণ লিখুন (ক্রেতাকে জানানো হবে)।',
                      )}
                      value={draft(refusing)}
                      onChange={(e) => setDraft(refusing, e.target.value)}
                    />
                    <div className="areq__actions">
                      <button
                        type="button"
                        className="btn btn--danger btn--sm"
                        disabled={busy !== null}
                        onClick={() => {
                          void act(refusing, () =>
                            api.declineRequest(refusing, draft(refusing).trim()))
                            .then((ok) => {
                              if (!ok) return;
                              setDeclining(null);
                              clearDraft(refusing);
                            });
                        }}
                      >
                        {busy === refusing
                          ? tr('Refusing...', 'প্রত্যাখ্যান হচ্ছে...')
                          : tr('Refuse this one', 'প্রত্যাখ্যান নিশ্চিত করুন')}
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => {
                          setDeclining(null);
                          clearDraft(refusing);
                          clearFailure();
                        }}
                      >
                        {tr('Cancel', 'বাতিল')}
                      </button>
                    </div>
                    <p className="small areq__note">
                      {tr('You can reconsider later.', 'পরবর্তীতে চাইলে পুনরায় বিবেচনা করতে পারবেন।')}
                    </p>
                  </div>
                ) : (
                  <div className="areq__actions">
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      disabled={busy !== null || !pick}
                      onClick={() => {
                        void act(groupKey, async () => {
                          if (group.length === 1) return api.answerRequest(first.id, pick);
                          const out = await api.answerBatch(ids, pick);
                          setPartial((prev) => ({
                            ...prev,
                            [groupKey]: out.failed.length
                              ? `${out.summary}. ${out.failed.map((f) => f.message).join(' ')}`
                              : '',
                          }));
                          return out;
                        });
                      }}
                    >
                      <KeyRound size={13} />
                      {working
                        ? tr('Approving...', 'অনুমোদন হচ্ছে...')
                        : group.length === 1
                          ? tr('Approve', 'অনুমোদন করুন')
                          : tr(`Approve all ${group.length}`, `সব ${group.length}টি অনুমোদন করুন`)}
                    </button>
                    {group.length === 1 && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        disabled={busy !== null}
                        onClick={() => {
                          clearFailure();
                          setDeclining(first.id);
                        }}
                      >
                        {tr('Refuse', 'প্রত্যাখ্যান')}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* -- 2. decided requests -------------------------------------------------- */
function Answered({
  requests, records, onDone,
}: {
  requests: AccessRequest[];
  records: LedgerRecord[];
  onDone: () => void;
}) {
  const { lang, tr } = useLang();
  const labelOf = useFieldLabel();
  const { busy, failure, clearFailure, act } = useAction(onDone);
  const [reissuing, setReissuing] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [revoking, setRevoking] = useState<string | null>(null);
  // Independent per-row withdrawal reason drafts keyed by request ID.
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const draft = (id: string) => reasons[id] ?? '';
  const setDraft = (id: string, value: string) =>
    setReasons((current) => ({ ...current, [id]: value }));

  const purposeText = (code: string) =>
    lang === 'bn' ? (PURPOSE_BN[code] ?? purposeLabel(code)) : purposeLabel(code);

  return (
    <section className="acc__section">
      <h2 className="acc__h2">{tr('What you decided', 'আপনার পূর্ববর্তী সিদ্ধান্ত')}</h2>
      {failure && <Failed error={failure} />}

      {requests.length === 0 ? (
        <Empty
          title={tr('Nothing decided yet', 'এখনও কোনো সিদ্ধান্ত হয়নি')}
          detail={tr(
            'Requests you approve or refuse appear here.',
            'অনুমোদিত বা প্রত্যাখ্যাত অনুরোধগুলো এখানে দেখা যাবে।',
          )}
        />
      ) : (
        <ul className="acc__list">
          {requests.map((r) => {
            const withdrawn = r.status === 'granted' && r.grant_status === 'revoked';
            const declined = r.status === 'declined';
            const candidates = records.filter(
              (x) => x.record_type === r.record_type && x.period === r.period,
            );
            // Fall through cleanly when the previous record is no longer in candidates.
            const previous = candidates.some((x) => x.record_id === r.grant_record_id)
              ? (r.grant_record_id ?? undefined)
              : undefined;
            const pick = chosen[r.id] || previous || candidates[0]?.record_id || '';

            return (
              <li key={r.id} className="areq areq--answered">
                <div className="areq__head">
                  <div>
                    <p className="areq__who">{shortMsp(r.requester_msp)}</p>
                    <p className="small areq__what">
                      <strong>{labelOf(r.record_type, r.field_name)}</strong> ·{' '}
                      {recordLabelLocalized(r.record_type, lang)}, {period(r.period)} ·{' '}
                      <span>{purposeText(r.purpose_code)}</span>
                    </p>
                    {r.grant_record_id && (
                      <p className="small areq__when">
                        <Link to={`/factory/records/${encodeURIComponent(r.grant_record_id)}`}>
                          {tr('Open the document', 'নথিটি খুলুন')}
                        </Link>
                        <Tech>
                          {' · '}<span className="mono">{r.grant_record_id}</span>
                          {' · '}<span className="mono">{r.grant_id}</span>
                        </Tech>
                      </p>
                    )}
                    {declined && r.decline_reason && (
                      <p className="small areq__reasontext">
                        {tr('You said:', 'আপনার কারণ:')} {r.decline_reason}
                      </p>
                    )}
                    {withdrawn && r.grant_revoked_reason && (
                      <p className="small areq__reasontext">
                        {tr('Withdrawn:', 'প্রত্যাহারের কারণ:')} {r.grant_revoked_reason}
                      </p>
                    )}
                  </div>
                  <Seal tone={declined ? 'inert' : withdrawn ? 'broken' : 'sealed'}>
                    {declined
                      ? tr('Refused', 'প্রত্যাখ্যাত')
                      : withdrawn
                        ? tr('Withdrawn', 'প্রত্যাহারকৃত')
                        : tr('Active', 'সক্রিয়')}
                  </Seal>
                </div>

                {!declined && !withdrawn && r.grant_id && (
                  revoking === r.id ? (
                    <div className="areq__reason">
                      <input
                        className="input"
                        placeholder={tr(
                          'Why are you withdrawing it? The buyer is told.',
                          'প্রত্যাহারের কারণ লিখুন (ক্রেতাকে জানানো হবে)।',
                        )}
                        value={draft(r.id)}
                        onChange={(e) => setDraft(r.id, e.target.value)}
                      />
                      <div className="areq__actions">
                        <button
                          type="button"
                          className="btn btn--danger btn--sm"
                          disabled={draft(r.id).trim().length < 4 || busy !== null}
                          onClick={() => {
                            void act(r.id, () => api.revoke(r.grant_id!, draft(r.id).trim()))
                              .then((ok) => {
                                if (!ok) return;
                                setRevoking(null);
                                setDraft(r.id, '');
                              });
                          }}
                        >
                          {busy === r.id
                            ? tr('Withdrawing...', 'প্রত্যাহার হচ্ছে...')
                            : tr('Withdraw, permanently', 'স্থায়ীভাবে প্রত্যাহার করুন')}
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => {
                            setRevoking(null);
                            clearFailure();
                          }}
                        >
                          {tr('Cancel', 'বাতিল')}
                        </button>
                      </div>
                      <p className="small areq__note">
                        {draft(r.id).trim().length < 4
                          ? tr('Enter at least 4 characters.', 'কমপক্ষে ৪ অক্ষরের কারণ লিখুন।')
                          : tr('You can give a new permission later.', 'পরবর্তীতে চাইলে নতুন অনুমতি দেওয়া যাবে।')}
                      </p>
                    </div>
                  ) : (
                    <div className="areq__actions">
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        disabled={busy !== null}
                        onClick={() => {
                          clearFailure();
                          setRevoking(r.id);
                        }}
                      >
                        {tr('Withdraw permission', 'অনুমতি প্রত্যাহার করুন')}
                      </button>
                    </div>
                  )
                )}

                {declined && (
                  <div className="areq__actions">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      disabled={busy !== null}
                      onClick={() => void act(r.id, () => api.reconsiderRequest(r.id))}
                    >
                      <Undo2 size={13} />
                      {busy === r.id
                        ? tr('Reopening...', 'পুনরায় খোলা হচ্ছে...')
                        : tr('Reconsider', 'পুনর্বিবেচনা করুন')}
                    </button>
                    <p className="small areq__note">
                      {tr(
                        'Moves it back to Requests to answer.',
                        'এটি আবার অপেক্ষমাণ অনুরোধের তালিকায় ফেরত পাঠাবে।',
                      )}
                    </p>
                  </div>
                )}

                {withdrawn && (
                  reissuing === r.id ? (
                    <div className="areq__reason">
                      <label className="areq__pick">
                        <span className="stamp-type">{tr('Which document', 'কোন নথি')}</span>
                        <select
                          className="input"
                          value={pick}
                          onChange={(e) => setChosen({ ...chosen, [r.id]: e.target.value })}
                        >
                          {candidates.map((c) => (
                            <option key={c.record_id} value={c.record_id}>
                              {c.site} · {commas(c.row_count)} {tr('rows', 'সারি')} ·{' '}
                              {tr('published', 'প্রকাশিত')} {longDate(c.committed_at)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="areq__actions">
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          disabled={busy !== null || !pick}
                          onClick={() => {
                            void act(r.id, () => api.answerRequest(r.id, pick))
                              .then((ok) => ok && setReissuing(null));
                          }}
                        >
                          <KeyRound size={13} />
                          {busy === r.id
                            ? tr('Approving...', 'অনুমোদন হচ্ছে...')
                            : tr('Approve again', 'আবার অনুমোদন করুন')}
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => {
                            setReissuing(null);
                            clearFailure();
                          }}
                        >
                          {tr('Cancel', 'বাতিল')}
                        </button>
                      </div>
                      <p className="small areq__note">
                        {tr(
                          'Adds a new permission. The old one remains visible in history.',
                          'একটি নতুন অনুমতি তৈরি হবে। পুরনো রেকর্ড ইতিহাসে স্থায়ী থাকবে।',
                        )}
                      </p>
                    </div>
                  ) : (
                    <div className="areq__actions">
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        disabled={candidates.length === 0 || busy !== null}
                        onClick={() => {
                          clearFailure();
                          setReissuing(r.id);
                        }}
                      >
                        <KeyRound size={13} /> {tr('Give permission again', 'পুনরায় অনুমতি দিন')}
                      </button>
                    </div>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* -- 3. issued permissions ------------------------------------------------ */
function Issued({
  grants, records, onDone,
}: {
  grants: Grant[];
  records: LedgerRecord[];
  onDone: () => void;
}) {
  const { lang, tr } = useLang();
  const { busy, failure, clearFailure, act } = useAction(onDone);
  const [status, setStatus] = useState('active');
  const [who, setWho] = useState('');
  const [query, setQuery] = useState('');
  const labelOf = useFieldLabel();
  const [shown, setShown] = useState(PAGE);
  const [revoking, setRevoking] = useState<string | null>(null);
  // Independent per-grant draft reasons keyed by grant ID.
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const draft = (id: string) => reasons[id] ?? '';
  const setDraft = (id: string, value: string) =>
    setReasons((current) => ({ ...current, [id]: value }));

  const purposeText = (code: string) =>
    lang === 'bn' ? (PURPOSE_BN[code] ?? purposeLabel(code)) : purposeLabel(code);
  const statusText = (s: string) =>
    lang === 'bn' ? (PERM_STATUS_BN[s] ?? permissionStatus(s)) : permissionStatus(s);

  const byId = new Map(records.map((r) => [r.record_id, r]));
  const buyers = [...new Set(grants.map((g) => g.requester_msp))].sort();
  const haystack = (g: Grant) => {
    const r = byId.get(g.record_id);
    return [
      g.record_id,
      g.grant_id,
      g.field_name,
      shortMsp(g.requester_msp),
      purposeLabel(g.purpose_code),
      purposeText(g.purpose_code),
      labelOf(r?.record_type ?? '', g.field_name),
      r ? recordLabel(r.record_type) : '',
      r ? recordLabelLocalized(r.record_type, lang) : '',
      r ? period(r.period) : '',
      r?.site ?? '',
    ].join(' ').toLowerCase();
  };

  const filtered = grants
    .filter(
      (g) =>
        (!status || g.status === status)
        && (!who || g.requester_msp === who)
        && (!query.trim() || haystack(g).includes(query.trim().toLowerCase())),
    )
    .sort((a, b) => b.granted_at.localeCompare(a.granted_at));

  return (
    <section className="acc__section">
      <h2 className="acc__h2">{tr('Who can see what', 'কে কী দেখতে পারে')}</h2>
      <p className="acc__lede">
        {tr(
          'Select an organisation tile to filter its permissions.',
          'যেকোনো প্রতিষ্ঠানের কার্ডে ক্লিক করে কেবল তাদের অনুমতিগুলো দেখুন।',
        )}
      </p>
      {failure && <Failed error={failure} />}

      <ul className="acc__holders">
        <li>
          <button
            type="button"
            className={`aholder ${who === '' ? 'is-on' : ''}`}
            aria-pressed={who === ''}
            onClick={() => { setWho(''); setShown(PAGE); }}
          >
            <span className="aholder__who">{tr('Everyone', 'সবাই')}</span>
            <span className="aholder__n">
              {commas(grants.filter((g) => g.status === 'active').length)}
            </span>
            <span className="small aholder__meta">
              {tr('active permissions', 'সক্রিয় অনুমতি')}
            </span>
          </button>
        </li>
        {buyers.map((msp) => {
          const theirs = grants.filter((g) => g.requester_msp === msp);
          const liveOnes = theirs.filter((g) => g.status === 'active');
          const docs = new Set(liveOnes.map((g) => g.record_id)).size;
          const ended = theirs.length - liveOnes.length;
          return (
            <li key={msp}>
              <button
                type="button"
                className={`aholder ${who === msp ? 'is-on' : ''}`}
                aria-pressed={who === msp}
                onClick={() => { setWho(who === msp ? '' : msp); setShown(PAGE); }}
              >
                <span className="aholder__who">{shortMsp(msp)}</span>
                <span className="aholder__n">{commas(liveOnes.length)}</span>
                <span className="small aholder__meta">
                  {tr(
                    `across ${commas(docs)} document${docs === 1 ? '' : 's'}`,
                    `${commas(docs)}টি নথিতে`,
                  )}
                  {ended > 0 && ` · ${commas(ended)} ${tr('ended', 'সমাপ্ত')}`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="acc__filters">
        <label className="acc__pick">
          <span className="stamp-type">{tr('Status', 'অবস্থা')}</span>
          <select
            className="input"
            value={status}
            onChange={(e) => { setStatus(e.target.value); setShown(PAGE); }}
          >
            <option value="active">{tr('Active', 'সক্রিয়')}</option>
            <option value="revoked">{tr('Withdrawn', 'প্রত্যাহারকৃত')}</option>
            <option value="expired">{tr('Ended', 'মেয়াদোত্তীর্ণ')}</option>
            <option value="">{tr('All', 'সব')}</option>
          </select>
        </label>
        <label className="acc__search">
          <span className="stamp-type">{tr('Search', 'খুঁজুন')}</span>
          <input
            className="input"
            type="search"
            value={query}
            placeholder={tr('Document, figure, buyer or month', 'নথি, কলাম, ক্রেতা বা মাস')}
            onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
          />
        </label>
      </div>

      <p className="small acc__count">
        {tr(
          `${commas(filtered.length)} of ${commas(grants.length)} permissions`,
          `${commas(grants.length)}টির মধ্যে ${commas(filtered.length)}টি অনুমতি`,
        )}
        {who ? ` · ${shortMsp(who)}` : ''}.
      </p>

      {filtered.length === 0 ? (
        <Empty
          title={tr('Nothing matches', 'কিছু মেলেনি')}
          detail={
            who
              ? tr(
                `${shortMsp(who)} has nothing matching this filter. Try "All" under Status.`,
                `${shortMsp(who)}-এর জন্য কিছু মেলেনি। অবস্থার ঘরে "সব" বেছে নিন।`,
              )
              : tr('Try fewer filters.', 'ফিল্টার কমিয়ে আবার চেষ্টা করুন।')
          }
        />
      ) : (
        <>
          <div className="scroll-x">
            <table className="acctable">
              <thead>
                <tr>
                  <th scope="col">{tr('Document', 'নথি')}</th>
                  <th scope="col">{tr('Who', 'প্রতিষ্ঠান')}</th>
                  <th scope="col">{tr('Figure', 'কলাম')}</th>
                  <th scope="col">{tr('Purpose', 'উদ্দেশ্য')}</th>
                  <th scope="col">{tr('Until', 'মেয়াদ')}</th>
                  <th scope="col">{tr('Status', 'অবস্থা')}</th>
                  <th scope="col"><span className="visually-hidden">{tr('Action', 'কার্যক্রম')}</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, shown).map((g) => {
                  const record = byId.get(g.record_id);
                  const open = revoking === g.grant_id;
                  return (
                    <tr key={g.grant_id} className={g.status === 'active' ? '' : 'is-ended'}>
                      <th scope="row">
                        <Link to={`/factory/records/${encodeURIComponent(g.record_id)}`}>
                          {record ? recordLabelLocalized(record.record_type, lang) : g.record_id}
                        </Link>
                        {record && (
                          <span className="small dim acctable__sub">
                            {period(record.period)} · {record.site}
                            <Tech> · <span className="mono">{g.record_id}</span></Tech>
                          </span>
                        )}
                      </th>
                      <td>{shortMsp(g.requester_msp)}</td>
                      <td>{labelOf(record?.record_type ?? '', g.field_name)}</td>
                      <td className="small">{purposeText(g.purpose_code)}</td>
                      <td className="dim">{longDate(g.expires_at)}</td>
                      <td>
                        <Seal tone={g.status === 'active' ? 'sealed' : g.status === 'revoked' ? 'broken' : 'inert'}>
                          {statusText(g.status)}
                        </Seal>
                        {g.revoked_reason && (
                          <span className="small dim acctable__sub">{g.revoked_reason}</span>
                        )}
                      </td>
                      <td className="acctable__act">
                        {g.status !== 'active' ? null : open ? (
                          <div className="acctable__revoke">
                            <input
                              className="input"
                              placeholder={tr('Why? The buyer is told.', 'কারণ লিখুন (ক্রেতা দেখতে পাবে)।')}
                              value={draft(g.grant_id)}
                              onChange={(e) => setDraft(g.grant_id, e.target.value)}
                            />
                            {draft(g.grant_id).trim().length < 4 && (
                              <span className="small dim">
                                {tr('Min 4 characters.', 'কমপক্ষে ৪ অক্ষর।')}
                              </span>
                            )}
                            <button
                              type="button"
                              className="btn btn--danger btn--sm"
                              disabled={
                                draft(g.grant_id).trim().length < 4 || busy !== null
                              }
                              onClick={() => {
                                void act(g.grant_id, () =>
                                  api.revoke(g.grant_id, draft(g.grant_id).trim()))
                                  .then((ok) => {
                                    if (!ok) return;
                                    setRevoking(null);
                                    setDraft(g.grant_id, '');
                                  });
                              }}
                            >
                              {busy === g.grant_id
                                ? tr('Withdrawing...', 'প্রত্যাহার হচ্ছে...')
                                : tr('Withdraw, permanently', 'স্থায়ীভাবে প্রত্যাহার করুন')}
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm"
                              onClick={() => {
                                setRevoking(null);
                                clearFailure();
                              }}
                            >
                              {tr('Cancel', 'বাতিল')}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            disabled={busy !== null}
                            onClick={() => {
                              clearFailure();
                              setRevoking(g.grant_id);
                            }}
                          >
                            {tr('Withdraw', 'প্রত্যাহার')}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {shown < filtered.length && (
            <button
              type="button"
              className="btn btn--ghost acc__more"
              onClick={() => setShown((n) => n + PAGE)}
            >
              {tr(
                `Show ${Math.min(PAGE, filtered.length - shown)} more`,
                `আরও ${Math.min(PAGE, filtered.length - shown)}টি দেখুন`,
              )}
            </button>
          )}
        </>
      )}
    </section>
  );
}

function Tally({ n, label, tone }: { n: number; label: string; tone: 'warn' | 'calm' }) {
  return (
    <div className={`atally atally--${tone}`}>
      <span className="atally__n">{commas(n)}</span>
      <span className="small atally__l">{label}</span>
    </div>
  );
}

/* -- 4. verification receipt history -------------------------------------- */
function Verifications({ rows }: { rows: VerificationRow[] }) {
  const { lang, tr } = useLang();
  const labelOf = useFieldLabel();
  const [shown, setShown] = useState(PAGE);

  return (
    <section className="acc__section">
      <h2 className="acc__h2">{tr('What they have checked', 'যাচাইকৃত রসিদসমূহ')}</h2>
      <p className="acc__lede">
        {tr('Every Merkle proof check run on your documents.', 'আপনার নথির ওপর সম্পন্ন প্রতিটি মার্কেল যাচাই।')}
      </p>

      {rows.length === 0 ? (
        <Empty
          title={tr('Nothing checked yet', 'এখনও কোনো যাচাই হয়নি')}
          detail={tr(
            'Checks appear here whenever a buyer or auditor verifies a figure.',
            'ক্রেতা বা অডিটর কোনো কলাম যাচাই করলে তার রসিদ এখানে দেখা যাবে।',
          )}
        />
      ) : (
        <>
          <div className="scroll-x">
            <table className="acctable">
              <thead>
                <tr>
                  <th scope="col">{tr('Document', 'নথি')}</th>
                  <th scope="col">{tr('Checked by', 'যাচাইকারী')}</th>
                  <th scope="col">{tr('Figure', 'কলাম')}</th>
                  <th scope="col">{tr('Result', 'ফলাফল')}</th>
                  <th scope="col">{tr('When', 'তারিখ')}</th>
                  <th scope="col">{tr('Receipt', 'রসিদ')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, shown).map((r) => (
                  <tr key={r.receipt_id}>
                    <th scope="row">
                      <Link to={`/factory/records/${encodeURIComponent(r.record_id)}`}>
                        {recordLabelLocalized(r.record_type, lang)}
                      </Link>
                      <span className="small dim acctable__sub">
                        {period(r.period)} · {r.site}
                        <Tech> · <span className="mono">{r.record_id}</span></Tech>
                      </span>
                    </th>
                    <td>{shortMsp(r.verifier_msp)}</td>
                    <td>{labelOf(r.record_type, r.field_name)}</td>
                    <td>
                      <Seal tone={r.result === 'match' ? 'sealed' : 'broken'}>
                        {r.result === 'match'
                          ? tr('Matched', 'মিলেছে')
                          : tr('No match', 'মেলেনি')}
                      </Seal>
                      {!r.root_matches && (
                        <span className="small acctable__drift acctable__sub">
                          {tr('The document has changed since', 'এরপর নথিটি পরিবর্তিত হয়েছে')}
                        </span>
                      )}
                    </td>
                    <td className="dim">{longDate(r.verified_at)}</td>
                    <td>
                      <Link
                        to={`/verify/${encodeURIComponent(r.receipt_id)}`}
                        className="mono small"
                      >
                        {r.receipt_id}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown < rows.length && (
            <button
              type="button"
              className="btn btn--ghost acc__more"
              onClick={() => setShown((n) => n + PAGE)}
            >
              {tr(
                `Show ${Math.min(PAGE, rows.length - shown)} more`,
                `আরও ${Math.min(PAGE, rows.length - shown)}টি দেখুন`,
              )}
            </button>
          )}
        </>
      )}
    </section>
  );
}
