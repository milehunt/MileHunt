import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Check, ShieldCheck, X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import { PhoneVerifyModal } from './PhoneVerifyModal';

type PlanAudience = 'employers' | 'seekers';
type BillingCycle = 'monthly' | 'annual';

interface TierPlan {
  id: string;
  name: string;
  subtitle?: string;
  monthlyPriceInr: number;
  annualMonthlyInr: number;
  annualTotalInr?: number;
  isCustom?: boolean;
  mostPopular?: boolean;
  features: string[];
  ctaLabel: string;
  isContactSales?: boolean;
  isVerifyCard?: boolean;
}

const EMPLOYER_PLANS: TierPlan[] = [
  {
    id: 'employer-free',
    name: 'Free Starter',
    subtitle: 'For small trials',
    monthlyPriceInr: 0,
    annualMonthlyInr: 0,
    features: [
      '15 Days Validity',
      'Up to 25 Applicant Views',
      'No Resume Access',
      '1 User',
      'Email Support',
    ],
    ctaLabel: 'Start Free',
  },
  {
    id: 'employer-growth',
    name: 'Growth',
    monthlyPriceInr: 499,
    annualMonthlyInr: 399,
    annualTotalInr: 4788,
    mostPopular: true,
    features: [
      '30 Days Validity',
      'Unlimited Applicant Views',
      '30 CV Unlocks / mo',
      '1 Featured Job',
      '2 Users',
      'Email & Chat Support',
    ],
    ctaLabel: 'Choose Growth',
  },
  {
    id: 'verify-account',
    name: 'Verify Account',
    subtitle: 'Mobile Verification',
    monthlyPriceInr: 0,
    annualMonthlyInr: 0,
    isVerifyCard: true,
    features: [
      'Verify your mobile number with OTP',
      'Get a trusted Verified badge on your account',
      'Stronger account security via SMS',
      'Higher trust from candidates & recruiters',
      'One-time quick verification',
    ],
    ctaLabel: 'Verify Mobile',
  },
  {
    id: 'employer-enterprise',
    name: 'Enterprise',
    subtitle: 'or Custom pricing',
    monthlyPriceInr: 3999,
    annualMonthlyInr: 3199,
    isCustom: true,
    features: [
      '60 Days Validity',
      'Unlimited Applicant Views',
      '500+ CV Unlocks / mo',
      'Priority Placement',
      'Unlimited Users',
      'Dedicated Manager + API',
    ],
    ctaLabel: 'Contact Sales',
    isContactSales: true,
  },
];

const SEEKER_PLANS: TierPlan[] = [
  {
    id: 'seeker-free',
    name: 'Free Starter',
    subtitle: 'For individual job seekers',
    monthlyPriceInr: 0,
    annualMonthlyInr: 0,
    features: [
      'Create 1 Professional CV / Profile',
      'Apply up to 5 jobs per month',
      'Standard Search & Filter',
      'Basic Profile Visibility',
      'Email Support',
    ],
    ctaLabel: 'Get Started',
  },
  {
    id: 'seeker-career-boost',
    name: 'Career Boost',
    subtitle: 'For active job hunters',
    monthlyPriceInr: 249,
    annualMonthlyInr: 199,
    annualTotalInr: 2388,
    mostPopular: true,
    features: [
      'Unlimited Job Applications',
      'Priority Application Review',
      'Featured Candidate Tag (30 Days)',
      'Profile View Notifications',
      'AI Resume Reviewer & Cover Letter Builder',
      'Direct Chat with Hiring Managers',
    ],
    ctaLabel: 'Upgrade Now',
  },
  {
    id: 'seeker-premium-elite',
    name: 'Premium Elite',
    subtitle: 'Maximum visibility & mentorship',
    monthlyPriceInr: 599,
    annualMonthlyInr: 479,
    annualTotalInr: 5748,
    features: [
      'Everything in Career Boost',
      '1-on-1 Mock Interview Session',
      'Top-tier Profile Placement to Recruiters',
      'Access to Exclusive / Hidden Jobs',
      'Salary Insights & Benchmark Reports',
      'Dedicated Career Advisory Support',
    ],
    ctaLabel: 'Choose Premium',
  },
  {
    id: 'seeker-placement-plus',
    name: 'Placement Plus',
    subtitle: 'Full career acceleration program',
    monthlyPriceInr: 1299,
    annualMonthlyInr: 1039,
    annualTotalInr: 12468,
    features: [
      'Everything in Premium Elite',
      'Guaranteed Recruiter Direct Referrals',
      'Professional Resume Makeover',
      'LinkedIn Profile Optimization',
      'Mock Interviews & Skill Assessments',
      'Priority WhatsApp & Call Support',
    ],
    ctaLabel: 'Choose Placement Plus',
  },
];

