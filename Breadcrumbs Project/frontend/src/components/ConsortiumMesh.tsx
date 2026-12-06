import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  api,
  type Grant, type LedgerRecord, type Org, type Proposal,
} from '../lib/api';
import { commas, period } from '../lib/format';
import { recordLabelLocalized, useLang, type Lang } from '../lib/i18n';
import { useApi } from '../lib/useApi';
import { useReducedMotion } from '../lib/useMotionPref';
import { Result } from './states';
import { Tech } from './Tech';
import { Modal, ModalHead, Seal } from './ui';
import './mesh.css';

interface Node extends Org {
  x: number;
  y: number;
  ring: 0 | 1;
}

const KIND_ORDER = ['factory', 'buyer', 'auditor', 'regulator'] as const;

const KIND_LABEL_BN: Record<Org['kind'], string> = {
  factory: 'কারখানা',
  buyer: 'ক্রেতা ব্র্যান্ড',
  auditor: 'অডিটর',
  regulator: 'নিয়ন্ত্রক',
  consortium: 'কনসোর্টিয়াম',
};

function layout(orgs: Org[]): Node[] {
  if (orgs.length === 0) return [];
  const centre = orgs.find((o) => o.kind === 'consortium') ?? orgs[0];
  const outer = orgs.filter((o) => o !== centre).sort(
    (a, b) =>
      KIND_ORDER.indexOf(a.kind as (typeof KIND_ORDER)[number]) -
      KIND_ORDER.indexOf(b.kind as (typeof KIND_ORDER)[number]),
  );

  const nodes: Node[] = [{ ...centre, x: 50, y: 50, ring: 0 }];
  outer.forEach((o, i) => {
    const angle = (i / Math.max(1, outer.length)) * Math.PI * 2 - Math.PI / 2;
    nodes.push({
      ...o,
      x: 50 + Math.cos(angle) * 33,
      y: 50 + Math.sin(angle) * 33,
      ring: 1,
    });
  });
  return nodes;
}

function storyFor(
  org: Org,
  records: LedgerRecord[],
  grants: Grant[],
  motions: Proposal[],
  lang: Lang,
  tr: (en: string, bn: string) => string,
) {
  const owned = records.filter((b) => b.owner_msp === org.msp_id);
  const asRequester = grants.filter((g) => g.requester_msp === org.msp_id);
  const endorsed = motions.filter((m) => m.endorsers.includes(org.msp_id));

  return [
    {
      label: tr('Standing', 'সদস্য অবস্থান'),
      body: (
        <>
          <p className="story__lede">
            {tr(
              `${org.name} participates as a ${org.kind_label.toLowerCase()} on the network.`,
              `${org.name} এই নেটওয়ার্কে ${KIND_LABEL_BN[org.kind]} হিসেবে যুক্ত আছে।`,
            )}
          </p>
          <div className="story__rows">
            <Row k={tr('Country', 'দেশ')} v={org.country} />
            <Row
              k={tr('Status', 'অবস্থা')}
              v={<Seal tone="sealed">{tr('in good standing', 'সক্রিয় সদস্য')}</Seal>}
            />
            <Tech>
              <Row k={tr('Network identity', 'নেটওয়ার্ক আইডি')} v={<span className="mono">{org.msp_id}</span>} />
              <Row
                k={tr('Channels', 'চ্যানেল')}
                v={<span className="mono">{org.channels.join(', ') || tr('none', 'নেই')}</span>}
              />
            </Tech>
          </div>
        </>
      ),
    },
    {
      label: org.kind === 'factory'
        ? tr('Documents filed', 'জমাকৃত নথি')
        : tr('Permissions', 'অনুমতিসমূহ'),
      body:
        org.kind === 'factory' ? (
          owned.length ? (
            <>
              <p className="story__lede">
                {tr(
                  `${commas(owned.length)} document${owned.length === 1 ? '' : 's'} filed, ${commas(owned.reduce((a, b) => a + b.row_count, 0))} rows total.`,
                  `মোট ${commas(owned.length)}টি নথি প্রকাশিত (${commas(owned.reduce((a, b) => a + b.row_count, 0))}টি সারি)।`,
                )}
              </p>
              <div className="story__rows">
                {owned.slice(0, 4).map((b) => (
                  <Row
                    key={b.record_id}
                    k={recordLabelLocalized(b.record_type, lang)}
                    v={<span className="small">{period(b.period)}</span>}
                  />
                ))}
              </div>
            </>
          ) : (
            <p className="story__lede">
              {tr('No documents filed yet.', 'এখনও কোনো নথি প্রকাশিত হয়নি।')}
            </p>
          )
        ) : (
          <>
            <p className="story__lede">
              {asRequester.length
                ? tr(
                  `Holds ${commas(asRequester.length)} permission${asRequester.length === 1 ? '' : 's'}. Each grant opens a single column.`,
                  `${commas(asRequester.length)}টি ফিল্ড অনুমতি রয়েছে। প্রতিটি অনুমতি একটি মাত্র কলাম দেখায়।`,
                )
                : tr('Holds no document permissions. Observer role only.', 'কোনো নথি অনুমতি নেই। কেবল পর্যবেক্ষক ভূমিকা।')}
            </p>
            <div className="story__rows">
              {asRequester.slice(0, 4).map((g) => (
                <Row key={g.grant_id} k={g.field_name} v={g.status} />
              ))}
            </div>
          </>
        ),
    },
    {
      label: tr('Votes', 'ভোট ও সম্মতি'),
      body: (
        <>
          <p className="story__lede">
            {endorsed.length
              ? tr(
                `Endorsed ${endorsed.length} proposal${endorsed.length === 1 ? '' : 's'}.`,
                `${endorsed.length}টি প্রস্তাবে সম্মতি দিয়েছে।`,
              )
              : tr('No governance votes recorded recently.', 'সাম্প্রতিক কোনো ভোটে অংশ নেয়নি।')}
          </p>
          <div className="story__rows">
            {endorsed.map((m) => (
              <Row
                key={m.id}
                k={m.kind.replace(/_/g, ' ')}
                v={m.title.slice(0, 44) + (m.title.length > 44 ? '…' : '')}
              />
            ))}
          </div>
        </>
      ),
    },
  ];
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="story__row">
      <span className="stamp-type story__k">{k}</span>
      <span className="story__v">{v}</span>
    </div>
  );
}

