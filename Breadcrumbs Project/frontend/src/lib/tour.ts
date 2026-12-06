import { useSyncExternalStore } from 'react';

import type { RoleId } from './api';

/**
 * The guided run-through.
 *
 * The product is five workspaces that can be entered in any order, and that is
 * correct for someone who works in one of them, but it left a first-time
 * visitor with no path at all. There was no answer to "show me what this does",
 * which is the only question a judge, a buyer or a new operator actually
 * arrives with.
 *
 * So there is now one ordered path through the whole system. It signs itself in
 * as whichever of the five people the next step belongs to, so the visitor
 * never has to know that the story changes hands four times. Every step lands
 * on a real screen doing real work: the tour narrates the product, it does not
 * replace it with slides.
 */

export interface TourStep {
  /** Who this step happens to. Null where no account is needed. */
  role: RoleId | null;
  to: string;
  /** The person's label, for the "signed in as..." line. */
  who: string;
  whoBn: string;
  title: string;
  titleBn: string;
  body: string;
  bodyBn: string;
  /** The one thing to do here, if anything. Absent for read-only stops. */
  todo?: string;
  todoBn?: string;
}

/**
 * Part one: how one figure gets proved.
 *
 * This is the whole product in ten steps, and it is the one a first-time
 * visitor needs. It ends on the model refusal, which is the part worth staying
 * for.
 *
 * The wording tracks the screens. Every label a step tells somebody to press
 * has to be the label they will actually see, which is why this file changes
 * whenever the navigation does. A walkthrough naming a button that was renamed
 * last week is worse than no walkthrough, because it teaches the reader that
 * the instructions are not to be trusted.
 */
