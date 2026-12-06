import {
  CheckCircle2, Database, Download, Lock, RefreshCw, ShieldAlert, ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';

import { Empty, Failed, Result } from '../components/states';
import { Tech } from '../components/Tech';
import { Disclosure, HashChip, PageHead, Seal } from '../components/ui';
import {
  ApiError,
  api,
  shortMsp,
  type EnterpriseArchitecture,
  type EnterpriseReadiness,
  type EnterpriseSyncSlice,
  type RoleId,
} from '../lib/api';
import { commas, dateTime, period as periodName } from '../lib/format';
import { recordLabelLocalized, useLang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { useApi } from '../lib/useApi';
import './enterprise.css';

const PAGE_SIZE = 25;

const ROLE_BADGE_BN: Record<RoleId, string> = {
  factory: 'কারখানা (Factory)',
  buyer: 'ক্রেতা ব্র্যান্ড (Buyer)',
  auditor: 'স্বতন্ত্র অডিটর (Auditor)',
  consortium: 'বিজিএমইএ কনসোর্টিয়াম (BGMEA)',
  regulator: 'সরকারি নিয়ন্ত্রক (Regulator)',
};

const KIND_LABEL: Record<string, { en: string; bn: string }> = {
  commitment: { en: 'Commitment', bn: 'কমিটমেন্ট' },
  seal: { en: 'Period Seal', bn: 'মাসিক সিল' },
  grant: { en: 'Field Grant', bn: 'ফিল্ড অনুমতি' },
  receipt: { en: 'Receipt', bn: 'যাচাই রিসিট' },
  request: { en: 'Request', bn: 'অনুরোধ' },
  attestation: { en: 'Attestation', bn: 'প্রত্যয়ন' },
  witness: { en: 'Witness', bn: 'সাক্ষী স্বাক্ষর' },
  epoch: { en: 'Anchor Epoch', bn: 'অ্যাঙ্কর এপোক' },
  governance: { en: 'Governance', bn: 'গভর্ন্যান্স' },
  model: { en: 'AI Gate', bn: 'AI মডেল গেট' },
  member: { en: 'Member', bn: 'সদস্য' },
};

export default function EnterpriseSync() {
  const { role } = useSession();
  const { lang, tr } = useLang();

  const [cursor, setCursor] = useState(0);
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [focusedRole, setFocusedRole] = useState<RoleId | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<ApiError | null>(null);
  const [exportedDigest, setExportedDigest] = useState<{
    sha256: string;
    count: number;
    filename: string;
  } | null>(null);

  const overview = useApi(
    () => Promise.all([
      api.enterpriseArchitecture(),
      api.enterpriseReadiness(),
    ]) as Promise<[EnterpriseArchitecture, EnterpriseReadiness]>,
    [],
  );

  const sliceQuery = useApi(
    () => api.enterpriseSyncSlice(cursor, PAGE_SIZE),
    [cursor],
  );

  const canReadAudit = role?.id !== 'buyer';
  const auditQuery = useApi(
    () => (canReadAudit ? api.enterpriseAuditLog(50) : Promise.resolve(null)),
    [canReadAudit],
  );

  const downloadPassport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const passport = await api.enterpriseSyncExport();
      const digest = (
        passport.bundle_sha256
        ?? passport.sha256_digest
        ?? passport.digest_sha256
        ?? passport.passport_sha256
        ?? ''
      );
      const stamp = new Date().toISOString().slice(0, 10);
      const filename = `breadcrumbs-sync-passport-${role?.id ?? 'stakeholder'}-${stamp}.json`;
      const blob = new Blob([JSON.stringify(passport, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      const itemsArr = Array.isArray(passport.items) ? passport.items.length : 0;
      setExportedDigest({
        sha256: digest,
        count: typeof passport.item_count === 'number' ? passport.item_count : itemsArr,
        filename,
      });
      if (canReadAudit) auditQuery.reload();
    } catch (err) {
      setExportError(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('Could not export sync passport.', 'সিঙ্ক পাসপোর্ট ডাউনলোড করা যায়নি।')),
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="ent">
      <PageHead
        eyebrow={role?.org ?? 'Enterprise Hybrid Sync'}
        title={tr('Stakeholder sync', 'স্টেকহোল্ডার সিঙ্ক')}
        lede={tr(
          'Private rows stay inside the factory vault. Each stakeholder syncs only its authorized cryptographic slice.',
          'মূল তথ্য কারখানার প্রাইভেট ভল্টে সুরক্ষিত থাকে। প্রতিটি স্টেকহোল্ডার কেবল তার অনুমোদিত অংশ সিঙ্ক করে।',
        )}
        aside={(
          <button
            type="button"
            id="download-sync-passport-top"
            className="btn btn--primary btn--md"
            disabled={exporting}
            onClick={() => void downloadPassport()}
          >
            <Download size={15} />
            {exporting
              ? tr('Preparing passport…', 'পাসপোর্ট তৈরি হচ্ছে…')
              : tr('Download signed sync passport (.json)', 'সিঙ্ক পাসপোর্ট ডাউনলোড (.json)')}
          </button>
        )}
      />

      {exportError && (
        <div className="ent__alert">
          <Failed error={exportError} />
        </div>
      )}

      {exportedDigest && (
        <div className="ent__exported" role="status">
          <CheckCircle2 size={16} />
          <div className="ent__exported-body">
            <p className="ent__exported-title">
              {tr(
                `Downloaded ${exportedDigest.filename} (${commas(exportedDigest.count)} authorized items).`,
                `${exportedDigest.filename} ডাউনলোড সম্পন্ন (${commas(exportedDigest.count)}টি অনুমোদিত এন্ট্রি)।`,
              )}
            </p>
            {exportedDigest.sha256 && (
              <p className="small ent__exported-sub">
                <span>{tr('Bundle SHA-256:', 'বান্ডেল SHA-256:')}</span>{' '}
                <HashChip value={exportedDigest.sha256} />
              </p>
            )}
          </div>
        </div>
      )}

      <Result query={overview} pendingLabel={tr('Loading enterprise architecture', 'আর্কিটেকচার লোড হচ্ছে')}>
        {([arch, readiness]) => {
          const activeMatrixRole = focusedRole ?? role?.id ?? 'factory';
          const focusedRow = arch.stakeholder_matrix.find((m) => m.role === activeMatrixRole)
            ?? arch.stakeholder_matrix[0];

          return (
            <>
              {/* -- Section A: Compliance & DPP Readiness Banner ----------- */}
              <section className="ent__readiness grain" aria-label={tr('Compliance and DPP readiness', 'কমপ্লায়েন্স ও DPP প্রস্তুতি')}>
                <div className="ent__rtop">
                  <div>
                    <p className="stamp-type ent__reyebrow">
                      {tr(
                        'EU Digital Product Passport & LEED Operational Readiness',
                        'EU ডিজিটাল প্রোডাক্ট পাসপোর্ট ও LEED প্রস্তুতি সূচক',
                      )}
                    </p>
                    <h2 className="ent__rtitle">
                      {readiness.readiness_score_pct !== null
                        ? `${readiness.readiness_score_pct}% ${tr('Compliance Readiness', 'কমপ্লায়েন্স প্রস্তুতি')}`
                        : tr('Live Compliance Readiness', 'লাইভ কমপ্লায়েন্স প্রস্তুতি')}
                    </h2>
                  </div>
                  <Seal tone={readiness.ledger_integrity_ok ? 'sealed' : 'broken'} dark>
                    {readiness.ledger_integrity_ok
                      ? tr('Ledger & Audit Intact', 'লেজার ও অডিট অক্ষত')
                      : tr('Attention Needed', 'যাচাই প্রয়োজন')}
                  </Seal>
                </div>

                <div className="ent__rmetrics">
                  <div className="ent__rmetric">
                    <span className="ent__rnum">
                      {readiness.sealed_periods !== null && readiness.total_periods !== null
                        ? `${commas(readiness.sealed_periods)}/${commas(readiness.total_periods)}`
                        : '0/0'}
                    </span>
                    <span className="small ent__rlabel">
                      {tr('Months sealed', 'সিলকৃত মাস')}
                      {readiness.sealing_rate_pct !== null && ` (${readiness.sealing_rate_pct}%)`}
                    </span>
                  </div>

                  <div className="ent__rmetric">
                    <span className="ent__rnum">
                      {readiness.witnessed_records !== null
                        ? commas(readiness.witnessed_records)
                        : '0'}
                    </span>
                    <span className="small ent__rlabel">
                      {tr('Witnessed records', 'সাক্ষী-স্বাক্ষরিত নথি')}
                      {readiness.witness_rate_pct !== null && ` (${readiness.witness_rate_pct}%)`}
                    </span>
                  </div>

                  <div className="ent__rmetric">
                    <span className="ent__rnum">
                      {commas(readiness.supported_schemas.length)}
                    </span>
                    <span className="small ent__rlabel">
                      {tr('Active factory schemas', 'সক্রিয় রেজিস্টার স্কিমা')}
                    </span>
                  </div>

                  <div className="ent__rmetric">
                    <span className="ent__rnum">
                      {readiness.detector_ready ? '18 KB' : tr('Off', 'বন্ধ')}
                    </span>
                    <span className="small ent__rlabel">
                      {tr('CPU anomaly triage (~1 ms)', 'CPU অ্যানোমালি স্ক্রিনিং (~1 ms)')}
                    </span>
                  </div>
                </div>

                {readiness.checklist.length > 0 && (
                  <div className="ent__rchecks">
                    <Disclosure
                      dark
                      summary={tr(
                        `View ${readiness.checklist.length} compliance & EU DPP controls`,
                        `${readiness.checklist.length}টি কমপ্লায়েন্স ও EU DPP নিয়ন্ত্রণ দেখুন`,
                      )}
                    >
                      <ul className="ent__checklist">
                        {readiness.checklist.map((item) => (
                          <li key={item.id} className="ent__checkitem">
                            <div className="ent__checkmain">
                              <p className="ent__checktitle">{item.label}</p>
                              {item.control && (
                                <p className="small ent__checkctrl">{item.control}</p>
                              )}
                              <p className="small ent__checkdetail">{item.detail}</p>
                            </div>
                            <Seal
                              dark
                              tone={
                                item.status === 'ready'
                                  ? 'sealed'
                                  : item.status === 'partial'
                                    ? 'pending'
                                    : 'broken'
                              }
                            >
                              {item.status === 'ready'
                                ? tr('Ready', 'প্রস্তুত')
                                : item.status === 'partial'
                                  ? tr('Partial', 'আংশিক')
                                  : tr('Action needed', 'পদক্ষেপ নিন')}
                            </Seal>
                          </li>
                        ))}
                      </ul>
                    </Disclosure>
                  </div>
                )}
              </section>

              {/* -- Section B: Vault vs Blockchain Split ------------------ */}
              <section className="ent__section">
                <div className="ent__sechead">
                  <div>
                    <p className="stamp-type ent__eyebrow">
                      {tr('Hybrid Data Sovereignty', 'হাইব্রিড ডেটা সার্বভৌমত্ব')}
                    </p>
                    <h2 className="ent__h2">
                      {tr(
                        'Centralized Factory Vault vs. Permissioned Blockchain',
                        'কারখানার প্রাইভেট ভল্ট বনাম পারমিশনড ব্লকচেইন',
                      )}
                    </h2>
                  </div>
                </div>

                <div className="ent__planes">
                  <article className="ent__plane ent__plane--vault">
                    <header className="ent__planehead">
                      <div className="ent__planetitle">
                        <Lock size={16} />
                        <h3>{arch.centralized_plane.name}</h3>
                      </div>
                      <Seal tone="sealed">
                        {arch.centralized_plane.erasable_for_privacy
                          ? tr('Private & Erasable', 'গোপনীয় ও মুছে ফেলাযোগ্য')
                          : tr('Private', 'গোপনীয়')}
                      </Seal>
                    </header>

                    <p className="small ent__planemeta">
                      {arch.centralized_plane.storage_engine} ·{' '}
                      {arch.centralized_plane.encryption_at_rest
                        ? tr('AES-Fernet encrypted at rest', 'AES-Fernet এনক্রিপ্টেড')
                        : tr('On-prem LAN store (AES-Fernet key ready)', 'অন-প্রেমিসেস স্টোর (AES-Fernet প্রস্তুত)')}
                    </p>

                    <ul className="ent__inv">
                      {arch.centralized_plane.stored_entities.map((item) => (
                        <li key={item.location} className="ent__invrow">
                          <div className="ent__invbody">
                            <p className="ent__inventity">
                              {item.entity}
                              <Tech>
                                <span className="mono small dim"> · {item.location}</span>
                              </Tech>
                            </p>
                            <p className="small ent__invwhy">{item.reason}</p>
                          </div>
                          <span className="ent__invcount mono">{commas(item.count)}</span>
                        </li>
                      ))}
                    </ul>
                  </article>

                  <article className="ent__plane ent__plane--chain">
                    <header className="ent__planehead">
                      <div className="ent__planetitle">
                        <Database size={16} />
                        <h3>{arch.decentralized_plane.name}</h3>
                      </div>
                      <Seal tone="sealed">
                        {tr('Immutable Proof', 'অপরিবর্তনীয় প্রমাণ')}
                      </Seal>
                    </header>

                    <p className="small ent__planemeta">
                      {arch.decentralized_plane.consensus_and_identity} ·{' '}
                      {arch.decentralized_plane.block_persistence}
                    </p>

                    <ul className="ent__inv">
                      {arch.decentralized_plane.anchored_entities.map((item) => (
                        <li key={`${item.chaincode}-${item.entity}`} className="ent__invrow">
                          <div className="ent__invbody">
                            <p className="ent__inventity">
                              {item.entity}
                              <Tech>
                                <span className="mono small dim"> · {item.chaincode}</span>
                              </Tech>
                            </p>
                            <p className="small ent__invwhy">{item.guarantee}</p>
                          </div>
                          <span className="ent__invcount mono">{commas(item.count)}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                </div>

                <div className="ent__posture" aria-label={tr('Enterprise security posture', 'নিরাপত্তা অবস্থা')}>
                  <div className="ent__pcell">
                    <span className="stamp-type ent__plabel">
                      {tr('Audit Hash Chain', 'অডিট হ্যাশ চেইন')}
                    </span>
                    <span className="ent__pval">
                      {arch.security_posture.audit_chain_ok ? (
                        <span className="ent__pok">
                          <ShieldCheck size={14} /> {tr('Verified intact', 'অক্ষত ও যাচাইকৃত')}
                        </span>
                      ) : (
                        <span className="ent__pbad">
                          <ShieldAlert size={14} /> {tr('Chain broken', 'ত্রুটি শনাক্ত')}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="ent__pcell">
                    <span className="stamp-type ent__plabel">
                      {tr('Authentication', 'প্রবেশ নিরাপত্তা')}
                    </span>
                    <span className="ent__pval mono">
                      {arch.security_posture.totp_enforced
                        ? 'RFC-6238 TOTP'
                        : tr('1-Click Pilot (TOTP Ready)', '১-ক্লিক পাইলট (TOTP প্রস্তুত)')}
                    </span>
                  </div>

                  <div className="ent__pcell">
                    <span className="stamp-type ent__plabel">
                      {tr('Vault Encryption', 'ভল্ট এনক্রিপশন')}
                    </span>
                    <span className="ent__pval mono">
                      {arch.security_posture.field_encryption_enabled
                        ? tr('AES-Fernet Active', 'AES-Fernet সক্রিয়')
                        : tr('Envelope Ready', 'এনভেলপ প্রস্তুত')}
                    </span>
                  </div>

                  <div className="ent__pcell">
                    <span className="stamp-type ent__plabel">
                      {tr('Block Persistence', 'ব্লক স্টোরেজ')}
                    </span>
                    <span className="ent__pval mono">
                      {arch.security_posture.ledger_persistence_mode}
                    </span>
                  </div>

                  <div className="ent__pcell">
                    <span className="stamp-type ent__plabel">
                      {tr('Role Isolation', 'রোল আইসোলেশন')}
                    </span>
                    <span className="ent__pval mono">
                      {arch.security_posture.capability_rbac_roles} {tr('RBAC roles', 'RBAC রোল')}
                    </span>
                  </div>
                </div>
              </section>

              {/* -- Section C: 5-Stakeholder Access & Sync Matrix ---------- */}
              <section className="ent__section">
                <div className="ent__sechead">
                  <div>
                    <p className="stamp-type ent__eyebrow">
                      {tr('Cryptographic Access Boundaries', 'স্টেকহোল্ডার অ্যাক্সেস সীমা')}
                    </p>
                    <h2 className="ent__h2">
                      {tr(
                        'Stakeholder Access & Sync Matrix',
                        '৫-স্টেকহোল্ডার অ্যাক্সেস ও সিঙ্ক ম্যাট্রিক্স',
                      )}
                    </h2>
                  </div>
                </div>

                <div className="ent__matrixwrap scroll-x">
                  <table className="ent__matrix">
                    <thead>
                      <tr>
                        <th scope="col">{tr('Stakeholder', 'স্টেকহোল্ডার')}</th>
                        <th scope="col">{tr('Factory Vault (Off-Chain)', 'ফ্যাক্টরি ভল্ট (অফ-চেইন)')}</th>
                        <th scope="col">{tr('Blockchain Slice (On-Chain)', 'ব্লকচেইন স্লাইস (অন-চেইন)')}</th>
                        <th scope="col">{tr('ERP / DPP Sync Mode', 'ERP / DPP সিঙ্ক মোড')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {arch.stakeholder_matrix.map((row) => {
                        const isYou = row.role === role?.id;
                        const isSelected = row.role === activeMatrixRole;
                        return (
                          <tr
                            key={row.role}
                            className={`ent__mrow ${isYou ? 'is-you' : ''} ${
                              isSelected ? 'is-selected' : ''
                            }`}
                            onClick={() => setFocusedRole(row.role)}
                          >
                            <td>
                              <div className="ent__mwho">
                                <span className={`swatch swatch--${row.role}`} aria-hidden="true" />
                                <div>
                                  <p className="ent__mname">
                                    {lang === 'bn' ? ROLE_BADGE_BN[row.role] : row.stakeholder}
                                  </p>
                                  {isYou && (
                                    <Seal tone="sealed">
                                      {tr('Your active slice', 'আপনার সক্রিয় স্লাইস')}
                                    </Seal>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="small">{row.off_chain_access}</td>
                            <td className="small">{row.on_chain_slice}</td>
                            <td className="small mono ent__msync">{row.sync_mode}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {focusedRow && (
                  <div className="ent__mfocus">
                    <span className="stamp-type">
                      {focusedRow.role === role?.id
                        ? tr('Signed-in boundary', 'আপনার বর্তমান অ্যাক্সেস নীতি')
                        : tr('Selected stakeholder boundary', 'নির্বাচিত স্টেকহোল্ডার নীতি')}
                    </span>
                    <p className="small">
                      <strong>
                        {lang === 'bn' ? ROLE_BADGE_BN[focusedRow.role] : focusedRow.stakeholder}:
                      </strong>{' '}
                      {focusedRow.off_chain_access} · {focusedRow.sync_mode}
                    </p>
                  </div>
                )}
              </section>
            </>
          );
        }}
      </Result>

      {/* -- Section D: Live Authorized Sync Feed & Export ----------------- */}
      <section className="ent__section">
        <div className="ent__sechead">
          <div>
            <p className="stamp-type ent__eyebrow">
              {tr('Scoped Delta Feed', 'অনুমোদিত ডেল্টা ফিড')}
            </p>
            <h2 className="ent__h2">
              {tr('Authorized sync feed', 'লাইভ অনুমোদিত সিঙ্ক ফিড')}
            </h2>
          </div>
          <div className="ent__feedactions">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => sliceQuery.reload()}
              disabled={sliceQuery.loading}
            >
              <RefreshCw size={13} /> {tr('Refresh slice', 'রিফ্রেশ')}
            </button>
            <button
              type="button"
              id="download-sync-passport-feed"
              className="btn btn--primary btn--sm"
              disabled={exporting}
              onClick={() => void downloadPassport()}
            >
              <Download size={13} />
              {tr('Export .json passport', '.json পাসপোর্ট ডাউনলোড')}
            </button>
          </div>
        </div>

        <Result query={sliceQuery} pendingLabel={tr('Reading authorized sync slice', 'সিঙ্ক স্লাইস লোড হচ্ছে')}>
          {(slice: EnterpriseSyncSlice) => {
            const kinds = ['all', ...new Set(slice.items.map((i) => i.kind))];
            const activeKind =
              kindFilter === 'all' || slice.items.some((i) => i.kind === kindFilter)
                ? kindFilter
                : 'all';
            const visibleItems = activeKind === 'all'
              ? slice.items
              : slice.items.filter((i) => i.kind === activeKind);

            const startIdx = slice.total_events === 0 ? 0 : slice.cursor + 1;
            const endIdx = slice.cursor + slice.items.length;

            return (
              <>
                <div className="ent__anchorbar">
                  <div className="ent__anchormain">
                    <p className="small ent__scopesum">{slice.scope_summary}</p>
                    <p className="small dim">
                      {tr('Channel:', 'চ্যানেল:')}{' '}
                      <span className="mono">{slice.integrity_anchor.channel}</span> ·{' '}
                      {tr('Block', 'ব্লক')} #{commas(slice.integrity_anchor.head_block)}
                      {slice.integrity_anchor.accumulator_epoch !== undefined
                        && slice.integrity_anchor.accumulator_epoch !== null && (
                        <> · {tr('Epoch', 'এপোক')} {slice.integrity_anchor.accumulator_epoch}</>
                      )}
                    </p>
                  </div>
                  {slice.integrity_anchor.head_hash && (
                    <div className="ent__anchorhash">
                      <span className="stamp-type">{tr('Head hash', 'হেড হ্যাশ')}</span>
                      <HashChip value={slice.integrity_anchor.head_hash} />
                    </div>
                  )}
                </div>

                {slice.items.length > 0 && (
                  <div className="ent__chips" role="group" aria-label={tr('Filter sync events', 'ইভেন্ট ফিল্টার')}>
                    {kinds.map((k) => {
                      const labelObj = KIND_LABEL[k];
                      const count = k === 'all'
                        ? slice.items.length
                        : slice.items.filter((i) => i.kind === k).length;
                      const text = k === 'all'
                        ? tr('All items', 'সব এন্ট্রি')
                        : labelObj
                          ? (lang === 'bn' ? labelObj.bn : labelObj.en)
                          : k;
                      return (
                        <button
                          key={k}
                          type="button"
                          className={`chip ${activeKind === k ? 'is-on' : ''}`}
                          aria-pressed={activeKind === k}
                          onClick={() => setKindFilter(k)}
                        >
                          {text} ({commas(count)})
                        </button>
                      );
                    })}
                  </div>
                )}

                {visibleItems.length === 0 ? (
                  <Empty
                    title={tr('No sync events in this view', 'এই স্লাইসে কোনো ইভেন্ট নেই')}
                    detail={tr(
                      'Authorized commitments, seals, and receipts appear here automatically.',
                      'অনুমোদিত কমিটমেন্ট, মাসিক সিল এবং রিসিট স্বয়ংক্রিয়ভাবে এখানে যুক্ত হবে।',
                    )}
                  />
                ) : (
                  <ol className="ent__feed">
                    {visibleItems.map((item) => {
                      const kindInfo = KIND_LABEL[item.kind];
                      const kindText = kindInfo
                        ? (lang === 'bn' ? kindInfo.bn : kindInfo.en)
                        : item.kind;
                      return (
                        <li key={`${item.seq}-${item.id}`} className="ent__item">
                          <span className="mono ent__seq">#{commas(item.seq)}</span>
                          <div className="ent__itembody">
                            <div className="ent__itemtop">
                              <span className="stamp-type ent__kind">{kindText}</span>
                              {item.record_type && (
                                <span className="small ent__meta">
                                  {recordLabelLocalized(item.record_type, lang)}
                                </span>
                              )}
                              {item.period && (
                                <span className="small ent__meta">
                                  · {periodName(item.period)}
                                </span>
                              )}
                              {item.site && (
                                <span className="small ent__meta">· {item.site}</span>
                              )}
                              <Tech>
                                <span className="mono small dim">· {item.id}</span>
                              </Tech>
                            </div>
                            <p className="ent__summary">{item.summary}</p>
                            <p className="small dim ent__time">{dateTime(item.timestamp)}</p>
                          </div>
                          <div className="ent__proof">
                            {item.on_chain_proof && <HashChip value={item.on_chain_proof} />}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}

                <div className="ent__paging">
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    disabled={cursor === 0}
                    onClick={() => {
                      setCursor((c) => Math.max(0, c - PAGE_SIZE));
                      setKindFilter('all');
                    }}
                  >
                    ← {tr('Previous', 'পূর্ববর্তী')}
                  </button>
                  <span className="small dim">
                    {tr(
                      `Showing ${commas(startIdx)} to ${commas(endIdx)} of ${commas(slice.total_events)} authorized events`,
                      `মোট ${commas(slice.total_events)}টি অনুমোদিত ইভেন্টের মধ্যে ${commas(startIdx)} থেকে ${commas(endIdx)} প্রদর্শিত`,
                    )}
                  </span>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    disabled={slice.next_cursor === null}
                    onClick={() => {
                      if (slice.next_cursor !== null) {
                        setCursor(slice.next_cursor);
                        setKindFilter('all');
                      }
                    }}
                  >
                    {tr('Next', 'পরবর্তী')} →
                  </button>
                </div>
              </>
            );
          }}
        </Result>
      </section>

      {/* -- Collapsible Tamper-Evident Security Audit Trail --------------- */}
      {canReadAudit && (
        <section className="ent__section ent__auditsec">
          <Disclosure
            summary={tr(
              'Tamper-evident security audit trail (hash-chained operational telemetry)',
              'ট্যাম্পার-প্রুফ সিকিউরিটি অডিট লগ (হ্যাশ-চেইন দ্বারা সুরক্ষিত)',
            )}
          >
            <Result query={auditQuery} pendingLabel={tr('Verifying audit hash chain', 'অডিট চেইন যাচাই হচ্ছে')}>
              {(auditLog) => {
                if (!auditLog) return null;
                return (
                  <div className="ent__audit">
                    <div className="ent__audithead">
                      <Seal tone={auditLog.chain_ok ? 'sealed' : 'broken'}>
                        {auditLog.chain_ok
                          ? tr('Hash chain verified intact', 'হ্যাশ চেইন অক্ষত')
                          : tr('Hash chain broken', 'হ্যাশ চেইন ত্রুটিপূর্ণ')}
                      </Seal>
                      <span className="small dim">
                        {auditLog.chain_detail || tr(`${commas(auditLog.total)} events`, `${commas(auditLog.total)}টি ইভেন্ট`)}
                      </span>
                    </div>

                    {auditLog.events.length === 0 ? (
                      <p className="small dim">
                        {tr('No scoped audit events recorded yet.', 'এখনও কোনো অডিট ইভেন্ট নেই।')}
                      </p>
                    ) : (
                      <div className="scroll-x">
                        <table className="ent__audittable">
                          <thead>
                            <tr>
                              <th scope="col">#</th>
                              <th scope="col">{tr('When', 'সময়')}</th>
                              <th scope="col">{tr('Actor', 'অ্যাক্টর')}</th>
                              <th scope="col">{tr('Action', 'কার্যক্রম')}</th>
                              <th scope="col">{tr('Outcome', 'ফলাফল')}</th>
                              <th scope="col">{tr('Entry Hash', 'এন্ট্রি হ্যাশ')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {auditLog.events.map((ev) => (
                              <tr key={ev.id}>
                                <td className="mono">{commas(ev.seq)}</td>
                                <td className="small">{dateTime(ev.created_at)}</td>
                                <td className="small">
                                  {shortMsp(ev.actor_msp)}{' '}
                                  <span className="dim">({ev.actor_role})</span>
                                </td>
                                <td className="mono small">
                                  {ev.action}
                                  {ev.detail && (
                                    <Tech>
                                      <span className="dim"> · {ev.detail}</span>
                                    </Tech>
                                  )}
                                </td>
                                <td>
                                  <Seal tone={ev.outcome === 'allowed' ? 'sealed' : 'broken'}>
                                    {ev.outcome === 'allowed'
                                      ? tr('allowed', 'অনুমোদিত')
                                      : ev.outcome === 'denied'
                                        ? tr('denied', 'প্রত্যাখ্যাত')
                                        : ev.outcome}
                                  </Seal>
                                </td>
                                <td>
                                  <HashChip value={ev.entry_hash} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              }}
            </Result>
          </Disclosure>
        </section>
      )}
    </div>
  );
}

