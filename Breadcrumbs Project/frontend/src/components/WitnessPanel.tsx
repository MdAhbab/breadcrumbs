import { ShieldCheck, ShieldOff, ShieldQuestion } from 'lucide-react';

import {
  CHECK_CODES, shortMsp,
  type CheckCode, type WitnessRequirement,
} from '../lib/api';
import { dateTime } from '../lib/format';
import { useLang } from '../lib/i18n';
import { ReviewedMark } from './ReviewSignoff';
import { Tech } from './Tech';
import { Seal } from './ui';
import './mechanisms.css';

const CHECK_CODES_BN: Record<CheckCode, { label: string; note: string }> = {
  format_only: {
    label: 'শুধুমাত্র ফরম্যাট যাচাই',
    note: 'কাউন্টার-স্বাক্ষরকারী কেবল ফাইল ও কলামের গঠন দেখেছে; কোনো সংখ্যা বা টাকার হিসাব যাচাই করেনি।',
  },
  sample_row_recompute: {
    label: 'নমুনা সারি পুনর্গণনা',
    note: 'কাউন্টার-স্বাক্ষরকারী নমুনা সারিগুলো যোগ করে মোট হিসাবের সাথে মিলিয়ে দেখেছে।',
  },
  source_system_readback: {
    label: 'মূল সিস্টেম মিলিয়ে দেখা',
    note: 'কাউন্টার-স্বাক্ষরকারী কারখানার নিজস্ব পে-রোল সিস্টেম থেকে একই সংখ্যা যাচাই করেছে।',
  },
  physical_presence: {
    label: 'সরেজমিন উপস্থিতি',
    note: 'নথিটি তৈরির সময় কাউন্টার-স্বাক্ষরকারী কারখানায় সশরীরে উপস্থিত ছিলেন।',
  },
};

/**
 * Displays witness assignment and attestation depth for one record.
 *
 * Keeps distinct states separated: rule not active, record predates the rule,
 * record not sampled in its governing round, or assigned witnesses with their
 * check_code evidentiary depth (1-4) and any format_only or missing warnings.
 */