export const TOUR: TourStep[] = [
  {
    role: 'factory',
    to: '/factory/dashboard',
    who: 'the factory',
    whoBn: 'কারখানা (Factory)',
    title: 'A factory files its documents',
    titleBn: 'কারখানা তার নথিপত্র দাখিল করে',
    body:
      'Each line is a real document, like a wage sheet or a safety check. '
      + 'The files stay in the factory. Only a fingerprint of each one goes on the ledger.',
    bodyBn:
      'প্রতিটি সারি একেকটি আসল নথি, যেমন বেতন রেজিস্টার বা সেফটি পরিদর্শন। '
      + 'মূল ফাইল কারখানার ভল্টেই থাকে। কেবল প্রতিটি নথির ক্রিপ্টোগ্রাফিক ফিঙ্গারপ্রিন্ট লেজারে যুক্ত হয়।',
  },
  {
    role: 'factory',
    to: '/factory/upload',
    who: 'the factory',
    whoBn: 'কারখানা (Factory)',
    title: 'Upload a document',
    titleBn: 'নতুন নথি আপলোড করুন',
    body:
      'Your browser makes the fingerprint. Only the fingerprint is sent. '
      + 'The rows stay with the factory.',
    bodyBn:
      'আপনার ব্রাউজারেই নথির ফিঙ্গারপ্রিন্ট তৈরি হয়। লেজারে কেবল ফিঙ্গারপ্রিন্টটি যায়। '
      + 'মূল সারিগুলো কারখানার নিজস্ব ভল্টে সুরক্ষিত থাকে।',
    todo: 'Upload a document, or just carry on.',
    todoBn: 'একটি নথি আপলোড করুন অথবা পরবর্তী ধাপে যান।',
  },
  {
    role: 'buyer',
    to: '/buyer/portal',
    who: 'a buyer',
    whoBn: 'বায়ার (Buyer)',
    title: 'A buyer asks for a figure',
    titleBn: 'বায়ার একটি নির্দিষ্ট তথ্য চায়',
    body:
      'A buyer cannot browse the factory. It asks for one figure, from one document type '
      + 'and one month, and says why. The factory can say no.',
    bodyBn:
      'বায়ার কারখানার ফাইল নিজে ব্রাউজ করতে পারে না। নির্দিষ্ট মাসের একটি নথির কেবল একটি কলাম কারণসহ অনুরোধ করতে হয়। '
      + 'কারখানা চাইলে এই অনুরোধ প্রত্যাখ্যান করতে পারে।',
    todo: 'Send a request.',
    todoBn: 'একটি তথ্যের অনুরোধ পাঠান।',
  },
  {
    role: 'factory',
    to: '/factory/access',
    who: 'the factory',
    whoBn: 'কারখানা (Factory)',
    title: 'The factory decides',
    titleBn: 'কারখানা অনুমোদন বা প্রত্যাখ্যান করে',
    body:
      'The request waits here. Approving shares one column of one document, until a date. '
      + 'Nothing else is shared.',
    bodyBn:
      'বায়ারের অনুরোধ এখানে অপেক্ষা করে। অনুমোদন করলে নির্দিষ্ট তারিখ পর্যন্ত ওই নথির কেবল একটি কলাম শেয়ার হয়। '
      + 'বাকি কোনো তথ্য প্রকাশিত হয় না।',
    todo: 'Approve the request.',
    todoBn: 'অনুরোধটি অনুমোদন করুন।',
  },
  {
    role: 'buyer',
    to: '/buyer/portal',
    who: 'a buyer',
    whoBn: 'বায়ার (Buyer)',
    title: 'The buyer opens what it was given',
    titleBn: 'বায়ার অনুমোদিত তথ্য দেখে',
    body:
      'The new permission is in the list. Open it to see the shared column. '
      + 'Everything else in the file stays locked.',
    bodyBn:
      'নতুন অনুমতিটি তালিকায় যুক্ত হয়েছে। এটি খুলে অনুমোদিত কলামটি দেখুন। '
      + 'ফাইলের বাকি সব কলাম তালাবদ্ধ ও গোপন থাকে।',
    todo: 'Open the newest permission.',
    todoBn: 'সর্বশেষ অনুমোদিত অনুমতিটি খুলুন।',
  },
  {
    role: 'buyer',
    to: '/verify',
    who: 'a buyer',
    whoBn: 'বায়ার (Buyer)',
    title: 'The buyer checks the figure',
    titleBn: 'বায়ার তথ্যের সত্যতা যাচাই করে',
    body:
      'This is the point of the system. A check rebuilds the fingerprint and compares it '
      + 'with the one on the ledger. If they match, the figure is real. Each check leaves a receipt.',
    bodyBn:
      'এটিই সিস্টেমের মূল শক্তি। যাচাই প্রক্রিয়া পুনরায় ফিঙ্গারপ্রিন্ট হিসাব করে লেজারের সাথে মেলায়। '
      + 'মিলে গেলে প্রমাণ হয় তথ্যটি আসল। প্রতিটি যাচাইয়ের একটি স্থায়ী রিসিট তৈরি হয়।',
    todo: 'Check every row and watch each one turn green.',
    todoBn: 'প্রতিটি সারি যাচাই করুন এবং সবুজ সংকেত দেখুন।',
  },
  {
    role: 'auditor',
    to: '/auditor/workspace',
    who: 'an auditor',
    whoBn: 'অডিটর (Auditor)',
    title: 'An auditor checks a whole batch',
    titleBn: 'অডিটর একসাথে পুরো ব্যাচ যাচাই করে',
    body:
      'The same check, run on many documents at once. Each pass leaves a receipt the '
      + 'factory can see.',
    bodyBn:
      'একই ক্রিপ্টোগ্রাফিক যাচাই একসাথে অনেক নথির ওপর চালানো হয়। '
      + 'প্রতিটি সফল যাচাইয়ের রিসিট কারখানাও দেখতে পায়।',
    todo: 'Run the batch.',
    todoBn: 'ব্যাচ যাচাই চালু করুন।',
  },
  {
    role: 'auditor',
    to: '/periods',
    who: 'an auditor',
    whoBn: 'অডিটর (Auditor)',
    title: 'Is the month complete?',
    titleBn: 'পুরো মাসের সব নথি কি দেখানো হয়েছে?',
    body:
      'A closed month has a fixed count of documents. If you were shown fewer, the count '
      + 'does not add up. Nobody has to be trusted to notice.',
    bodyBn:
      'মাস সমাপনী সিলে ওই মাসের মোট নথির সংখ্যা নির্দিষ্ট থাকে। '
      + 'কম নথি দেখালে সংখ্যার গরমিল সঙ্গে সঙ্গে ধরা পড়ে। কারো কথার ওপর ভরসা করতে হয় না।',
  },
  {
    role: 'consortium',
    to: '/model/gate',
    who: 'the consortium',
    whoBn: 'কনসোর্টিয়াম (BGMEA)',
    title: 'The AI model is checked too',
    titleBn: 'যৌথ AI মডেলও যাচাই করা হয়',
    body:
      'The members share one AI model. An update that gets worse at an old task is refused, '
      + 'with the reason on the ledger.',
    bodyBn:
      'সব সদস্য একটি যৌথ AI মডেল ব্যবহার করে। কোনো আপডেট পুরোনো কমপ্লায়েন্স কাজে দুর্বল হলে তা স্বয়ংক্রিয়ভাবে প্রত্যাখ্যাত হয় '
      + 'এবং কারণসহ লেজারে লিপিবদ্ধ থাকে।',
  },
  {
    role: 'consortium',
    to: '/ledger',
    who: 'the consortium',
    whoBn: 'কনসোর্টিয়াম (BGMEA)',
    title: 'All of it is on here',
    titleBn: 'সবকিছুর অপরিবর্তনীয় ইতিহাস এখানে',
    body:
      'The upload, the request, the approval, the checks and the refusal. Five organisations '
      + 'hold a copy. None of them can change it later.',
    bodyBn:
      'আপলোড, অনুরোধ, অনুমোদন, যাচাই এবং প্রত্যাখ্যান সবই এখানে সংরক্ষিত। '
      + 'পাঁচটি প্রতিষ্ঠান একই কপি ধারণ করে; কেউ পরে এটি বদলাতে পারে না।',
  },
];

