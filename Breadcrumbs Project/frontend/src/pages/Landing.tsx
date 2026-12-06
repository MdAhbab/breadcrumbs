import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { LangSwitch } from '../components/Shell';
import { StartWalkthrough } from '../components/TourBar';
import { useLang } from '../lib/i18n';
import { useBelow, useReducedMotion } from '../lib/useMotionPref';
import './landing.css';

const WeaveScene = lazy(() => import('../three/WeaveScene'));

gsap.registerPlugin(ScrollTrigger);

/**
 * The front door.
 *
 * Introduces the problem, what Breadcrumbs does about it, the four steps of
 * using it, and who each step belongs to. A reader who has never heard of a
 * Merkle tree should be able to finish it and explain the product plainly.
 * The deeper cryptographic detail lives inside the walkthrough and workspaces.
 */
export default function Landing() {
  const { isBn, tr } = useLang();
  const reduced = useReducedMotion();
  // Phones only. A single-draw-call instanced mesh is comfortable on a tablet;
  // it is the small, thermally-limited devices that need the still instead.
  const isPhone = useBelow(640);
  const progress = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const [showCanvas, setShowCanvas] = useState(false);
  const [stuck, setStuck] = useState(false);

  // The header is transparent over the hero and takes a ground once the reader
  // has left it, so it never competes with the opening statement.
  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // The hero text must paint before anything expensive starts. The canvas is
  // lazy-loaded and only mounted once the first frame is on screen; a 3D hero
  // that blocks reading is worse than no 3D hero.
  useEffect(() => {
    if (reduced || isPhone) return;
    const id = window.requestAnimationFrame(() =>
      window.setTimeout(() => setShowCanvas(true), 120),
    );
    return () => window.cancelAnimationFrame(id);
  }, [reduced, isPhone]);

  useEffect(() => {
    if (reduced) {
      progress.current = 0.75; // render the woven, traced state immediately
      return;
    }

    const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
    const raf = (time: number) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    const handle = requestAnimationFrame(raf);
    lenis.on('scroll', ScrollTrigger.update);

    const ctx = gsap.context(() => {
      // One scrubbed timeline drives the whole weave. The user owns the
      // timeline: scrolling back unweaves the cloth.
      ScrollTrigger.create({
        trigger: '#weave-track',
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          progress.current = self.progress;
        },
      });

      // The two copy beats hold while the weave advances beneath. Each fades
      // in, holds, and fades out before the top edge can cut it in half.
      gsap.utils.toArray<HTMLElement>('.beat-copy').forEach((el) => {
        gsap
          .timeline({
            scrollTrigger: { trigger: el, start: 'top 88%', end: 'bottom 14%', scrub: true },
          })
          .fromTo(el, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1, ease: 'power2.out' })
          .to(el, { opacity: 1, duration: 1.7 })
          .to(el, { opacity: 0, y: -16, duration: 0.9, ease: 'power2.in' });
      });

      // Everything below the weave rises in on entry, staggered by 40ms.
      gsap.utils.toArray<HTMLElement>('[data-rise]').forEach((el) => {
        gsap.from(el.children, {
          opacity: 0,
          y: 20,
          duration: 0.55,
          stagger: 0.04,
          ease: 'power2.out',
          scrollTrigger: { trigger: el, start: 'top 78%' },
        });
      });
    }, root);

    return () => {
      ctx.revert();
      cancelAnimationFrame(handle);
      lenis.destroy();
    };
  }, [reduced]);

  return (
    <div className="landing grain" ref={root}>
      <header className={`lhead ${stuck ? 'is-stuck' : ''}`}>
        <div className="shell lhead__in">
          <Link to="/" className="lhead__mark">Breadcrumbs</Link>
          <nav className="lhead__nav" aria-label={tr('Primary', 'প্রধান নেভিগেশন')}>
            <Link to="/verify/vr-001" className="lhead__link">
              {tr('See a real check', 'লাইভ যাচাই দেখুন')}
            </Link>
            <LangSwitch dark />
            <Link to="/login" className="btn btn--onDark btn--sm">
              {tr('Sign in', 'প্রবেশ করুন')}
            </Link>
          </nav>
        </div>
      </header>

      {/* ------------------------------------------------- the opening beats */}
      <div id="weave-track" className="weave-track">
        <div className="weave-stage warp">
          {showCanvas ? (
            <Suspense fallback={<WovenStill />}>
              <WeaveScene progress={progress} />
            </Suspense>
          ) : (
            <WovenStill />
          )}
          <div className="weave-vignette" />
        </div>

        {/* The opening claim, in the words the product would use to a stranger */}
        <section className="beat beat--hero">
          <div className="shell">
            <div className="hero">
              <h1 className="hero-type">
                {tr('Prove one line.', 'একটি তথ্য প্রমাণ করুন।')}
                <br />
                {tr('Reveal nothing else.', 'বাকি সব গোপন রাখুন।')}
              </h1>
              <p className="lead hero__lede">
                {tr(
                  'A factory can prove its paperwork is real without handing it over. Nobody has to take its word for it.',
                  'কারখানা মূল ফাইল হস্তান্তর না করেই নথির সত্যতা প্রমাণ করতে পারে। কারো মুখের কথার ওপর ভরসা করতে হয় না।',
                )}
              </p>
              <div className="hero__actions">
                <StartWalkthrough className="btn btn--primary btn--lg">
                  {tr('Show me how it works', 'কীভাবে কাজ করে দেখুন')}
                </StartWalkthrough>
                <Link to="/login" className="btn btn--onDark btn--lg">
                  {tr('Sign in', 'প্রবেশ করুন')}
                </Link>
              </div>
            </div>
          </div>
          <div className="scroll-cue" aria-hidden="true">
            <span />
          </div>
        </section>

        {/* The problem, before any of the machinery */}
        <section className="beat beat--copy">
          <div className="shell">
            <div className="beat-copy">
              <p className="stamp-type beat__num">{tr('The problem', 'মূল সমস্যা')}</p>
              <h2>{tr('Nobody believes the paperwork.', 'কাগজপত্রে কেউ আর ভরসা করে না।')}</h2>
              <p className="lead">
                {tr(
                  'A brand cannot tell if a wage sheet is the real one. So it sends auditors, again and again. The documents can still be edited afterwards.',
                  'একটি বেতন রেজিস্টার আসল কিনা তা বায়ার নিশ্চিত হতে পারে না। তাই বারবার অডিটর পাঠাতে হয়। তবু পরে নথি বদলে দেওয়ার সুযোগ থেকে যায়।',
                )}
              </p>
              <p className="lead beat__muted">
                {tr(
                  'The usual fraud is not a fake wage sheet. It is a second one, and a choice about which to show.',
                  'সাধারণত জালিয়াতি মানে ভুয়া কাগজ নয়। বরং একই মাসের দুটি আলাদা খাতা রাখা এবং সুবিধামতো একটি দেখানো।',
                )}
              </p>
            </div>
          </div>
        </section>

        {/* The answer, in one plain paragraph */}
        <section className="beat beat--copy beat--right">
          <div className="shell">
            <div className="beat-copy">
              <p className="stamp-type beat__num">{tr('The idea', 'সমাধানের মূল ভাবনা')}</p>
              <h2>
                {tr(
                  'Publish a fingerprint. Keep the file.',
                  'ফিঙ্গারপ্রিন্ট প্রকাশ করুন। মূল ফাইল নিজের কাছে রাখুন।',
                )}
              </h2>
              <p className="lead">
                {tr(
                  'The file stays in the factory. Only its cryptographic fingerprint goes on the ledger. A one-way fingerprint does not reveal or rebuild the file.',
                  'মূল ফাইল কারখানার নিজস্ব ভল্টেই থাকে। শুধু এর ক্রিপ্টোগ্রাফিক ফিঙ্গারপ্রিন্ট লেজারে যায়। একমুখী ফিঙ্গারপ্রিন্ট থেকে মূল ফাইল পুনরুদ্ধার করা যায় না।',
                )}
              </p>
              <p className="lead beat__accent">
                {tr(
                  'Later the factory can share one figure and prove it came from that file. Everything else stays private.',
                  'পরে কারখানা কেবল একটি নির্দিষ্ট তথ্য শেয়ার করে প্রমাণ দিতে পারে যে তা আসল ফাইল থেকেই এসেছে। বাকি সবকিছু গোপন থাকে।',
                )}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* ---------------------------------------------------- how it works */}
      <section className="beat-block beat-block--cotton">
        <div className="shell">
          <div className="section-head" data-rise>
            <div>
              <p className="stamp-type section-head__eyebrow">{tr('How it works', 'কাজের ধাপ')}</p>
              <h2>{tr('Four steps.', 'চারটি সহজ ধাপ।')}</h2>
              <p className="lead section-head__lede">
                {tr(
                  'Each step is a person deciding something. Each one leaves a record the other side can check.',
                  'প্রতিটি ধাপে সংশ্লিষ্ট ব্যক্তি সিদ্ধান্ত নেন। প্রতিটি সিদ্ধান্তের স্থায়ী প্রমাণ অন্য পক্ষ যাচাই করতে পারে।',
                )}
              </p>
            </div>
          </div>

          <ol className="steps" data-rise>
            {STEPS.map((s, i) => (
              <li key={s.title} className="step">
                <span className="step__n mono">{String(i + 1).padStart(2, '0')}</span>
                <p className="stamp-type step__who">{isBn ? s.whoBn : s.who}</p>
                <h3 className="step__h">{isBn ? s.titleBn : s.title}</h3>
                <p className="step__p">{isBn ? s.bodyBn : s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------------------------------------- the part that is new */}
      <section className="beat-block beat-block--dark grain warp">
        <div className="shell">
          <div className="section-head" data-rise>
            <div>
              <p className="stamp-type section-head__eyebrow">
                {tr('Why it is different', 'কেন এটি ভিন্ন')}
              </p>
              <h2 className="on-dark">
                {tr(
                  'Being real is not the same as being all of it.',
                  'নথি আসল হওয়াই যথেষ্ট নয়, সম্পূর্ণ হওয়াও জরুরি।',
                )}
              </h2>
              <p className="lead on-dark-muted">
                {tr(
                  'Other systems check that a document is real. But show a brand four wage sheets out of five, and all four pass. Breadcrumbs notices the missing one.',
                  'অন্যান্য সিস্টেম শুধু নথি আসল কিনা যাচাই করে। পাঁচটির মধ্যে চারটি বেতন শিট দেখালে চারটিই পাস হয়। Breadcrumbs বাদ পড়া পঞ্চম নথিটিও শনাক্ত করে।',
                )}
              </p>
            </div>
          </div>

          <div className="claims" data-rise>
            <div className="claim">
              <h3 className="claim__h">{tr('A month gets closed', 'প্রতি মাসে পিরিয়ড সিল')}</h3>
              <p className="claim__p">
                {tr(
                  'The factory closes each month. The ledger fixes how many documents it holds, before anyone asks.',
                  'কারখানা প্রতি মাস শেষে পিরিয়ড সিল করে। কেউ চাওয়ার আগেই ওই মাসে মোট নথির সংখ্যা লেজারে নির্দিষ্ট হয়ে যায়।',
                )}
              </p>
            </div>
            <div className="claim">
              <h3 className="claim__h">
                {tr('The arithmetic does the accusing', 'গাণিতিক হিসাবেই গরমিল ধরা পড়ে')}
              </h3>
              <p className="claim__p">
                {tr(
                  'Closed at five, shown four. The numbers do not add up, and anyone can see it.',
                  'পাঁচটিতে সিল করে চারটি দেখানো হলে সংখ্যায় অমিল স্পষ্ট হয়ে ওঠে এবং যে কেউ তা দেখতে পায়।',
                )}
              </p>
            </div>
            <div className="claim">
              <h3 className="claim__h">
                {tr('Nobody owns the record', 'কোনো একক পক্ষের নিয়ন্ত্রণ নয়')}
              </h3>
              <p className="claim__p">
                {tr(
                  'Factories, brands, auditors and the trade body hold the same copy. Nobody can edit it afterwards.',
                  'কারখানা, বায়ার, অডিটর এবং ট্রেড বডি একই লেজার কপি সংরক্ষণ করে। কেউই পরে এটি পরিবর্তন করতে পারে না।',
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- who it is for */}
      <section className="beat-block">
        <div className="shell">
          <div className="section-head" data-rise>
            <div>
              <p className="stamp-type section-head__eyebrow">
                {tr('Who uses it', 'ব্যবহারকারী ভূমিকা')}
              </p>
              <h2>
                {tr(
                  'Five people, one record between them.',
                  'পাঁচটি ভূমিকা, সবার মাঝে একটি অভিন্ন রেকর্ড।',
                )}
              </h2>
              <p className="lead section-head__lede">
                {tr(
                  'One press signs you in as any of them. Each sees only what their job allows.',
                  'এক ক্লিকেই যেকোনো ভূমিকায় প্রবেশ করুন। প্রত্যেকে কেবল নিজের দায়িত্বের আওতাধীন তথ্যই দেখতে পান।',
                )}
              </p>
            </div>
          </div>

          <ul className="whouses" data-rise>
            {ROLES.map((r) => (
              <li key={r.who} className="whouses__row">
                <p className="whouses__who">{isBn ? r.whoBn : r.who}</p>
                <p className="whouses__what">{isBn ? r.whatBn : r.what}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------- close */}
      <section className="beat-block beat-block--close grain warp">
        <div className="shell close">
          <h2 className="hero-type close__line">
            {tr('Prove one line.', 'একটি তথ্য প্রমাণ করুন।')}
            <br />
            {tr('Reveal nothing else.', 'বাকি সব গোপন রাখুন।')}
          </h2>
          <div className="close__actions">
            <StartWalkthrough className="btn btn--primary btn--lg">
              {tr('Show me how it works', 'কীভাবে কাজ করে দেখুন')}
            </StartWalkthrough>
            <Link to="/login" className="btn btn--onDark btn--lg">
              {tr('Sign in', 'প্রবেশ করুন')}
            </Link>
          </div>
          <p className="small close__meta">
            {tr(
              'Breadcrumbs · Enterprise Compliance & Record Verification Platform',
              'Breadcrumbs · এন্টারপ্রাইজ কমপ্লায়েন্স ও রেকর্ড যাচাইকরণ প্ল্যাটফর্ম',
            )}
          </p>
        </div>
      </section>
    </div>
  );
}

/**
 * The workflow, as four sentences.
 */
const STEPS: {
  who: string;
  whoBn: string;
  title: string;
  titleBn: string;
  body: string;
  bodyBn: string;
}[] = [
  {
    who: 'The factory',
    whoBn: 'কারখানা',
    title: 'Files a document',
    titleBn: 'নথি আপলোড করে',
    body:
      'It uploads a wage sheet or an inspection. The file stays in the factory. '
      + 'Only its fingerprint goes on the ledger.',
    bodyBn:
      'বেতন রেজিস্টার বা সেফটি পরিদর্শন নথি আপলোড করা হয়। মূল ফাইল কারখানাতেই থাকে। '
      + 'শুধু এর ফিঙ্গারপ্রিন্ট লেজারে যুক্ত হয়।',
  },
  {
    who: 'A brand or buyer',
    whoBn: 'বায়ার বা ব্র্যান্ড',
    title: 'Asks for one figure',
    titleBn: 'নির্দিষ্ট তথ্য চায়',
    body:
      'Not the file. One column of one document type for one month, with a reason. '
      + 'The factory can say no.',
    bodyBn:
      'পুরো ফাইল নয়। নির্দিষ্ট মাসের একটি নথির কেবল একটি কলাম কারণ উল্লেখ করে চাওয়া হয়। '
      + 'কারখানা চাইলে প্রত্যাখ্যান করতে পারে।',
  },
  {
    who: 'The factory',
    whoBn: 'কারখানা',
    title: 'Decides, and can change its mind',
    titleBn: 'অনুমতি দেয় বা বাতিল করে',
    body:
      'Approving shares that one column, until a date. The factory can withdraw it later. '
      + 'Both are on the ledger.',
    bodyBn:
      'অনুমোদন করলে নির্দিষ্ট মেয়াদ পর্যন্ত শুধু ওই কলামটি দেখা যায়। কারখানা পরে অনুমতি বাতিলও করতে পারে। '
      + 'দুটিই লেজারে লিপিবদ্ধ থাকে।',
  },
  {
    who: 'The buyer, or an auditor',
    whoBn: 'বায়ার বা অডিটর',
    title: 'Checks it, and checks nothing is missing',
    titleBn: 'সত্যতা ও সম্পূর্ণতা যাচাই করে',
    body:
      'The figure is checked against the fingerprint on the ledger. Then the month is '
      + 'checked. Closed at five, shown four, means one is missing.',
    bodyBn:
      'তথ্যটি লেজারের ফিঙ্গারপ্রিন্টের সাথে মিলিয়ে দেখা হয়। এরপর মাসের সিল যাচাই হয়। '
      + 'পাঁচটিতে সিল করে চারটি দেখালে একটি বাদ পড়েছে তা ধরা পড়ে।',
  },
];

const ROLES: { who: string; whoBn: string; what: string; whatBn: string }[] = [
  {
    who: 'Factory',
    whoBn: 'কারখানা (Factory)',
    what: 'Uploads documents, decides who sees what, and closes each month.',
    whatBn: 'নথি আপলোড করে, কে কোন তথ্য দেখবে তা নিয়ন্ত্রণ করে এবং মাস শেষে পিরিয়ড সিল করে।',
  },
  {
    who: 'Brand or buyer',
    whoBn: 'বায়ার বা ব্র্যান্ড (Buyer)',
    what: 'Asks for figures, checks they are real, and checks each month is complete.',
    whatBn: 'নির্দিষ্ট তথ্যের অনুরোধ পাঠায়, সত্যতা যাচাই করে এবং মাসের সম্পূর্ণতা নিশ্চিত করে।',
  },
  {
    who: 'Auditor',
    whoBn: 'অডিটর (Auditor)',
    what: 'Reads any document without asking, and signs off. Worker names stay closed.',
    whatBn: 'অনুরোধ ছাড়াই নথি দেখে ও স্বাক্ষর করে। তবে কর্মীদের ব্যক্তিগত নাম গোপন থাকে।',
  },
  {
    who: 'Trade body',
    whoBn: 'কনসোর্টিয়াম / ট্রেড বডি (BGMEA)',
    what: 'Votes on members, and approves each update to the shared AI model.',
    whatBn: 'সদস্যপদ ও নীতিমালায় ভোট দেয় এবং যৌথ AI মডেলের প্রতিটি আপডেট অনুমোদন করে।',
  },
  {
    who: 'Regulator',
    whoBn: 'নিয়ন্ত্রক সংস্থা (Regulator)',
    what: 'Watches votes and totals, and checks nothing was altered. Sees no factory document.',
    whatBn: 'ভোট ও সামগ্রিক পরিসংখ্যান দেখে এবং ট্যাম্পার যাচাই করে। কারখানার কোনো নথি দেখে না।',
  },
];

/* -------------------------------------------------------------- the still --
 * What a phone gets, and what anyone with reduced motion preferences gets: the
 * same cloth, composed and still. Pure SVG, a few kilobytes, no canvas.
 */
function WovenStill() {
  const N = 26;
  return (
    <svg className="woven-still" viewBox="0 0 200 200" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <g className="ws-warp" strokeWidth="0.55">
        {Array.from({ length: N }, (_, i) => (
          <line key={`w${i}`} x1={12 + i * 7} y1="14" x2={12 + i * 7} y2="186" opacity={0.28 + (i % 3) * 0.12} />
        ))}
        {Array.from({ length: N }, (_, i) => (
          <line key={`f${i}`} x1="14" y1={12 + i * 7} x2="186" y2={12 + i * 7} opacity={0.2 + (i % 4) * 0.1} />
        ))}
      </g>
      {/* the traced thread and its proof path */}
      <line x1="14" y1="96" x2="186" y2="96" className="ws-trace" strokeWidth="1.15" />
      {[47, 61, 89, 117, 145].map((x) => (
        <circle key={x} cx={x} cy="96" r="1.6" className="ws-node" />
      ))}
    </svg>
  );
}