export function WitnessPanel({
  req,
  reviewCount = 0,
  witnessedUnderRound = null,
}: {
  req: WitnessRequirement;
  /** Confirmations of review standing against this document (off-chain). */
  reviewCount?: number;
  /** Immutable seed round ID recorded on the ledger when this record was committed. */
  witnessedUnderRound?: string | null;
}) {
  const { lang, tr } = useLang();
  const recordedRound = witnessedUnderRound
    ?? (req as WitnessRequirement & { witnessed_under_round?: string | null }).witnessed_under_round
    ?? null;
  const governingRound = recordedRound ?? req.round_id ?? null;
  const roundRotated = Boolean(recordedRound && req.round_id && recordedRound !== req.round_id);

  if (!req.in_force) {
    return (
      <section className="wit wit--off">
        <header className="wit__head">
          <ShieldOff size={16} />
          <div>
            <p className="wit__title">
              {tr('No counter-signature needed', 'কোনো কাউন্টার-স্বাক্ষরের প্রয়োজন নেই')}
            </p>
            <p className="small wit__sub">
              {tr(
                'Counter-signing is not active on this channel, so nothing is missing.',
                'এই চ্যানেলে কাউন্টার-স্বাক্ষরের নিয়ম চালু নেই, তাই কিছু বাদ পড়েনি।',
              )}
              <Tech> {req.reason}</Tech>
            </p>
          </div>
        </header>
        <AlsoReviewed n={reviewCount} />
      </section>
    );
  }

  if (req.predates_rule) {
    return (
      <section className="wit wit--none">
        <header className="wit__head">
          <ShieldQuestion size={16} />
          <div>
            <p className="wit__title">
              {tr('Filed before counter-signing started', 'কাউন্টার-স্বাক্ষর নিয়ম চালুর আগে প্রকাশিত')}
            </p>
            <p className="small wit__sub">
              {tr(
                'No counter-signature was required at filing time, so nothing is missing.',
                'প্রকাশের সময় কোনো কাউন্টার-স্বাক্ষর বাধ্যতামূলক ছিল না, তাই কিছু বাদ পড়েনি।',
              )}
              <Tech>
                {' '}
                {tr('Filed', 'প্রকাশিত')} {dateTime(req.committed_at ?? '')}.{' '}
                {tr('Round', 'রাউন্ড')} {req.round_id} {tr('opened', 'শুরু হয়েছে')}{' '}
                {dateTime(req.round_opened_at ?? '')}.
              </Tech>
            </p>
          </div>
        </header>
        <AlsoReviewed n={reviewCount} />
      </section>
    );
  }

  if (!req.required) {
    return (
      <section className="wit wit--none">
        <header className="wit__head">
          <ShieldQuestion size={16} />
          <div>
            <p className="wit__title">
              {tr('Not picked for counter-signing', 'কাউন্টার-স্বাক্ষরের জন্য নির্বাচিত নয়')}
            </p>
            <p className="small wit__sub">
              {tr(
                'Routine records are randomly sampled under the shared seed, so nothing is missing.',
                'নিয়মিত নথিগুলো শেয়ার্ড সিডের মাধ্যমে দৈবচয়নে বাছাই করা হয়, তাই কিছু বাদ পড়েনি।',
              )}
              {governingRound && (
                <Tech>
                  {' '}
                  {tr(`Witnessed under round ${governingRound}.`, `সিড রাউন্ড ${governingRound}-এর অধীনে যাচাইকৃত।`)}
                </Tech>
              )}
            </p>
          </div>
        </header>
        <AlsoReviewed n={reviewCount} />
      </section>
    );
  }

  const signed = new Set(req.attestations.map((a) => a.witness_msp));
  const outstanding = req.witnesses.filter((w) => !signed.has(w));
  const hasFormatOnly = req.attestations.some((a) => a.check_code === 'format_only');

  return (
    <section className={`wit ${outstanding.length || hasFormatOnly ? 'wit--short' : 'wit--ok'}`}>
      <header className="wit__head">
        <ShieldCheck size={16} />
        <div>
          <p className="wit__title">
            {outstanding.length
              ? tr(
                `${req.attestations.length} of ${req.witnesses.length} assigned organisations counter-signed`,
                `নির্ধারিত ${req.witnesses.length}টির মধ্যে ${req.attestations.length}টি প্রতিষ্ঠান কাউন্টার-স্বাক্ষর করেছে`,
              )
              : tr(
                `Counter-signed by ${req.witnesses.length} ${req.witnesses.length === 1 ? 'organisation' : 'organisations'}`,
                `${req.witnesses.length}টি প্রতিষ্ঠান দ্বারা কাউন্টার-স্বাক্ষরিত`,
              )}
          </p>
          <p className="small wit__sub">
            {tr(
              `Assigned randomly from ${req.pool_size ?? req.witnesses.length} peers, never chosen by the factory.`,
              `${req.pool_size ?? req.witnesses.length}টি সদস্যের মধ্য থেকে দৈবচয়নে নির্ধারিত; কারখানা বেছে নেয়নি।`,
            )}
            {governingRound && (
              <Tech>
                {' '}
                {roundRotated
                  ? tr(
                    `Governing round ${recordedRound} (active round is now ${req.round_id}).`,
                    `নির্ধারিত সিড রাউন্ড ${recordedRound} (বর্তমান সক্রিয় রাউন্ড ${req.round_id})।`,
                  )
                  : tr(`Round ${governingRound}.`, `সিড রাউন্ড ${governingRound}।`)}
              </Tech>
            )}
          </p>
        </div>
      </header>

      <ul className="wit__list">
        {req.witnesses.map((msp) => {
          const att = req.attestations.find((a) => a.witness_msp === msp);
          const code = att ? CHECK_CODES[att.check_code] : null;
          const codeBn = att ? CHECK_CODES_BN[att.check_code] : null;
          return (
            <li key={msp} className={`wit__row ${att ? '' : 'is-missing'}`}>
              <div className="wit__who">
                <span className="wit__msp">{shortMsp(msp)}</span>
                {att ? (
                  <span className="small wit__when">{dateTime(att.attested_at)}</span>
                ) : (
                  <span className="small wit__when">{tr('not signed', 'স্বাক্ষরিত নয়')}</span>
                )}
              </div>

              {att && code ? (
                <div className="wit__claim">
                  <span className="wit__code">
                    {lang === 'bn' && codeBn ? codeBn.label : code.label}
                  </span>
                  <span
                    className="wit__weight"
                    aria-label={tr(
                      `Evidence strength: ${code.weight} of 4`,
                      `প্রমাণের গভীরতা: ৪-এর মধ্যে ${code.weight}`,
                    )}
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <span key={n} className={n <= code.weight ? 'is-on' : ''} />
                    ))}
                  </span>
                  <span className="small wit__note">
                    {lang === 'bn' && codeBn ? codeBn.note : code.note}
                  </span>
                </div>
              ) : (
                <Seal tone="broken">{tr('Did not sign', 'স্বাক্ষর করেননি')}</Seal>
              )}
            </li>
          );
        })}
      </ul>

      {hasFormatOnly && (
        <p className="small wit__warn">
          {tr(
            'Weak check depth (format_only): the counter-signer verified file layout and column names only, not whether any wage or compliance figures are accurate.',
            'দুর্বল যাচাই স্তর (format_only): কাউন্টার-স্বাক্ষরকারী কেবল ফাইলের ফরম্যাট ও কলাম দেখেছে, বেতন বা সংখ্যার সত্যতা যাচাই করেনি।',
          )}
        </p>
      )}

      {outstanding.length > 0 && (
        <p className="small wit__warn">
          {tr(
            `${outstanding.map(shortMsp).join(', ')} did not counter-sign. The document stays published with weaker evidence.`,
            `${outstanding.map(shortMsp).join(', ')} কাউন্টার-স্বাক্ষর করেনি। নথিটি প্রকাশিত থাকলেও প্রমাণ তুলনামূলক দুর্বল।`,
          )}
        </p>
      )}

      <AlsoReviewed n={reviewCount} />
    </section>
  );
}

/** Off-chain review confirmations listed separately from on-chain witness signatures. */
function AlsoReviewed({ n }: { n: number }) {
  const { tr } = useLang();
  if (n === 0) return null;
  return (
    <p className="small wit__also">
      <ReviewedMark n={n} />{' '}
      {tr(
        'signed later by readers. Listed under the document above.',
        'পরবর্তীতে পাঠক বা অডিটর কর্তৃক স্বাক্ষরিত। নথির নিচে তালিকাভুক্ত আছে।',
      )}
    </p>
  );
}