/**
 * Part two: the rest of the system.
 *
 * Offered at the end of part one and easy to skip. These are the screens that
 * matter to somebody who has decided the idea works and now wants to know what
 * else is in the box.
 */
export const TOUR_MORE: TourStep[] = [
  {
    role: 'factory',
    to: '/factory/records',
    who: 'the factory',
    whoBn: 'কারখানা (Factory)',
    title: 'Look inside a document',
    titleBn: 'নথির ভেতরের সারি দেখুন',
    body:
      'Open any document to see its rows. The factory sees everything. A buyer sees only '
      + 'the columns it was given. Nobody outside the factory sees a worker\u2019s name.',
    bodyBn:
      'যেকোনো নথি খুলে তার সারিগুলো দেখুন। কারখানা সব তথ্য দেখে। '
      + 'বায়ার কেবল অনুমোদিত কলাম দেখে। কারখানার বাইরে কেউ কর্মীর ব্যক্তিগত নাম দেখতে পায় না।',
    todo: 'Open a document.',
    todoBn: 'যেকোনো একটি নথি খুলুন।',
  },
  {
    role: 'buyer',
    to: '/buyer/portal',
    who: 'a buyer',
    whoBn: 'বায়ার (Buyer)',
    title: 'Ask for several figures at once',
    titleBn: 'একসাথে একাধিক কলামের অনুরোধ করুন',
    body:
      'Tick several figures and send them together. Each one is still its own permission. '
      + 'The factory can refuse any of them.',
    bodyBn:
      'একাধিক কলাম নির্বাচন করে একসাথে অনুরোধ পাঠান। প্রতিটি কলামের আলাদা অনুমতি তৈরি হয়। '
      + 'কারখানা চাইলে যেকোনো একটি বাতিল করতে পারে।',
    todo: 'Tick two or three figures and send them.',
    todoBn: 'দুই বা তিনটি কলাম নির্বাচন করে অনুরোধ পাঠান।',
  },
  {
    role: 'factory',
    to: '/factory/access',
    who: 'the factory',
    whoBn: 'কারখানা (Factory)',
    title: 'Answer them together, or one by one',
    titleBn: 'একসাথে বা আলাদাভাবে সিদ্ধান্ত নিন',
    body:
      'Approve the whole set with one press, or refuse one figure with a reason. '
      + 'If one fails, the rest still go through.',
    bodyBn:
      'এক ক্লিকে পুরো সেট অনুমোদন করুন, অথবা কারণ দেখিয়ে নির্দিষ্ট একটি তথ্য প্রত্যাখ্যান করুন। '
      + 'একটি বাদ পড়লেও বাকিগুলো সঠিকভাবে সম্পন্ন হয়।',
    todo: 'Approve a set, or refuse one figure.',
    todoBn: 'একটি সেট অনুমোদন করুন বা একটি কলাম প্রত্যাখ্যান করুন।',
  },
  {
    role: 'buyer',
    to: '/buyer/portal',
    who: 'a buyer',
    whoBn: 'বায়ার (Buyer)',
    title: 'Come back for more',
    titleBn: 'একই নথি থেকে আরও তথ্য চান',
    body:
      'Any permission can start a new request for the same factory, document type and month. '
      + 'Nothing has to be typed twice.',
    bodyBn:
      'বিদ্যমান যেকোনো অনুমতি থেকেই একই কারখানা, নথির ধরন ও মাসের জন্য নতুন অনুরোধ শুরু করা যায়। '
      + 'কোনো তথ্য দুইবার টাইপ করতে হয় না।',
  },
  {
    role: 'auditor',
    to: '/factory/records',
    who: 'an auditor',
    whoBn: 'অডিটর (Auditor)',
    title: 'An auditor does not have to ask',
    titleBn: 'অডিটরের আলাদা অনুমতি চাওয়ার প্রয়োজন নেই',
    body:
      'An auditor can open any document without asking. Columns that name a person stay closed.',
    bodyBn:
      'স্বাধীন অডিটর অনুরোধ ছাড়াই যেকোনো নথি পরিদর্শন করতে পারেন। তবে কর্মীদের ব্যক্তিগত পরিচয় গোপন থাকে।',
    todo: 'Open any document.',
    todoBn: 'যেকোনো একটি নথি খুলুন।',
  },
  {
    role: 'auditor',
    to: '/factory/records',
    who: 'an auditor',
    whoBn: 'অডিটর (Auditor)',
    title: 'Reading is not checking',
    titleBn: 'শুধু দেখা আর যাচাই করা এক নয়',
    body:
      'Reading writes nothing. A check writes a receipt on the ledger. So a check still needs '
      + 'a permission from the factory.',
    bodyBn:
      'শুধু নথি পড়লে লেজারে কিছু লেখা হয় না। কিন্তু আনুষ্ঠানিক যাচাই লেজারে রিসিট যুক্ত করে, তাই এর জন্য অনুমতি প্রয়োজন।',
    todo: 'Open a document and check every row.',
    todoBn: 'একটি নথি খুলুন এবং প্রতিটি সারি যাচাই করুন।',
  },
  {
    role: 'auditor',
    to: '/factory/records',
    who: 'an auditor',
    whoBn: 'অডিটর (Auditor)',
    title: 'Sign off on what you read',
    titleBn: 'পরিদর্শন শেষে অডিট স্বাক্ষর দিন',
    body:
      'At the foot of any document you can confirm your review. It becomes its own document, '
      + 'with your name on it.',
    bodyBn:
      'যেকোনো নথির নিচে আপনার পর্যালোচনা নিশ্চিত করে স্বাক্ষর দিন। এটি আপনার নামে একটি স্থায়ী রেকর্ড হিসেবে সংরক্ষিত হয়।',
    todo: 'Open a document, scroll down, and sign.',
    todoBn: 'একটি নথি খুলুন, নিচে স্ক্রল করুন এবং স্বাক্ষর করুন।',
  },
  {
    role: 'factory',
    to: '/periods',
    who: 'the factory',
    whoBn: 'কারখানা (Factory)',
    title: 'Close a month',
    titleBn: 'মাস সমাপনী সিল সম্পন্ন করুন',
    body:
      'Closing fixes how many documents a month holds. A late document shows as a correction. '
      + 'You can also share documents from here.',
    bodyBn:
      'মাস বন্ধ করলে ওই মাসের মোট নথির সংখ্যা স্থির হয়ে যায়। পরে কোনো নথি যোগ করলে তা সংশোধন হিসেবে চিহ্নিত থাকে। '
      + 'এখান থেকেই নথি শেয়ার করা যায়।',
    todo: 'Press "Close this month" and read the panel first.',
    todoBn: 'মাস বন্ধ করার প্যানেলটি খুলে নির্দেশনা পড়ুন।',
  },
  {
    role: 'consortium',
    to: '/governance',
    who: 'the consortium',
    whoBn: 'কনসোর্টিয়াম (BGMEA)',
    title: 'Members vote',
    titleBn: 'সদস্যদের যৌথ ভোটিং',
    body:
      'A new member needs the others to agree. When the vote passes, the member is added '
      + 'to the ledger straight away.',
    bodyBn:
      'নতুন সদস্য যুক্ত হতে অন্য সদস্যদের সম্মতি লাগে। ভোট পাস হলেই সদস্যটি সরাসরি লেজারে যুক্ত হয়ে যায়।',
    todo: 'Agree to the membership proposal.',
    todoBn: 'সদস্যপদ প্রস্তাবনায় সমর্থন দিন।',
  },
  {
    role: 'consortium',
    to: '/anchor',
    who: 'the consortium',
    whoBn: 'কনসোর্টিয়াম (BGMEA)',
    title: 'Prove something is not there',
    titleBn: 'কোনো সনদ জারি না হওয়ার প্রমাণ',
    body:
      'You can prove a certificate was never issued. The other side can check it for itself.',
    bodyBn:
      'একটি নির্দিষ্ট সনদপত্র কখনোই জারি করা হয়নি তাও গাণিতিকভাবে প্রমাণ করা যায় এবং অন্য পক্ষ নিজেই তা যাচাই করতে পারে।',
    todo: 'Try a certificate that was never filed.',
    todoBn: 'কখনোই দাখিল না হওয়া একটি সনদ নম্বর পরীক্ষা করুন।',
  },
  {
    role: 'consortium',
    to: '/model/registry',
    who: 'the consortium',
    whoBn: 'কনসোর্টিয়াম (BGMEA)',
    title: 'Every version of the AI model',
    titleBn: 'AI মডেলের প্রতিটি সংস্করণ',
    body:
      'Approved and refused, in order. Each was tested on problems fixed before the round began.',
    bodyBn:
      'অনুমোদিত ও প্রত্যাখ্যাত সব সংস্করণ ক্রমানুসারে সংরক্ষিত। প্রতিটি সংস্করণ পূর্বনির্ধারিত মানদণ্ডে পরীক্ষিত।',
  },
  {
    role: 'regulator',
    to: '/regulator',
    who: 'a regulator',
    whoBn: 'নিয়ন্ত্রক সংস্থা (Regulator)',
    title: 'What a regulator sees',
    titleBn: 'নিয়ন্ত্রক সংস্থা যা দেখতে পায়',
    body:
      'Counts and votes, and no factory document. The closed parts are still shown, with the reason.',
    bodyBn:
      'সামগ্রিক সংখ্যা ও ভোটের তথ্য দৃশ্যমান, তবে কারখানার কোনো নথি নয়। গোপন অংশগুলো কারণসহ স্পষ্টভাবে চিহ্নিত থাকে।',
  },
  {
    role: 'regulator',
    to: '/anchor',
    who: 'a regulator',
    whoBn: 'নিয়ন্ত্রক সংস্থা (Regulator)',
    title: 'What a regulator can check',
    titleBn: 'নিয়ন্ত্রক সংস্থা যা যাচাই করতে পারে',
    body:
      'A regulator can check that nothing was altered. It can do this without reading any document.',
    bodyBn:
      'কোনো নথি না পড়েই নিয়ন্ত্রক সংস্থা নিশ্চিত করতে পারে যে লেজারের কোনো তথ্য পরিবর্তন বা ট্যাম্পার করা হয়নি।',
  },
];

