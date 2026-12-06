import { ArrowUpRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { api, type Block, type Channel } from '../lib/api';
import { useDetail } from '../lib/detail';
import { commas, shortHash } from '../lib/format';
import { useLang } from '../lib/i18n';
import { DUR } from '../lib/motion';
import { useApi } from '../lib/useApi';
import { useReducedMotion } from '../lib/useMotionPref';
import { Tech } from './Tech';
import { Modal, ModalHead } from './ui';
import './chainstatus.css';

const DOC_CHANNEL = 'documents-apex-primark';
const POLL_MS = 10_000;

/**
 * The state of the chain, as a control.
 *
 * A row of ticks accumulating toward the head (one per block, brightest at the
 * newest end) under a single word for whether the chain still checks out.
 *
 * "Ledger height 1,247" is a true statement that answers no question a buyer,
 * an auditor or a factory manager has. What they want to know is whether the
 * ledger is sound, so that is what it says; the height is behind the detail
 * switch, where the person who needs it will look for it.
 *
 * The height is the real height, polled from `/api/ledger/channels`, and the
 * weave-in pulse fires only when it genuinely changes. It used to increment on
 * a timer with a random interval, which made the one element in the product
 * that claimed to be live the one element that was purely decorative, and it
 * would have kept counting merrily upward with the API switched off.
 */
export function ChainStatus({ variant = 'nav' }: { variant?: 'nav' | 'bar' }) {
  const reduced = useReducedMotion();
  const { technical } = useDetail();
  const { tr } = useLang();
  const [open, setOpen] = useState(false);
  const [pulse, setPulse] = useState(false);
  const [tick, setTick] = useState(0);
  const previous = useRef<number | null>(null);

  const chain = useApi(() => api.channels(), [tick]);
  const blocks = useApi(
    () => (open ? api.blocks(DOC_CHANNEL, 9) : Promise.resolve([] as Block[])),
    [open, tick],
  );

  // Poll rather than simulate. Nothing here invents a block.
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), POLL_MS);
    return () => window.clearInterval(id);
  }, []);

  const documents: Channel | undefined =
    chain.data?.find((c) => c.channel === DOC_CHANNEL) ?? chain.data?.[0];
  const height = documents?.height ?? null;
  const verified = chain.data?.every((c) => c.integrity_ok) ?? false;

  useEffect(() => {
    if (height === null) return;
    if (previous.current !== null && height > previous.current && !reduced) {
      setPulse(true);
      const id = window.setTimeout(() => setPulse(false), DUR.weave * 1000);
      previous.current = height;
      return () => window.clearTimeout(id);
    }
    previous.current = height;
  }, [height, reduced]);

  const ticks = variant === 'nav' ? 30 : 12;
  const unreachable = chain.error !== null;
  const shown = height === null ? tr('unknown', 'অজানা') : commas(height);

  // Plain: the answer. Technical: the measurement behind it.
  const label = technical
    ? (variant === 'nav' ? tr('Ledger height', 'লেজার ব্লক সংখ্যা') : tr('Height', 'ব্লক'))
    : tr('Ledger', 'লেজার');
  const value = technical
    ? shown
    : unreachable
      ? tr('Offline', 'অফলাইন')
      : height === null
        ? tr('Checking', 'যাচাই হচ্ছে')
        : verified
          ? tr('Verified', 'যাচাইকৃত')
          : tr('Check failed', 'যাচাই ব্যর্থ');

  return (
    <>
      <button
        type="button"
        className={`chainstat chainstat--${variant} ${pulse ? 'is-pulse' : ''} ${
          unreachable ? 'is-down' : ''
        }`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={
          unreachable
            ? tr(
                'The ledger is not answering. Show details.',
                'লেজার সাড়া দিচ্ছে না। বিস্তারিত দেখুন।',
              )
            : tr(
                `Ledger ${verified ? 'verified' : 'not verified'}, ${shown} blocks. Show recent entries.`,
                `লেজার ${verified ? 'যাচাইকৃত' : 'অযাচাইকৃত'}, ${shown}টি ব্লক। সাম্প্রতিক এন্ট্রি দেখুন।`,
              )
        }
      >
        <span className="chainstat__meta">
          <span className="stamp-type chainstat__label">{label}</span>
          <span
            className={`chainstat__dot ${verified ? '' : 'is-off'}`}
            aria-hidden="true"
          />
        </span>

        <span className={`chainstat__height ${technical ? 'mono' : 'chainstat__height--word'}`}>
          <span aria-live="polite">{value}</span>
        </span>

        <span className="chainstat__edge" aria-hidden="true">
          {Array.from({ length: ticks }, (_, i) => (
            <span
              key={i}
              className="chainstat__tick"
              style={{
                // Denser and brighter toward the head: the newest cloth.
                opacity: 0.16 + (i / (ticks - 1)) * 0.78,
                transform: `scaleY(${i % 7 === 0 ? 2.4 : i % 3 === 0 ? 1.7 : 1})`,
              }}
            />
          ))}
        </span>
      </button>

      {open && (
        <Modal label={tr('Recent blocks', 'সাম্প্রতিক ব্লকসমূহ')} onClose={() => setOpen(false)}>
          <ModalHead
            eyebrow={
              unreachable
                ? tr('the API is not answering', 'API সাড়া দিচ্ছে না')
                : technical
                  ? tr(
                      `height ${shown} · chain ${verified ? 'verified' : 'NOT verified'}`,
                      `ব্লক ${shown} · চেইন ${verified ? 'যাচাইকৃত' : 'যাচাই ব্যর্থ'}`,
                    )
                  : tr(
                      `${verified ? 'Every entry checks out' : 'An entry did not check out'} · ${shown} in total`,
                      `${verified ? 'প্রতিটি এন্ট্রি সঠিক আছে' : 'একটি এন্ট্রিতে অমিল পাওয়া গেছে'} · মোট ${shown}টি`,
                    )
            }
            title={tr('What was written recently', 'সাম্প্রতিক লেজার এন্ট্রি')}
            onClose={() => setOpen(false)}
          />
          <div className="modal__body">
            {unreachable ? (
              <p className="chainstat__note">{chain.error?.message}</p>
            ) : blocks.data && blocks.data.length > 0 ? (
              <ul className="chainstat__list">
                {blocks.data.map((b) => {
                  const tx = b.transactions[0];
                  return (
                    <li key={b.number} className="chainstat__row">
                      <span className="mono chainstat__num">#{commas(b.number)}</span>
                      <span className="chainstat__cc">
                        {tx
                          ? (technical ? tx.chaincode : tx.function.replace(/_/g, ' '))
                          : tr('setup', 'সেটআপ')}
                      </span>
                      <span className={`chainstat__flag ${!tx || tx.valid ? 'ok' : 'bad'}`}>
                        {!tx || tx.valid ? tr('valid', 'সঠিক') : tr('invalid', 'অবৈধ')}
                      </span>
                      <Tech><span className="mono chainstat__hash">{shortHash(b.block_hash)}</span></Tech>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="chainstat__note">{tr('Loading...', 'লোড হচ্ছে...')}</p>
            )}
          </div>
          <footer className="modal__foot">
            <span className="small chainstat__note">
              {verified
                ? tr(
                    'Every entry was re-checked. Nothing was altered.',
                    'প্রতিটি এন্ট্রি পুনরায় যাচাই করা হয়েছে। কোনো তথ্য পরিবর্তিত হয়নি।',
                  )
                : tr(
                    'The re-check failed. Something may have been altered.',
                    'পুনঃযাচাই ব্যর্থ হয়েছে। কোনো তথ্য পরিবর্তিত হয়ে থাকতে পারে।',
                  )}
            </span>
            <Link to="/ledger" className="btn btn--primary btn--sm" onClick={() => setOpen(false)}>
              {tr('Open the transaction history', 'লেনদেন ইতিহাস খুলুন')} <ArrowUpRight size={14} />
            </Link>
          </footer>
        </Modal>
      )}
    </>
  );
}
