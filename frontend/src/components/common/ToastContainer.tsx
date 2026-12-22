import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';

export function ToastContainer() {
  const toast = useMileHuntStore((s) => s.toast);
  const hideToast = useMileHuntStore((s) => s.hideToast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      hideToast();
    }, 3000);
    return () => clearTimeout(timer);
  }, [toast, hideToast]);

  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed right-4 bottom-20 left-4 z-[80] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium text-white shadow-2xl sm:right-6 sm:left-auto md:bottom-6 animate-fade-up ${
        isError
          ? 'border-rose-400 bg-rose-600'
          : 'border-[#0E2239]/20 bg-[#0E2239]'
      }`}
    >
      <div className="flex items-center gap-2.5">
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-white" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F25C19]" />
        )}
        <span>{toast.message}</span>
      </div>
      <button
        type="button"
        onClick={hideToast}
        aria-label="Close notification"
        className="cursor-pointer rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
