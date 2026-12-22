import { X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';

export function PlansModal() {
  const open = useMileHuntStore((s) => s.plansModalOpen);
  const setOpen = useMileHuntStore((s) => s.setPlansModalOpen);
  const showToast = useMileHuntStore((s) => s.showToast);

  if (!open) return null;

  const selectPlan = (name: string) => {
    setOpen(false);
    showToast(`${name} selected — Demo only, no real payment.`);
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
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DCE8F2] px-2.5 py-0.5 text-xs font-semibold text-[#0E2239]">
              Demo only · No real payment
            </span>
            <h2 className="mt-1 font-display text-xl font-extrabold text-[#0E2239]">
              MileHunt Plans
            </h2>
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

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-6 sm:grid-cols-3">
          <div className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div>
              <h3 className="font-display text-base font-bold text-[#0E2239]">
                Free
              </h3>
              <p className="mt-2 font-display text-2xl font-extrabold text-[#0E2239]">
                ₹0{' '}
                <span className="text-xs font-normal text-slate-500">
                  forever
                </span>
              </p>
              <p className="mt-2 text-xs text-slate-600">
                Browse verified jobs and track your applications.
              </p>
            </div>
            <button
              type="button"
              onClick={() => selectPlan('Free (₹0)')}
              className="mt-5 w-full cursor-pointer rounded-xl border border-[#E2E8F0] py-2.5 text-xs font-semibold text-[#0E2239] hover:bg-[#F8FAFC]"
            >
              Current Plan
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border-2 border-[#F25C19] bg-[#F25C19]/[0.03] p-5 shadow-sm">
            <div>
              <span className="rounded-full bg-[#F25C19] px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                Most Popular
              </span>
              <h3 className="mt-2 font-display text-base font-bold text-[#0E2239]">
                Seeker Pass
              </h3>
              <p className="mt-1 font-display text-2xl font-extrabold text-[#F25C19]">
                ₹199{' '}
                <span className="text-xs font-normal text-slate-500">/mo</span>
              </p>
              <p className="mt-2 text-xs text-slate-600">
                Priority badge, direct WhatsApp alerts &amp; resume spotlight.
              </p>
            </div>
            <button
              type="button"
              onClick={() => selectPlan('Seeker Pass (₹199/mo)')}
              className="btn-orange font-nav mt-5 w-full cursor-pointer rounded-xl py-2.5 text-xs font-semibold"
            >
              Select Seeker Pass
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div>
              <h3 className="font-display text-base font-bold text-[#0E2239]">
                Recruiter Pass
              </h3>
              <p className="mt-2 font-display text-2xl font-extrabold text-[#0E2239]">
                ₹499{' '}
                <span className="text-xs font-normal text-slate-500">/mo</span>
              </p>
              <p className="mt-2 text-xs text-slate-600">
                Unlimited job posts, candidate contacts &amp; Verified Hirer
                badge.
              </p>
            </div>
            <button
              type="button"
              onClick={() => selectPlan('Recruiter Pass (₹499/mo)')}
              className="mt-5 w-full cursor-pointer rounded-xl bg-[#0E2239] py-2.5 text-xs font-semibold text-white hover:bg-[#13294B]"
            >
              Select Recruiter Pass
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
