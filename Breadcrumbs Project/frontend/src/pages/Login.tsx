import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { LangSwitch } from '../components/Shell';
import { Failed, Result } from '../components/states';
import { StartWalkthrough } from '../components/TourBar';
import { ApiError, type RoleId, type RoleOption } from '../lib/api';
import { api } from '../lib/api';
import { useLang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { TOUR } from '../lib/tour';
import { useApi } from '../lib/useApi';
import './login.css';

type RoleOptionWithMfa = RoleOption & {
  mfa_mode?: string;
  quick_login_enabled?: boolean;
};

const ROLE_CARD_BN: Record<RoleId, { label: string; person: string; org: string; summary: string }> = {
  factory: {
    label: 'কারখানা কমপ্লায়েন্স কর্মকর্তা (Factory)',
    person: 'কমপ্লায়েন্স কর্মকর্তা',
    org: 'অ্যাপেক্স টেক্সটাইল লিমিটেড',
    summary: 'নথি আপলোড করুন, কে কোন তথ্য দেখবে তা অনুমোদন করুন এবং প্রতি মাস শেষে পিরিয়ড সিল করুন।',
  },
  buyer: {
    label: 'বায়ার / আন্তর্জাতিক ব্র্যান্ড (Buyer)',
    person: 'সোর্সিং পর্যালোচক',
    org: 'প্রাইমার্ক সোর্সিং লিমিটেড',
    summary: 'কারখানার কাছে নির্দিষ্ট কলামের তথ্য চান এবং লেজার প্রমাণের মাধ্যমে সত্যতা যাচাই করুন।',
  },
  auditor: {
    label: 'স্বাধীন অডিটর (Auditor)',
    person: 'প্রধান কমপ্লায়েন্স অডিটর',
    org: 'বিভি সার্টিফিকেশন',
    summary: 'যেকোনো নথি দেখুন, একসাথে ব্যাচ যাচাই চালান এবং অডিট স্বাক্ষর সম্পন্ন করুন।',
  },
  consortium: {
    label: 'কনসোর্টিয়াম প্রশাসক (BGMEA)',
    person: 'কনসোর্টিয়াম প্রশাসক',
    org: 'বিজিএমইএ কনসোর্টিয়াম',
    summary: 'সদস্য ও নীতিমালায় ভোট দিন এবং যৌথ AI মডেলের প্রতিটি আপডেট অনুমোদন করুন।',
  },
  regulator: {
    label: 'নিয়ন্ত্রক সংস্থা (পর্যবেক্ষক)',
    person: 'নিয়ন্ত্রক পরিদর্শক',
    org: 'শ্রম অধিদপ্তর, বাংলাদেশ',
    summary: 'ভোট ও সামগ্রিক পরিসংখ্যান দেখুন এবং ট্যাম্পার যাচাই করুন (কারখানার কোনো নথি দৃশ্যমান নয়)।',
  },
};

/**
 * Choosing who you are.
 *
 * The roles come directly from `/api/auth/roles`, which is the same table the
 * capability checks enforce on the backend. Clicking any role signs in cleanly
 * in one step for frictionless evaluation; production deployments can enable
 * RFC-6238 TOTP MFA via environment variables.
 */
export default function Login() {
  const [entering, setEntering] = useState<RoleOption['role'] | null>(null);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const { signIn } = useSession();
  const { isBn, tr } = useLang();
  const navigate = useNavigate();
  const roles = useApi(() => api.roles(), []);

  const enter = async (picked: RoleOption) => {
    if (entering) return;
    setEntering(picked.role);
    setFailure(null);
    try {
      navigate(await signIn(picked), { replace: true });
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err
          : new ApiError(0, tr('Sign-in failed', 'প্রবেশ করা যায়নি')),
      );
      setEntering(null);
    }
  };

  return (
    <div className="login grain warp">
      <div className="login__inner">
        <header className="login__head">
          <div className="login__brandrow">
            <Link to="/" className="login__wordmark">Breadcrumbs</Link>
            <LangSwitch dark />
          </div>
          <p className="stamp-type login__sub">
            {tr(
              'Proving factory records without publishing them',
              'মূল ফাইল গোপন রেখেই কারখানার নথির সত্যতা প্রমাণ',
            )}
          </p>
        </header>

        <h1 className="login__title">
          {tr('Who are you signing in as?', 'আপনি কোন ভূমিকায় প্রবেশ করছেন?')}
        </h1>
        <p className="lead login__lede">
          {tr(
            'Pick a role for instant passwordless 1-click evaluation. Optional RFC-6238 TOTP MFA is supported for production.',
            'পাসওয়ার্ড ছাড়াই ১ ক্লিকে তাৎক্ষণিক মূল্যায়নের জন্য একটি ভূমিকা বেছে নিন। প্রোডাকশন সার্ভারের জন্য ঐচ্ছিক RFC-6238 TOTP সক্রিয় করা যায়।',
          )}
        </p>

        <div className="login__tour">
          <div>
            <p className="login__tourhead">
              {tr('First time here?', 'প্রথমবার দেখছেন?')}
            </p>
            <p className="small login__tournote">
              {tr(
                `${TOUR.length} guided steps across every stakeholder role, start to finish.`,
                `শুরু থেকে শেষ পর্যন্ত ${TOUR.length} ধাপে প্রতিটি স্টেকহোল্ডারের কাজ দেখুন।`,
              )}
            </p>
          </div>
          <StartWalkthrough className="btn btn--primary" />
        </div>

        <Result
          query={roles}
          pendingLabel={tr('Loading roles from the API', 'ভূমিকা তালিকা লোড হচ্ছে')}
        >
          {(options) => {
            const totpEnforced = options.some(
              (o) =>
                (o as RoleOptionWithMfa).mfa_mode === 'totp_enforced'
                || (o as RoleOptionWithMfa).quick_login_enabled === false,
            );

            return (
              <>
                {totpEnforced && (
                  <p className="small login__mfa-note" role="status">
                    {tr(
                      'Production RFC-6238 TOTP MFA is enabled on this server. Passwordless 1-click sign-in is disabled until TOTP enforcement is turned off.',
                      'এই সার্ভারে প্রোডাকশন RFC-6238 TOTP MFA চালু রয়েছে। TOTP বাধ্যবাধকতা বন্ধ না করা পর্যন্ত পাসওয়ার্ডবিহীন ১-ক্লিক প্রবেশ সীমিত থাকবে।',
                    )}
                  </p>
                )}
                <ul className="roles">
                  {options.map((r, i) => {
                    const bn = ROLE_CARD_BN[r.role];
                    return (
                      <li key={r.role}>
                        <button
                          type="button"
                          className={`role ${entering === r.role ? 'is-picked' : ''}`}
                          onClick={() => enter(r)}
                          disabled={entering !== null}
                          aria-busy={entering === r.role}
                          style={{ animationDelay: `${i * 55}ms` }}
                        >
                          <span className="role__n mono">{String(i + 1).padStart(2, '0')}</span>
                          <span className="role__body">
                            <span className="role__label">{isBn ? bn.label : r.label}</span>
                            <span className="role__org">
                              {isBn ? `${bn.person} · ${bn.org}` : `${r.person} · ${r.org}`}
                            </span>
                            <span className="role__summary">{isBn ? bn.summary : r.summary}</span>
                          </span>
                          <span className="role__go" aria-hidden="true">
                            {entering === r.role
                              ? tr('Signing in...', 'প্রবেশ হচ্ছে...')
                              : tr('Sign in', 'প্রবেশ করুন')}
                            <ArrowRight size={15} />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            );
          }}
        </Result>

        {failure && <div className="login__failure"><Failed error={failure} /></div>}

        <div className="login__actions">
          <Link to="/verify" className="login__nolink">
            {tr(
              'Have a receipt link? Check it without signing in',
              'রিসিট লিঙ্ক আছে? সাইন ইন ছাড়াই যাচাই করুন',
            )}
          </Link>
        </div>

        <p className="small login__foot">
          {tr(
            'Breadcrumbs · Enterprise Compliance & Record Verification Platform',
            'Breadcrumbs · এন্টারপ্রাইজ কমপ্লায়েন্স ও রেকর্ড যাচাইকরণ প্ল্যাটফর্ম',
          )}
        </p>
      </div>
    </div>
  );
}
