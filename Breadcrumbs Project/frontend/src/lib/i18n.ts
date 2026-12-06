import { useCallback, useSyncExternalStore } from 'react';

import { recordLabel } from './api';

export type Lang = 'en' | 'bn';

const LANG_KEY = 'breadcrumbs.lang';

function readLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

let currentLang: Lang = readLang();
const listeners = new Set<() => void>();

export function setLang(next: Lang): void {
  if (next === currentLang) return;
  currentLang = next;
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    /* session-only when storage is unavailable */
  }
  listeners.forEach((fn) => fn());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useLang(): {
  lang: Lang;
  isBn: boolean;
  setLang: (next: Lang) => void;
  toggleLang: () => void;
  tr: (en: string, bn: string) => string;
} {
  const lang = useSyncExternalStore(subscribe, () => currentLang, () => 'en' as Lang);
  const toggleLang = useCallback(
    () => setLang(currentLang === 'en' ? 'bn' : 'en'),
    [],
  );
  const tr = useCallback(
    (en: string, bn: string) => (lang === 'bn' ? bn : en),
    [lang],
  );
  return {
    lang,
    isBn: lang === 'bn',
    setLang,
    toggleLang,
    tr,
  };
}

export const RECORD_LABEL_BN: Record<string, string> = {
  payroll_register: 'বেতন রেজিস্টার (Payroll)',
  safety_inspection: 'নিরাপত্তা পরিদর্শন (Safety)',
  chemical_inventory: 'কেমিক্যাল ও ZDHC রেজিস্টার',
  machine_maintenance: 'মেশিন রক্ষণাবেক্ষণ লগ',
  production_output: 'উৎপাদন হিসাব (Production)',
  esg_utility_log: 'LEED ও ইউটিলিটি লগ (ESG)',
  compliance_certificate: 'কমপ্লায়েন্স সনদপত্র',
};

export function recordLabelLocalized(recordType: string, lang: Lang): string {
  if (lang === 'bn' && RECORD_LABEL_BN[recordType]) {
    return RECORD_LABEL_BN[recordType];
  }
  return recordLabel(recordType);
}

export const NAV_LABEL_BN: Record<string, string> = {
  Dashboard: 'ড্যাশবোর্ড',
  'Upload a document': 'নথি আপলোড করুন',
  'My documents': 'আমার নথিপত্র',
  'Sharing & permissions': 'শেয়ার ও অনুমতি',
  'Month-end closing': 'মাস সমাপনী সিল',
  'Stakeholder sync': 'স্টেকহোল্ডার সিঙ্ক',
  'Transaction history': 'লেনদেন ইতিহাস',
  'Request documents': 'নথি অনুরোধ করুন',
  'Monthly completeness': 'মাসিক সম্পূর্ণতা যাচাই',
  'Verify a document': 'নথি যাচাই করুন',
  'My audit checks': 'আমার অডিট যাচাই',
  'All documents': 'সকল নথিপত্র',
  'Members & voting': 'সদস্য ও ভোটিং',
  'AI model approvals': 'AI মডেল অনুমোদন',
  'AI model history': 'AI মডেল ইতিহাস',
  'Tamper check': 'ট্যাম্পার যাচাই',
};