/* ------------------------------------------------------------------ store -- */

const KEY = 'breadcrumbs.tour';

export type TourPart = 'main' | 'more';

interface TourState {
  active: boolean;
  step: number;
  /** Which script is running. Part two is opt-in at the end of part one. */
  part: TourPart;
}

const SCRIPTS: Record<TourPart, TourStep[]> = { main: TOUR, more: TOUR_MORE };

function read(): TourState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { active: false, step: 0, part: 'main' };
    const parsed = JSON.parse(raw) as TourState;
    const part: TourPart = parsed.part === 'more' ? 'more' : 'main';
    // A script edit must never strand a returning visitor past the last step.
    const step = Math.min(Math.max(parsed.step | 0, 0), SCRIPTS[part].length - 1);
    return { active: Boolean(parsed.active), step, part };
  } catch {
    return { active: false, step: 0, part: 'main' };
  }
}

let state: TourState = read();
const listeners = new Set<() => void>();

function set(next: TourState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* the tour lives for this page only */
  }
  listeners.forEach((l) => l());
}

export const startTour = (part: TourPart = 'main') => set({ active: true, step: 0, part });
export const endTour = () => set({ active: false, step: 0, part: 'main' });
export const goToStep = (i: number) =>
  set({
    ...state,
    active: true,
    step: Math.min(Math.max(i, 0), SCRIPTS[state.part].length - 1),
  });

/** The steps of whichever part is running. */
export const stepsOf = (part: TourPart): TourStep[] => SCRIPTS[part];

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useTour(): TourState & { current: TourStep; total: number; steps: TourStep[] } {
  const s = useSyncExternalStore(
    subscribe,
    () => state,
    () => ({ active: false, step: 0, part: 'main' as TourPart }),
  );
  const steps = SCRIPTS[s.part];
  return { ...s, steps, current: steps[s.step], total: steps.length };
}
