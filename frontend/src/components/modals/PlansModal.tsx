import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Loader2, X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type { PlanDefinition } from '../../types';

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => {
    open: () => void;
    on: (event: string, handler: (err: unknown) => void) => void;
  };
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as RazorpayWindow).Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    ) as HTMLScriptElement | null;
    if (existing) {
      if (existing.dataset.failed === 'true') {
        existing.remove();
      } else {
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener('error', () => {
          existing.dataset.failed = 'true';
          resolve(false);
        }, { once: true });
        return;
      }
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      script.dataset.failed = 'true';
      script.remove();
      resolve(false);
    };
    document.body.appendChild(script);
  });
}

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
  const plans = useMileHuntStore((s) => s.plans);
  const plansLoading = useMileHuntStore((s) => s.plansLoading);
  const plansError = useMileHuntStore((s) => s.plansError);
  const paymentsConfigured = useMileHuntStore((s) => s.paymentsConfigured);
  const razorpayKeyId = useMileHuntStore((s) => s.razorpayKeyId);
  const currentPlan = useMileHuntStore((s) => s.currentPlan);
  const fetchPlans = useMileHuntStore((s) => s.fetchPlans);
  const fetchMyPlan = useMileHuntStore((s) => s.fetchMyPlan);
  const createPaymentOrder = useMileHuntStore((s) => s.createPaymentOrder);
  const verifyPayment = useMileHuntStore((s) => s.verifyPayment);
  const showToast = useMileHuntStore((s) => s.showToast);

  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchPlans();
    if (isAuthenticated) {
      void fetchMyPlan();
    }
  }, [isAuthenticated, fetchPlans, fetchMyPlan]);

  const isTestMode = Boolean(razorpayKeyId?.startsWith('rzp_test_'));

  const handleSelectPlan = async (plan: PlanDefinition) => {
    setError(null);
    if (plan.code === 'free') {
      setOpen(false);
      return;
    }
    if (!isAuthenticated || !user) {
      setOpen(false);
      showToast('Please log in to subscribe to a plan.', 'error');
      navigate('/login');
      return;
    }
    if (!paymentsConfigured) {
      setError('Razorpay payments are not configured on the server yet.');
      return;
    }

    setBusyPlan(plan.code);
    try {
      const sdkReady = await loadRazorpayScript();
      if (!sdkReady || !(window as RazorpayWindow).Razorpay) {
        setError('Could not load Razorpay Checkout. Check your connection.');
        return;
      }

      const order = await createPaymentOrder(plan.code);
      const RazorpayCtor = (window as RazorpayWindow).Razorpay!;

      const checkout = new RazorpayCtor({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'MileHunt',
        description: `${order.plan.name} (${order.plan.interval})`,
        order_id: order.orderId,
        prefill: {
          name: user.name,
          email: user.email,
        },
        theme: { color: '#F25C19' },
        handler: async (response: RazorpayHandlerResponse) => {
          try {
            await verifyPayment(response);
            setOpen(false);
          } catch (err) {
            setError(
              err instanceof Error
                ? err.message
                : 'Payment signature verification failed.'
            );
          }
        },
      });

      checkout.on('payment.failed', () => {
        setError('Payment failed or was cancelled.');
      });
      checkout.open();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to start payment checkout.'
      );
    } finally {
      setBusyPlan(null);
    }
  };

  return (
    <div
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E2239]/45 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mh-card flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl animate-fade-up"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#0E2239]">
              MileHunt Plans
            </h2>
            <p className="text-xs text-slate-500">
              {paymentsConfigured
                ? isTestMode
                  ? 'Secure payments via Razorpay (Test Mode)'
                  : 'Secure payments via Razorpay'
                : 'Payments are not configured on the server yet.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close plans"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mx-6 mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700"
          >
            {error}
          </div>
        )}

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-6 sm:grid-cols-3">
          {plansLoading ? (
            <div className="col-span-full flex flex-col items-center gap-2 py-8 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#F25C19]" />
              <p className="text-xs font-medium text-slate-500">
                Loading plans...
              </p>
            </div>
          ) : plansError ? (
            <div className="col-span-full flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-xs font-semibold text-rose-700">{plansError}</p>
              <button
                type="button"
                onClick={() => void fetchPlans()}
                className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0E2239] hover:border-[#0E2239]"
              >
                Retry
              </button>
            </div>
          ) : plans.length === 0 ? (
            <div className="col-span-full py-8 text-center text-xs font-medium text-slate-500">
              No plans available right now.
            </div>
          ) : (
            plans.map((plan) => {
              const isCurrent = currentPlan === plan.code;
              const isPopular = plan.code === 'seeker_pass';
              const isBusy = busyPlan === plan.code;
              const roleMismatch =
                isAuthenticated &&
                user &&
                ((plan.code === 'seeker_pass' && user.role !== 'seeker') ||
                  (plan.code === 'recruiter_pass' && user.role !== 'recruiter'));
              return (
                <div
                  key={plan.code}
                  className={`flex flex-col justify-between rounded-2xl p-5 ${
                    isPopular
                      ? 'border-2 border-[#F25C19] bg-[#F25C19]/[0.03] shadow-sm'
                      : 'border border-[#E2E8F0] bg-white'
                  }`}
                >
                  <div>
                    {isPopular && (
                      <span className="rounded-full bg-[#F25C19] px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                        Most Popular
                      </span>
                    )}
                    <h3
                      className={`${isPopular ? 'mt-2' : ''} font-display text-base font-bold text-[#0E2239]`}
                    >
                      {plan.name}
                    </h3>
                    <p
                      className={`mt-1 font-display text-2xl font-extrabold ${
                        isPopular ? 'text-[#F25C19]' : 'text-[#0E2239]'
                      }`}
                    >
                      ₹{plan.priceInr}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        {plan.interval}
                      </span>
                    </p>
                    <p className="mt-2 text-xs text-slate-600">
                      {plan.description}
                    </p>
                    <ul className="mt-3 space-y-1.5 text-[11px] text-slate-600">
                      {plan.benefits.map((b) => (
                        <li key={b} className="flex items-start gap-1.5">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    disabled={
                      isCurrent ||
                      isBusy ||
                      Boolean(roleMismatch) ||
                      (plan.code !== 'free' && !paymentsConfigured)
                    }
                    onClick={() => void handleSelectPlan(plan)}
                    className={`mt-5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${
                      isPopular
                        ? 'btn-orange font-nav'
                        : plan.code === 'recruiter_pass'
                          ? 'bg-[#0E2239] text-white hover:bg-[#13294B]'
                          : 'border border-[#E2E8F0] text-[#0E2239] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>
                      {isCurrent
                        ? 'Current Plan'
                        : plan.code === 'free'
                          ? 'Free Tier'
                          : roleMismatch
                            ? plan.code === 'seeker_pass'
                              ? 'Seekers Only'
                              : 'Recruiters Only'
                            : `Upgrade to ${plan.name}`}
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