export function PlansModal() {
  const open = useMileHuntStore((s) => s.plansModalOpen);
  if (!open) return null;
  return <PlansModalContent />;
}

function PlansModalContent() {
  const navigate = useNavigate();
  const setOpen = useMileHuntStore((s) => s.setPlansModalOpen);
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const user = useMileHuntStore((s) => s.user);
  const selectedPlan = useMileHuntStore((s) => s.selectedPlan);
  const selectSubscriptionPlan = useMileHuntStore(
    (s) => s.selectSubscriptionPlan
  );
  const showToast = useMileHuntStore((s) => s.showToast);

  const isAdmin = isAuthenticated && user?.role === 'admin';
  const isRecruiter = isAuthenticated && user?.role === 'recruiter';

  const [adminAudience, setAdminAudience] = useState<PlanAudience>('employers');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);

  const isPhoneVerified = Boolean(user?.is_phone_verified);

  const activeAudience: PlanAudience = isAdmin
    ? adminAudience
    : isRecruiter
      ? 'employers'
      : 'seekers';

  const plans = activeAudience === 'employers' ? EMPLOYER_PLANS : SEEKER_PLANS;

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [setOpen]);

  const handlePlanAction = (plan: TierPlan) => {
    if (plan.isVerifyCard) {
      if (isPhoneVerified) return;
      if (!isAuthenticated || !user) {
        setOpen(false);
        showToast('Please log in to verify your mobile number.', 'error');
        navigate('/login');
        return;
      }
      setVerifyModalOpen(true);
      return;
    }

    if (plan.isContactSales) {
      setOpen(false);
      navigate('/contact');
      return;
    }

    if (!isAuthenticated || !user) {
      setOpen(false);
      showToast('Please log in to select a subscription plan.', 'error');
      navigate('/login');
      return;
    }

    selectSubscriptionPlan({
      id: plan.id,
      name: plan.name,
      audience: activeAudience,
      billingCycle,
    });
  };

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Subscription Plans"
      onClick={() => setOpen(false)}
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#0E2239]/50 p-3 backdrop-blur-xs sm:p-5 dark:bg-black/70"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-up flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-[#262e3d] dark:bg-[#0f141c]"
      >
        {/* Top Header Row */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-7 dark:border-[#262e3d] dark:bg-[#161b26]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-400">
              <Briefcase className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#0E2239] sm:text-xl dark:text-white">
                Subscription Plans
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeAudience === 'employers'
                  ? 'Employer hiring plans built for growing teams'
                  : 'Career acceleration plans for job seekers'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Admin-only segmented toggle */}
            {isAdmin && (
              <div
                role="tablist"
                aria-label="Plan audience"
                className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-[#262e3d] dark:bg-[#0f141c]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={adminAudience === 'employers'}
                  onClick={() => setAdminAudience('employers')}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    adminAudience === 'employers'
                      ? 'bg-[#4F46E5] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0E2239] dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  Employers
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={adminAudience === 'seekers'}
                  onClick={() => setAdminAudience('seekers')}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    adminAudience === 'seekers'
                      ? 'bg-[#4F46E5] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0E2239] dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  Job Seekers
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close plans"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-7">
          {/* Billing Cycle Toggle */}
          <div className="mb-8 flex flex-wrap items-center justify-center gap-3">
            <span
              className={`text-sm font-semibold transition ${
                billingCycle === 'monthly'
                  ? 'text-[#0E2239] dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Monthly
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={billingCycle === 'annual'}
              aria-label="Toggle annual billing"
              onClick={() =>
                setBillingCycle((c) => (c === 'monthly' ? 'annual' : 'monthly'))
              }
              className={`relative inline-flex h-7 w-13 cursor-pointer items-center rounded-full transition-colors ${
                billingCycle === 'annual'
                  ? 'bg-[#4F46E5]'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  billingCycle === 'annual' ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>

            <span
              className={`text-sm font-semibold transition ${
                billingCycle === 'annual'
                  ? 'text-[#0E2239] dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Annual
            </span>

            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
              Save 20%
            </span>
          </div>

          {/* 4-Card Responsive Grid */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan) => {
              const price =
                billingCycle === 'annual'
                  ? plan.annualMonthlyInr
                  : plan.monthlyPriceInr;
              const isCurrent =
                !plan.isVerifyCard &&
                isAuthenticated &&
                selectedPlan?.id === plan.id &&
                selectedPlan?.billingCycle === billingCycle;

              return (
                <div
                  key={plan.id}
                  className={`relative flex h-full flex-col rounded-2xl p-5 transition ${
                    plan.mostPopular
                      ? 'border-2 border-[#4F46E5] bg-indigo-50/30 shadow-md shadow-indigo-500/10 dark:border-indigo-400 dark:bg-[#161b26] dark:shadow-indigo-500/10'
                      : plan.isVerifyCard && isPhoneVerified
                        ? 'border border-green-200 bg-green-50/40 shadow-xs dark:border-green-500/30 dark:bg-[#161b26]'
                        : 'border border-slate-200 bg-white shadow-xs dark:border-[#262e3d] dark:bg-[#161b26]'
                  }`}
                >
                  {plan.mostPopular && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#4F46E5] px-3 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-xs dark:bg-indigo-500">
                      Most Popular
                    </span>
                  )}

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-1.5 font-display text-lg font-extrabold text-[#0E2239] dark:text-white">
                        {plan.isVerifyCard && (
                          <ShieldCheck
                            className={`h-5 w-5 shrink-0 ${
                              isPhoneVerified
                                ? 'text-green-600 dark:text-green-400'
                                : 'text-[#4F46E5] dark:text-indigo-400'
                            }`}
                          />
                        )}
                        <span>{plan.name}</span>
                      </h3>
                      {plan.subtitle && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {plan.subtitle}
                        </p>
                      )}
                    </div>
                    {isCurrent && (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                        Current Plan
                      </span>
                    )}
                    {plan.isVerifyCard && isPhoneVerified && (
                      <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700 dark:bg-green-500/20 dark:text-green-300">
                        Verified
                      </span>
                    )}
                  </div>

                  {/* Price / Description Block */}
                  {plan.isVerifyCard ? (
                    <div className="mt-4">
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        Verify your mobile number with OTP to get a verified
                        badge.
                      </p>
                      {isPhoneVerified && user?.phone_number ? (
                        <p className="mt-1 text-[11px] font-semibold text-green-700 dark:text-green-400">
                          +91 {user.phone_number}
                        </p>
                      ) : (
                        <p className="mt-1 text-[11px] text-transparent select-none">
                          &nbsp;
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-4">
                      <div className="flex flex-wrap items-baseline gap-1">
                        <span className="font-display text-2xl font-extrabold text-[#0E2239] dark:text-white">
                          {plan.isCustom
                            ? `Custom / ₹${price.toLocaleString('en-IN')}+`
                            : `₹${price.toLocaleString('en-IN')}`}
                        </span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          / month
                        </span>
                      </div>
                      {billingCycle === 'annual' && price > 0 ? (
                        <p className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          {plan.annualTotalInr
                            ? `Billed annually (₹${plan.annualTotalInr.toLocaleString('en-IN')} / yr)`
                            : 'Billed annually'}
                        </p>
                      ) : (
                        <p className="mt-1 text-[11px] text-transparent select-none">
                          &nbsp;
                        </p>
                      )}
                    </div>
                  )}

                  {/* Features List */}
                  <ul className="mt-5 flex-1 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            plan.mostPopular
                              ? 'text-[#4F46E5] dark:text-indigo-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        />
                        <span className="leading-snug">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Bottom-aligned CTA */}
                  {plan.isVerifyCard ? (
                    <button
                      type="button"
                      disabled={isPhoneVerified}
                      onClick={() => handlePlanAction(plan)}
                      className={`mt-6 flex min-h-[42px] w-full items-center justify-center rounded-xl px-4 text-xs font-bold transition ${
                        isPhoneVerified
                          ? 'cursor-default bg-green-600 text-white opacity-100'
                          : 'cursor-pointer bg-[#4F46E5] text-white shadow-sm hover:bg-indigo-700 active:scale-[0.98] dark:bg-indigo-500 dark:hover:bg-indigo-400'
                      }`}
                    >
                      {isPhoneVerified ? '✓ Verified' : 'Verify Mobile'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isCurrent}
                      onClick={() => handlePlanAction(plan)}
                      className={`mt-6 flex min-h-[42px] w-full cursor-pointer items-center justify-center rounded-xl px-4 text-xs font-bold transition active:scale-[0.98] disabled:cursor-default disabled:opacity-80 ${
                        isCurrent
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : plan.mostPopular
                            ? 'bg-[#4F46E5] text-white shadow-sm hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400'
                            : 'border border-slate-300 bg-white text-[#0E2239] hover:border-[#4F46E5] hover:text-[#4F46E5] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100 dark:hover:border-indigo-400 dark:hover:text-indigo-300'
                      }`}
                    >
                      {isCurrent ? 'Current Plan' : plan.ctaLabel}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {typeof document !== 'undefined' ? createPortal(modal, document.body) : modal}
      <PhoneVerifyModal
        open={verifyModalOpen}
        onClose={() => setVerifyModalOpen(false)}
      />
    </>
  );
}
