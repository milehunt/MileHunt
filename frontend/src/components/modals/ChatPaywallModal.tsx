import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Crown, Lock, X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';

export function ChatPaywallModal() {
  const open = useMileHuntStore((s) => s.isChatPaywallOpen);
  const close = useMileHuntStore((s) => s.closeChatPaywall);
  const setPlansModalOpen = useMileHuntStore((s) => s.setPlansModalOpen);
  const user = useMileHuntStore((s) => s.user);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);

  if (!open) return null;

  const isRecruiter = user?.role === 'recruiter';

  const handleSubscribe = () => {
    close();
    setPlansModalOpen(true);
  };

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Upgrade to Start Chatting"
      onClick={close}
      className="animate-backdrop-in fixed inset-0 z-[60] flex items-center justify-center bg-[#0E2239]/55 p-4 backdrop-blur-xs dark:bg-black/70"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-up relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26]"
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close upgrade prompt"
          className="absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 via-yellow-100 to-amber-200 text-amber-700 shadow-xs dark:from-amber-500/20 dark:via-yellow-500/15 dark:to-amber-500/25 dark:text-amber-300">
          <div className="relative">
            <Crown className="h-7 w-7" />
            <Lock className="absolute -right-1.5 -bottom-1 h-3.5 w-3.5 rounded-full bg-white p-0.5 text-amber-700 dark:bg-[#161b26] dark:text-amber-300" />
          </div>
        </div>

        <h2 className="mt-4 font-display text-xl font-extrabold text-[#0E2239] dark:text-white">
          Upgrade to Start Chatting
        </h2>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {isRecruiter ? (
            <>
              You can view threads in read-only mode on{' '}
              <strong className="text-[#0E2239] dark:text-white">
                Free Starter
              </strong>
              . Subscribe to{' '}
              <strong className="text-[#0E2239] dark:text-white">Growth</strong>{' '}
              (starting ₹499/mo) or higher to message and shortlist candidates
              directly.
            </>
          ) : (
            <>
              You can view messages in read-only mode on{' '}
              <strong className="text-[#0E2239] dark:text-white">
                Free Starter
              </strong>
              . Subscribe to{' '}
              <strong className="text-[#0E2239] dark:text-white">
                Career Boost
              </strong>{' '}
              (starting ₹249/mo) or higher to reply and chat directly with
              hiring managers.
            </>
          )}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleSubscribe}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 px-5 text-sm font-bold text-slate-950 shadow-sm transition hover:brightness-105 active:scale-[0.98]"
          >
            <Crown className="h-4 w-4" />
            <span>Subscribe Now</span>
          </button>

          <button
            type="button"
            onClick={close}
            className="font-nav min-h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-5 text-xs font-semibold text-[#0E2239] transition hover:bg-slate-100 dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200 dark:hover:bg-[#1f2736]"
          >
            View Only / Maybe Later
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modal, document.body)
    : modal;
}
