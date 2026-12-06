import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

import { Result } from '../components/states';
import { Tech } from '../components/Tech';
import { HashChip, LedgerRow, Seal } from '../components/ui';
import { api, functionLabel, shortMsp, type Block, type Channel } from '../lib/api';
import { useDetail } from '../lib/detail';
import { commas, dateTime } from '../lib/format';
import { useLang, type Lang } from '../lib/i18n';
import { channelLabel } from '../lib/plainReason';
import { useApi } from '../lib/useApi';
import './ledger.css';

const WINDOW = 60;

const FN_BN: Record<string, string> = {
  commit_record: 'নথি প্রকাশ করা হয়েছে',
  supersede_record: 'নথি সংশোধন করা হয়েছে',
  seal_period: 'মাস সমাপনী সিল করা হয়েছে',
  reopen_seal: 'সিলকৃত মাস পুনরায় খোলা হয়েছে',
  amend_seal: 'সিলকৃত মাস সংশোধন ও পুনঃসিল করা হয়েছে',
  grant_access: 'কলাম অ্যাক্সেস অনুমতি দেওয়া হয়েছে',
  revoke_access: 'অনুমতি প্রত্যাহার করা হয়েছে',
  record_verification: 'তথ্য যাচাই ও রিসিট সংরক্ষণ',
  open_seed_round: 'সাক্ষী নির্বাচন রাউন্ড শুরু',
  commit_seed_share: 'র‍্যান্ডম ড্র শেয়ার জমা',
  reveal_seed_share: 'র‍্যান্ডম ড্র শেয়ার প্রকাশ',
  install_group: 'ট্যাম্পার অ্যাকিউমুলেটর চালু',
  advance_epoch: 'ট্যাম্পার অ্যাঙ্কর এপোক হালনাগাদ',
  publish_beacon: 'VDF সময় প্রমাণ যুক্ত',
  commit_benchmark: 'AI মডেল বেঞ্চমার্ক স্থির',
  open_round: 'AI মডেল আপডেট রাউন্ড শুরু',
  evaluate_gate: 'AI মডেল গেট যাচাই সম্পন্ন',
  attest_record: 'সাক্ষী প্রতি-স্বাক্ষর সম্পন্ন',
  submit_proposal: 'গভর্ন্যান্স প্রস্তাব উত্থাপন',
  endorse_proposal: 'গভর্ন্যান্স প্রস্তাবে সম্মতি',
};

const plainFunction = (fn: string, lang: Lang): string => {
  if (lang === 'bn' && FN_BN[fn]) return FN_BN[fn];
  const label = functionLabel(fn);
  return label.charAt(0).toUpperCase() + label.slice(1);
};

function localizedChannel(ch: string, lang: Lang): string {
  if (lang === 'bn') {
    if (ch.startsWith('documents')) return 'নথিপত্র চ্যানেল';
    if (ch.startsWith('model')) return 'AI মডেল চ্যানেল';
  }
  return channelLabel(ch);
}

/**
 * Permissioned blockchain block explorer: live chain integrity banner,
 * channel switcher, interactive block strip, pagination, and transaction drawer.
 */
