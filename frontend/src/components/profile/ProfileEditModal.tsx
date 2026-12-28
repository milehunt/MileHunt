import { useEffect, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X } from 'lucide-react';

interface ProfileEditModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  saving?: boolean;
  saveLabel?: string;
  hideFooter?: boolean;
  maxWidthClass?: string;
  onClose: () => void;
  onSubmit?: (e: FormEvent) => void;
  children: ReactNode;
}

export function ProfileEditModal({
  open,
  title,
  subtitle,
  saving = false,
  saveLabel = 'Save Changes',
  hideFooter = false,
  maxWidthClass = 'md:max-w-lg',
  onClose,
  onSubmit,
  children,
}: ProfileEditModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const content = (
    <>
      {/* Drag indicator on mobile bottom sheet */}
      <div className="flex justify-center pt-2.5 md:hidden">
        <span className="h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
      </div>

      {/* Header */}
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-[#262e3d]">
        <div>
          <h2 className="font-display text-base font-extrabold text-[#0E2239] sm:text-lg dark:text-white">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${title}`}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {children}
      </div>

      {/* Footer */}
      {!hideFooter && (
        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50/80 px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] md:pb-3.5 dark:border-[#262e3d] dark:bg-[#111620]">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="font-nav min-h-[40px] cursor-pointer rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-[#0E2239] transition hover:border-slate-300 disabled:opacity-60 dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-200 dark:hover:border-slate-500"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-orange font-nav inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-5 text-xs font-semibold shadow-sm transition active:scale-[0.98] disabled:opacity-60"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{saving ? 'Saving...' : saveLabel}</span>
          </button>
        </div>
      )}
    </>
  );

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-[#0E2239]/50 backdrop-blur-xs md:items-center md:p-4 dark:bg-black/65"
    >
      {onSubmit ? (
        <form
          onSubmit={onSubmit}
          onClick={(e) => e.stopPropagation()}
          className={`animate-sheet-up flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl md:animate-fade-up md:max-h-[88vh] ${maxWidthClass} md:rounded-3xl dark:border-[#262e3d] dark:bg-[#161b26]`}
        >
          {content}
        </form>
      ) : (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`animate-sheet-up flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl md:animate-fade-up md:max-h-[88vh] ${maxWidthClass} md:rounded-3xl dark:border-[#262e3d] dark:bg-[#161b26]`}
        >
          {content}
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modal, document.body)
    : modal;
}
