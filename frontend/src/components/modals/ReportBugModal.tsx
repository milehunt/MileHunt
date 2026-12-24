import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Bug, Loader2, X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';

const reportBugSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(100),
  email: z.string().trim().email('Please enter a valid email address'),
  title: z.string().trim().min(3, 'Please add a short title').max(120),
  description: z
    .string()
    .trim()
    .min(10, 'Please describe the issue in at least 10 characters')
    .max(2500, 'Description must be at most 2500 characters'),
});

type ReportBugValues = z.infer<typeof reportBugSchema>;

interface ReportBugModalProps {
  onClose: () => void;
}

export function ReportBugModal({ onClose }: ReportBugModalProps) {
  const user = useMileHuntStore((s) => s.user);
  const submitContactMessage = useMileHuntStore((s) => s.submitContactMessage);
  const [pageUrl] = useState(() => window.location.href);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ReportBugValues>({
    resolver: zodResolver(reportBugSchema),
    defaultValues: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      title: '',
      description: '',
    },
  });

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const onSubmit = async (values: ReportBugValues) => {
    setSubmitError(null);
    try {
      await submitContactMessage({
        name: values.name,
        email: values.email,
        subject: `Bug report: ${values.title}`,
        message: `${values.description}\n\nPage URL: ${pageUrl}`,
        kind: 'bug_report',
      });
      onClose();
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Unable to send your report. Please try again.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0E2239]/55 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-bug-title"
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26] sm:max-h-[calc(100dvh-2.5rem)]"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E2E8F0] px-5 py-4 dark:border-[#262e3d] sm:px-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF2EA] text-[#F25C19] dark:bg-[#F25C19]/15">
              <Bug className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="report-bug-title"
                className="font-display text-lg font-extrabold text-[#0E2239] dark:text-slate-100"
              >
                Report a bug
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Tell us what went wrong and we’ll look into it.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report a bug"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-[#0E2239] dark:hover:bg-[#1f2736] dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="min-h-0 space-y-4 overflow-y-auto px-5 py-5 sm:px-6"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="bug-report-name"
                className="mb-1.5 block text-xs font-semibold text-[#0E2239] dark:text-slate-200"
              >
                Your name
              </label>
              <input
                id="bug-report-name"
                autoComplete="name"
                {...register('name')}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0E2239] outline-none transition focus:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-100"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
              )}
            </div>
            <div>
              <label
                htmlFor="bug-report-email"
                className="mb-1.5 block text-xs font-semibold text-[#0E2239] dark:text-slate-200"
              >
                Email address
              </label>
              <input
                id="bug-report-email"
                type="email"
                autoComplete="email"
                {...register('email')}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0E2239] outline-none transition focus:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-100"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.email.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="bug-report-title-input"
              className="mb-1.5 block text-xs font-semibold text-[#0E2239] dark:text-slate-200"
            >
              Short title
            </label>
            <input
              id="bug-report-title-input"
              placeholder="What went wrong?"
              {...register('title')}
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0E2239] outline-none transition placeholder:text-slate-400 focus:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-100"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="bug-report-description"
              className="mb-1.5 block text-xs font-semibold text-[#0E2239] dark:text-slate-200"
            >
              What happened?
            </label>
            <textarea
              id="bug-report-description"
              rows={4}
              placeholder="Include the steps to reproduce the issue..."
              {...register('description')}
              className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0E2239] outline-none transition placeholder:text-slate-400 focus:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-100"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="rounded-xl bg-[#F8FAFC] px-3 py-2.5 dark:bg-[#1b2230]">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Page URL attached to your report
            </p>
            <p className="mt-1 break-all text-xs text-[#0E2239] dark:text-slate-200">
              {pageUrl}
            </p>
          </div>

          {submitError && (
            <p role="alert" className="text-sm font-medium text-rose-600">
              {submitError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 dark:border-[#262e3d]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 cursor-pointer rounded-xl px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1f2736]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#F25C19] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#df4d12] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting ? 'Sending...' : 'Send report'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