export default function LedgerExplorer() {
  const { technical } = useDetail();
  const { lang, tr } = useLang();
  const [channel, setChannel] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);

  const chain = useApi(() => api.verifyChain(), []);
  const current = channel ?? chain.data?.channels[0]?.channel ?? null;
  const blocks = useApi(
    () => (current ? api.blocks(current, WINDOW, offset) : Promise.resolve([] as Block[])),
    [current, offset],
  );

  return (
    <div className="led">
      <Result
        query={chain}
        pendingLabel={tr('Verifying every ledger block', 'প্রতিটি লেজার ব্লক যাচাই করা হচ্ছে')}
      >
        {(integrity) => (
          <>
            <header className="led__head">
              <div>
                <p className="stamp-type led__eyebrow">
                  {commas(integrity.channels.reduce((a, c) => a + c.height, 0))}{' '}
                  {tr('entries', 'টি ব্লক')}
                </p>
                <h1>{tr('Transaction history', 'লেনদেন ইতিহাস')}</h1>
                <p className="lead led__lede">
                  {tr(
                    'Immutable ledger blocks, newest first. Select any block on the strip to inspect its transactions and endorsers.',
                    'লেজারে সংরক্ষিত প্রতিটি ব্লক, নতুন থেকে পুরোনো। যেকোনো ব্লকে ক্লিক করে লেনদেন ও অনুমোদনকারী দেখুন।',
                  )}
                </p>
              </div>
              <div className={`led__integrity ${integrity.ok ? '' : 'is-bad'}`}>
                {integrity.ok ? <ShieldCheck size={16} /> : <ShieldAlert size={16} />}
                <div>
                  <p className="led__int-head">
                    {integrity.ok
                      ? tr('Nothing has been altered', 'কোনো ব্লক পরিবর্তিত হয়নি')
                      : tr('Tampering detected', 'লেজারে বিকৃতি শনাক্ত হয়েছে')}
                  </p>
                  <p className="small led__int-body">
                    {integrity.ok
                      ? tr(
                        'Every block hash across all channels was re-verified just now.',
                        'সব চ্যানেলের প্রতিটি ব্লকের হ্যাশ এইমাত্র পুনরায় যাচাই করা হয়েছে।',
                      )
                      : integrity.channels
                        .filter((c) => !c.integrity_ok)
                        .map((c) => `${localizedChannel(c.channel, lang)}: ${c.integrity_detail}`)
                        .join(' · ')}
                  </p>
                </div>
              </div>
            </header>

            <div className="led__filters" role="group" aria-label={tr('Ledger channels', 'লেজার চ্যানেল')}>
              {integrity.channels.map((c: Channel) => (
                <button
                  key={c.channel}
                  type="button"
                  className={`chip ${current === c.channel ? 'is-on' : ''}`}
                  aria-pressed={current === c.channel}
                  onClick={() => { setChannel(c.channel); setOffset(0); setSelected(null); }}
                >
                  {technical ? c.channel : localizedChannel(c.channel, lang)} · {commas(c.height)}
                </button>
              ))}
            </div>

            <Result query={blocks} pendingLabel={tr('Loading blocks', 'ব্লক লোড হচ্ছে')}>
              {(page) => {
                const block = page.find((b) => b.number === selected) ?? page[0];
                const height = integrity.channels.find((c) => c.channel === current)?.height ?? 0;
                return (
                  <>
                    <div className="strip-scroll scroll-x">
                      <ol className="chainstrip">
                        {page.map((b) => {
                          const bad = b.transactions.some((t) => !t.valid);
                          return (
                            <li key={b.number}>
                              <button
                                type="button"
                                className={`seg ${b.number === block?.number ? 'is-on' : ''} ${
                                  bad ? 'is-broken' : ''
                                } seg--${current === 'model-channel' ? 'model' : 'docs'}`}
                                onClick={() => setSelected(b.number)}
                                aria-label={tr(`Entry ${commas(b.number)}`, `ব্লক ${commas(b.number)}`)}
                              >
                                <span className="seg__weft" aria-hidden="true">
                                  {Array.from({ length: 6 }, (_, i) => <span key={i} />)}
                                </span>
                                <span className="mono seg__n">{commas(b.number)}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ol>
                    </div>

                    <div className="led__paging">
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        disabled={offset === 0}
                        onClick={() => { setOffset((o) => Math.max(0, o - WINDOW)); setSelected(null); }}
                      >
                        ← {tr('Newer', 'নতুনতর')}
                      </button>
                      {page.length > 0 && (
                        <span className="small dim">
                          {tr(
                            `Blocks ${commas(page[page.length - 1].number)} to ${commas(page[0].number)} of ${commas(height)}`,
                            `মোট ${commas(height)}টির মধ্যে ব্লক ${commas(page[page.length - 1].number)} থেকে ${commas(page[0].number)}`,
                          )}
                        </span>
                      )}
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        disabled={offset + WINDOW >= height}
                        onClick={() => { setOffset((o) => o + WINDOW); setSelected(null); }}
                      >
                        {tr('Older', 'পুরোনো')} →
                      </button>
                    </div>

                    <p className="small led__legend">
                      <span className="key key--docs" /> {tr('document channel', 'নথিপত্র চ্যানেল')}
                      <span className="key key--model" /> {tr('AI model channel', 'AI মডেল চ্যানেল')}
                      <span className="key key--broken" /> {tr('contains a rejected tx', 'প্রত্যাখ্যাত লেনদেন রয়েছে')}
                    </p>

                    {block && (
                      <section className="blockcard">
                        <div className="blockcard__head">
                          <h2 className="blockcard__n">
                            {tr(`Entry ${commas(block.number)}`, `ব্লক ${commas(block.number)}`)}
                          </h2>
                          <Seal tone={block.transactions.every((t) => t.valid) ? 'sealed' : 'broken'}>
                            {block.transactions.every((t) => t.valid)
                              ? tr('Accepted', 'গৃহীত')
                              : tr('Holds a refusal', 'প্রত্যাখ্যান আছে')}
                          </Seal>
                        </div>

                        <div className="blockcard__grid">
                          <div>
                            <LedgerRow label={tr('Written', 'সংরক্ষণের সময়')}>
                              {dateTime(block.timestamp)}
                            </LedgerRow>
                            <LedgerRow label={tr('Channel', 'চ্যানেল')}>
                              {current ? localizedChannel(current, lang) : ''}
                            </LedgerRow>
                            <Tech>
                              <LedgerRow label={tr('Proposer', 'প্রস্তাবক')}>
                                <span className="mono">{block.proposer}</span>
                              </LedgerRow>
                              <LedgerRow label={tr('Channel ID', 'চ্যানেল আইডি')}>
                                <span className="mono">{current}</span>
                              </LedgerRow>
                              <LedgerRow label={tr('Block hash', 'ব্লক হ্যাশ')}>
                                <HashChip value={block.block_hash} />
                              </LedgerRow>
                              <LedgerRow label={tr('Previous', 'পূর্ববর্তী হ্যাশ')}>
                                <HashChip value={block.previous_hash} />
                              </LedgerRow>
                              <LedgerRow label={tr('Data hash', 'ডেটা হ্যাশ')}>
                                <HashChip value={block.data_hash} />
                              </LedgerRow>
                            </Tech>
                          </div>

                          <div>
                            <p className="stamp-type blockcard__label">
                              {tr(
                                `Transactions (${commas(block.transaction_count)})`,
                                `লেনদেনসমূহ (${commas(block.transaction_count)})`,
                              )}
                            </p>
                            {block.transactions.length === 0 && (
                              <p className="small dim">
                                {tr(
                                  'Genesis configuration block holding consortium channel settings.',
                                  'জেনেসিস কনফিগারেশন ব্লক। এতে নেটওয়ার্কের মূল নীতিমালা সংরক্ষিত।',
                                )}
                              </p>
                            )}
                            {block.transactions.map((t) => (
                              <div key={t.tx_id} className={`tx ${t.valid ? '' : 'is-bad'}`}>
                                <div className="tx__top">
                                  <Tech><span className="mono tx__cc">{t.chaincode}</span></Tech>
                                  <span className="tx__fn">
                                    {technical
                                      ? t.function.replace(/_/g, ' ')
                                      : plainFunction(t.function, lang)}
                                  </span>
                                  <span className={`tx__code stamp-type ${t.valid ? 'ok' : 'bad'}`}>
                                    {technical
                                      ? t.validation
                                      : t.valid
                                        ? tr('Accepted', 'গৃহীত')
                                        : tr('Refused', 'প্রত্যাখ্যাত')}
                                  </span>
                                </div>
                                <p className="small tx__sub">
                                  {tr('by', 'দাখিলকারী:')}{' '}
                                  {technical
                                    ? <span className="mono">{t.submitter}</span>
                                    : shortMsp(t.submitter.split('::')[0])}
                                </p>
                                <p className="small tx__end">
                                  {tr('endorsed by', 'অনুমোদনকারী:')}{' '}
                                  {technical
                                    ? t.endorsers.join(', ')
                                    : t.endorsers.map(shortMsp).join(', ')}
                                </p>
                                <Tech>
                                  <HashChip value={t.tx_id} />
                                  {t.writes.length > 0 && (
                                    <p className="small tx__end">
                                      {tr('wrote', 'লিখেছে')}{' '}
                                      <span className="mono">{t.writes.slice(0, 3).join(', ')}</span>
                                      {t.writes.length > 3 && ` +${t.writes.length - 3} ${tr('more', 'আরও')}`}
                                    </p>
                                  )}
                                </Tech>
                                {!t.valid && (
                                  <p className="small tx__why">
                                    {tr(
                                      'Rejected by chaincode policy and retained on-chain for auditability.',
                                      'চেইনকোড নীতিতে প্রত্যাখ্যাত, তবে অডিট প্রমাণের জন্য লেজারে সংরক্ষিত।',
                                    )}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </section>
                    )}
                  </>
                );
              }}
            </Result>
          </>
        )}
      </Result>
    </div>
  );
}