export function ConsortiumMesh() {
  const { tr } = useLang();
  const world = useApi(
    () => Promise.all([api.orgs(), api.records(), api.grants(), api.proposals()]) as
      Promise<[Org[], LedgerRecord[], Grant[], Proposal[]]>,
    [],
  );
  return (
    <Result query={world} pendingLabel={tr('Loading network topology', 'নেটওয়ার্ক মানচিত্র লোড হচ্ছে')}>
      {([orgs, records, grants, motions]) => (
        <Mesh orgs={orgs} records={records} grants={grants} motions={motions} />
      )}
    </Result>
  );
}

function Mesh({
  orgs, records, grants, motions,
}: {
  orgs: Org[];
  records: LedgerRecord[];
  grants: Grant[];
  motions: Proposal[];
}) {
  const { lang, tr } = useLang();
  const nodes = useMemo(() => layout(orgs), [orgs]);
  const [open, setOpen] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const reduced = useReducedMotion();

  if (nodes.length === 0) return null;

  const selected = nodes.find((n) => n.msp_id === open) ?? null;
  const centre = nodes[0];
  const docFactory =
    nodes.find((n) => n.msp_id === 'ApexTextileMSP')
    ?? nodes.find((n) => n.kind === 'factory' && n.on_document_channel);
  const docBuyer =
    nodes.find((n) => n.msp_id === 'PrimarkSourcingMSP')
    ?? nodes.find((n) => n.kind === 'buyer' && n.on_document_channel);

  return (
    <div className="mesh">
      <div className="mesh__stage">
        <svg
          className="mesh__svg"
          viewBox="0 0 100 100"
          role="img"
          aria-label={tr(
            `Consortium network. ${nodes.length} organisations connected by shared channels.`,
            `কনসোর্টিয়াম নেটওয়ার্ক। ${nodes.length}টি সংস্থা যৌথ চ্যানেলে সংযুক্ত।`,
          )}
        >
          {/* Concentric topology guides */}
          <circle cx="50" cy="50" r="33" className="mesh__guide" />
          <circle cx="50" cy="50" r="16.5" className="mesh__guide mesh__guide--faint" />

          {nodes.slice(1).map((n) => {
            const lit = hover === n.msp_id || open === n.msp_id;
            return (
              <line
                key={n.msp_id}
                x1={centre.x} y1={centre.y} x2={n.x} y2={n.y}
                className={`mesh__edge ${lit ? 'is-lit' : ''}`}
              />
            );
          })}

          {docFactory && docBuyer && (
            <line
              x1={docFactory.x}
              y1={docFactory.y}
              x2={docBuyer.x}
              y2={docBuyer.y}
              className="mesh__edge mesh__edge--doc"
            />
          )}

          {nodes.map((n) => {
            const lit = hover === n.msp_id || open === n.msp_id;
            return (
              <g
                key={n.msp_id}
                className={`mesh__node mesh__node--${n.kind} ${lit ? 'is-lit' : ''}`}
                transform={`translate(${n.x} ${n.y})`}
                onMouseEnter={() => setHover(n.msp_id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => setOpen(n.msp_id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(n.msp_id); }
                }}
                tabIndex={0}
                role="button"
                aria-label={`${n.name}, ${n.kind}. ${tr('Open member profile.', 'সদস্যের বিবরণ দেখুন।')}`}
              >
                {!reduced && n.ring === 0 && <circle r="7.5" className="mesh__pulse" />}
                <circle r="9" className="mesh__hit" />
                <circle r={n.ring === 0 ? 6 : 4.6} className="mesh__disc" />
                <text y={n.ring === 0 ? 0.9 : 0.8} className="mesh__initials">
                  {n.name.split(' ').slice(0, 2).map((w) => w[0]).join('')}
                </text>
                <text y={n.ring === 0 ? 11.5 : 9.6} className="mesh__label">
                  {n.name.replace(' Ltd', '').replace('Dept. of Labour, Bangladesh', 'Dept. of Labour')}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mesh__side">
        <p className="stamp-type mesh__sidehead">
          {tr('Consortium topology', 'নেটওয়ার্ক মানচিত্র')}
        </p>
        <p className="small mesh__note">
          {tr(
            'Select any organisation to inspect its channel scope, records, and votes.',
            'যেকোনো সংস্থা নির্বাচন করে তার চ্যানেল, নথি ও ভোটের বিবরণ দেখুন।',
          )}
        </p>
        <ul className="mesh__legend">
          {(['factory', 'buyer', 'auditor', 'regulator', 'consortium'] as const).map((k) => (
            <li key={k}>
              <span className={`swatch swatch--${k}`} /> {lang === 'bn' ? KIND_LABEL_BN[k] : k}
            </li>
          ))}
        </ul>
        <ul className="mesh__list">
          {nodes.map((n) => (
            <li key={n.msp_id}>
              <button
                type="button"
                className={`mesh__listbtn ${open === n.msp_id ? 'is-on' : ''}`}
                onClick={() => setOpen(n.msp_id)}
                onMouseEnter={() => setHover(n.msp_id)}
                onMouseLeave={() => setHover(null)}
              >
                <span className={`swatch swatch--${n.kind}`} />
                {n.name}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {selected && (
        <OrgStory
          org={selected}
          records={records}
          grants={grants}
          motions={motions}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function OrgStory({
  org, records, grants, motions, onClose,
}: {
  org: Org;
  records: LedgerRecord[];
  grants: Grant[];
  motions: Proposal[];
  onClose: () => void;
}) {
  const { lang, tr } = useLang();
  const blocks = useMemo(
    () => storyFor(org, records, grants, motions, lang, tr),
    [org, records, grants, motions, lang, tr],
  );
  const [i, setI] = useState(0);

  const next = useCallback(
    () => setI((v) => (v + 1 < blocks.length ? v + 1 : v)),
    [blocks.length],
  );
  const prev = useCallback(() => setI((v) => Math.max(0, v - 1)), []);

  useEffect(() => setI(0), [org.msp_id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev]);

  const block = blocks[i];

  return (
    <Modal label={`${org.name} ${tr('record', 'বিবরণ')}`} onClose={onClose}>
      <div className="story__ticks">
        {blocks.map((b, n) => (
          <button
            key={b.label}
            type="button"
            className={`story__tick ${n <= i ? 'is-done' : ''}`}
            onClick={() => setI(n)}
            aria-label={`${tr('Step', 'ধাপ')} ${n + 1}: ${b.label}`}
          />
        ))}
      </div>

      <ModalHead
        eyebrow={`${lang === 'bn' ? KIND_LABEL_BN[org.kind] : org.kind_label} · ${org.country}`}
        title={org.name}
        onClose={onClose}
      />

      <div className="modal__body" key={i}>
        <p className="stamp-type story__label">{block.label}</p>
        {block.body}
      </div>

      <footer className="modal__foot">
        <button
          type="button"
          className="btn btn--onDark btn--sm"
          onClick={prev}
          disabled={i === 0}
        >
          <ChevronLeft size={14} /> {tr('Back', 'পেছনে')}
        </button>
        <span className="mono story__count">{i + 1} / {blocks.length}</span>
        <button
          type="button"
          className="btn btn--primary btn--sm"
          onClick={i + 1 < blocks.length ? next : onClose}
        >
          {i + 1 < blocks.length
            ? <>{tr('Next', 'পরবর্তী')} <ChevronRight size={14} /></>
            : tr('Done', 'সম্পন্ন')}
        </button>
      </footer>
    </Modal>
  );
}

