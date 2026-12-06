import { Clock, Layers } from 'lucide-react';
import { useState } from 'react';

import { ApiError, api, type AnchorGroup, type AnchorState, type Epoch } from '../lib/api';
import { commas, dateTime, shortHash } from '../lib/format';
import { useLang } from '../lib/i18n';
import { Failed } from './states';
import { Plain, Tech } from './Tech';
import { Seal } from './ui';
import './mechanisms.css';

/**
 * RSA accumulator epoch timeline with Wesolowski VDF delay beacon verification
 * and consortium beacon publishing control.
 */
export function EpochTimeline({
  state,
  epochs,
  group,
  canPublish = false,
  onPublished,
}: {
  state: AnchorState;
  epochs: Epoch[];
  group: AnchorGroup;
  canPublish?: boolean;
  onPublished?: () => void;
}) {
  const { tr } = useLang();
  const [busy, setBusy] = useState<number | null>(null);
  const [failure, setFailure] = useState<ApiError | null>(null);

  const publish = async (epoch: number, iterations: number) => {
    setBusy(epoch);
    setFailure(null);
    try {
      await api.publishBeacon(epoch, iterations);
      onPublished?.();
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('The VDF beacon was refused.', 'VDF টাইম বীকন সংরক্ষণ ব্যর্থ হয়েছে।')),
      );
    } finally {
      setBusy(null);
    }
  };

  if (!state.installed) {
    return (
      <section className="epochs epochs--off">
        <p className="epochs__title">
          {tr('The tamper accumulator is not initialized yet', 'ট্যাম্পার অ্যাকিউমুলেটর এখনও চালু হয়নি')}
        </p>
        <p className="small">
          {state.reason ?? tr('No accumulator group is active on this channel yet.', 'এই চ্যানেলে এখনও কোনো অ্যাঙ্কর গ্রুপ সক্রিয় নেই।')}
        </p>
      </section>
    );
  }

  const minimum = state.minimum_iterations ?? 0;

  return (
    <section className="epochs">
      <div className="epochs__state">
        <div className="epochs__figure">
          <span className="epochs__n">{commas(state.epoch ?? 0)}</span>
          <span className="stamp-type">{tr('accumulator epochs', 'অ্যাঙ্কর এপোক')}</span>
        </div>
        <div className="epochs__figure">
          <span className="epochs__n">{commas(state.size ?? 0)}</span>
          <span className="stamp-type">{tr('documents & seals covered', 'সুরক্ষিত নথি ও মাসিক সিল')}</span>
        </div>
        <Tech>
          <div className="epochs__figure">
            <span className="epochs__n">{group.params?.modulus_bits ?? tr('not set', 'নির্ধারিত নয়')}</span>
            <span className="stamp-type">{tr('bit RSA modulus', 'বিট RSA মডুলাস')}</span>
          </div>
        </Tech>
      </div>

      <Tech>
        <div className="epochs__value">
          <span className="stamp-type">{tr('Accumulator digest', 'অ্যাকিউমুলেটর ফিঙ্গারপ্রিন্ট')}</span>
          <span className="mono">{shortHash(state.value_hex ?? '')}</span>
        </div>
        {group.transcript && (
          <p className="small epochs__dealer">
            {tr(
              `Initialized by ${group.transcript.dealer} with entropy from ${group.transcript.contributors.join(', ')}. Independent ledger and index checks protect against trapdoor forgery.`,
              `ইনিশিয়ালাইজার: ${group.transcript.dealer} (অংশগ্রহণকারী: ${group.transcript.contributors.join(', ')})। স্বতন্ত্র লেজার ও ইনডেক্স যাচাই অতিরিক্ত সুরক্ষা দেয়।`,
            )}
          </p>
        )}
      </Tech>

      {failure && <Failed error={failure} />}

      <ol className="etl">
        {[...epochs].reverse().map((e) => {
          const short = e.beacon !== undefined && e.beacon.iterations < minimum;
          return (
            <li key={e.epoch} className={`etl__item ${short ? 'is-short' : ''}`}>
              <span className="etl__dot" aria-hidden="true" />
              <div className="etl__body">
                <div className="etl__head">
                  <span className="etl__epoch">
                    {tr(`Epoch ${commas(e.epoch)}`, `এপোক ${commas(e.epoch)}`)}
                  </span>
                  <span className="small etl__when">{dateTime(e.sealed_at)}</span>
                </div>

                <div className="etl__figs">
                  <span className="small">
                    <Layers size={12} /> {commas(e.element_count)} {tr('added', 'যুক্ত')}
                  </span>
                  <span className="small">
                    {commas(e.size)} {tr('covered in total', 'মোট অন্তর্ভুক্ত')}
                  </span>
                  <Tech>
                    <span className="mono etl__val">{shortHash(e.accumulator_hex)}</span>
                  </Tech>
                </div>

                {e.beacon ? (
                  <div className={`etl__beacon ${short ? 'is-short' : ''}`}>
                    <Clock size={12} />
                    <Tech>
                      <span className="mono">{commas(e.beacon.iterations)}</span>
                      <span className="small">{tr('sequential squarings', 'ধারাবাহিক স্কোয়ারিং')}</span>
                    </Tech>
                    <Plain>
                      <span className="small">
                        {tr('VDF delay beacon verified before this epoch', 'এই এপোকের আগে VDF সময় প্রমাণ যাচাইকৃত')}
                      </span>
                    </Plain>
                    {short ? (
                      <Seal tone="broken">{tr('below policy floor', 'সীমার নিচে')}</Seal>
                    ) : (
                      <Seal tone="sealed">{tr('Checked', 'যাচাইকৃত')}</Seal>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="etl__beacon is-absent">
                      <Clock size={12} />
                      <span className="small">
                        {tr('VDF delay beacon not attached yet', 'VDF সময় প্রমাণ এখনও যুক্ত হয়নি')}
                      </span>
                    </div>
                    {canPublish && minimum > 0 && (
                      <div className="etl__publish">
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          disabled={busy !== null}
                          onClick={() => void publish(e.epoch, minimum)}
                        >
                          {busy === e.epoch
                            ? tr('Computing VDF proof…', 'VDF প্রমাণ তৈরি হচ্ছে…')
                            : tr('Attach VDF delay beacon', 'VDF সময় প্রমাণ যুক্ত করুন')}
                        </button>
                        <p className="small">
                          {tr('Takes a few seconds.', 'কয়েক সেকেন্ড সময় নেবে।')}
                          <Tech> {commas(minimum)} {tr('sequential squarings.', 'ধারাবাহিক স্কোয়ারিং।')}</Tech>
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

