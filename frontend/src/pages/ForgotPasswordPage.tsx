import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { useMileHuntStore } from '../store/useMileHuntStore';

const forgotSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordPage() {
  const resetPassword = useMileHuntStore((s) => s.resetPassword);
  const showToast = useMileHuntStore((s) => s.showToast);

  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const onSubmit = async (values: ForgotFormValues) => {
    try {
      await resetPassword(values.email);
      setSubmittedEmail(values.email.trim());
      setCooldown(30);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Failed to send reset link. Please try again.',
        'error'
      );
    }
  };

  const handleResend = async () => {
    if (!submittedEmail || cooldown > 0 || resending) return;
    setResending(true);
    try {
      await resetPassword(submittedEmail);
      setCooldown(30);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Failed to resend reset link. Please try again.',
        'error'
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      badgeText="Account Recovery"
      panelTitle="Reset your password safely in seconds."
      panelSubtitle="Enter the email linked to your MileHunt profile and we will send you a secure one-click recovery link."
    >
      <div className="mh-card rounded-3xl p-6 sm:p-8">
        {!submittedEmail ? (
          <>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[#0E2239]">
                Forgot password?
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Enter your email and we&apos;ll send a single-use reset link
                that expires in 30 minutes.
              </p>
            </div>

            <form
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="mt-6 space-y-4"
            >
              <div>
                <label
                  htmlFor="forgot-email"
                  className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    aria-invalid={Boolean(errors.email)}
                    placeholder="you@example.com"
                    {...register('email')}
                    className={`w-full rounded-xl border bg-white py-2.5 pr-3.5 pl-10 text-sm text-[#0E2239] placeholder:text-slate-400 focus:outline-none focus:ring-4 ${
                      errors.email
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                        : 'border-[#E2E8F0] focus:border-[#F25C19] focus:ring-[#DCE8F2]'
                    }`}
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-orange font-nav flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-md shadow-[#F25C19]/20 transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending reset link...</span>
                  </>
                ) : (
                  <>
                    <span>Send Reset Link</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E2239] hover:text-[#F25C19]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Login</span>
              </Link>
            </div>
          </>
        ) : (
          <div className="text-center animate-fade-up">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>

            <h1 className="mt-4 font-display text-2xl font-extrabold text-[#0E2239]">
              Check your email
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              If an account exists for{' '}
              <span className="font-semibold text-[#0E2239]">
                {submittedEmail}
              </span>
              , we sent a password reset link that expires in 30 minutes.
            </p>

            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={handleResend}
                disabled={cooldown > 0 || resending}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-semibold text-[#0E2239] transition hover:border-[#0E2239]/30 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#F25C19]" />
                    <span>Resending...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 text-[#F25C19]" />
                    <span>
                      {cooldown > 0
                        ? `Resend link in ${cooldown}s`
                        : 'Resend reset link'}
                    </span>
                  </>
                )}
              </button>

              <Link
                to="/login"
                className="btn-orange font-nav flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-md shadow-[#F25C19]/20"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Login</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
