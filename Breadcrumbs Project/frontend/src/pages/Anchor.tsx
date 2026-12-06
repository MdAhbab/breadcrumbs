import { AbsenceProof } from '../components/AbsenceProof';
import { EpochTimeline } from '../components/EpochTimeline';
import { Result } from '../components/states';
import { api, type AnchorGroup, type AnchorState, type Epoch } from '../lib/api';
import { useLang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { useApi } from '../lib/useApi';
import '../components/mechanisms.css';

/**
 * Tamper check page: RSA accumulator epoch timeline, VDF time-delay beacons,
 * and Bezout non-membership proof lookup for consortium and regulator roles.
 */
export default function Anchor() {
  const { role } = useSession();
  const { tr } = useLang();
  const world = useApi(
    () => Promise.all([api.anchorState(), api.epochs(), api.anchorGroup()]) as
      Promise<[AnchorState, Epoch[], AnchorGroup]>,
    [],
  );

  return (
    <div className="tamper">
      <header className="tamper__head">
        <h1>{tr('Tamper check', 'ট্যাম্পার যাচাই')}</h1>
        <p className="lead tamper__lede">
          {tr(
            'A single constant-size cryptographic accumulator covers every document and closed month on the ledger.',
            'একটি একক ক্রিপ্টোগ্রাফিক ফিঙ্গারপ্রিন্ট লেজারের প্রতিটি নথি ও সিলকৃত মাসকে সুরক্ষিত রাখে।',
          )}
        </p>
      </header>

      <Result query={world} pendingLabel={tr('Loading tamper check state', 'ট্যাম্পার যাচাই তথ্য লোড হচ্ছে')}>
        {([state, epochs, group]) => (
          <>
            <EpochTimeline
              state={state}
              epochs={epochs}
              group={group}
              canPublish={role?.id === 'consortium'}
              onPublished={world.reload}
            />

            <section className="tamper__section">
              <h2 className="tamper__h2">
                {tr('Prove a document was never filed (non-membership)', 'নথি কখনোই জমা হয়নি প্রমাণ করুন (নন-মেম্বারশিপ)')}
              </h2>
              <AbsenceProof />
            </section>
          </>
        )}
      </Result>
    </div>
  );
}

