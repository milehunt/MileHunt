import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { useMileHuntStore } from '../store/useMileHuntStore';

const resetSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password is too long'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetFormValues = z.infer<typeof resetSchema>;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const resetPasswordConfirm = useMileHuntStore((s) => s.resetPasswordConfirm);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetFormValues) => {
    setFormError(null);
    try {
      await resetPasswordConfirm(token, values.password);
      setCompleted(true);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Invalid or expired password reset link.'
      );
    }
  };

  return (
    <AuthLayout
      badgeText="Account Recovery"
      panelTitle="Choose a new strong password."
      panelSubtitle="For your security, resetting your password signs out all existing sessions across every device."
    >
      <div className="mh-card rounded-3xl p-6 sm:p-8">
        {!token ? (
          <div className="text-center">
            <h1 className="font-display text-2xl font-extrabold text-[#0E2239]">
              Missing reset token
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              This password reset link is incomplete or invalid. Please request
              a new one.
            </p>
            <Link
              to="/forgot-password"
              className="btn-orange font-nav mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-md shadow-[#F25C19]/20"
            >
              <span>Request New Link</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : completed ? (
          <div className="text-center animate-fade-up">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-extrabold text-[#0E2239]">
              Password updated
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              All previous sessions have been signed out. Log in with your new
              password to continue.
            </p>
            <Link
              to="/login"
              className="btn-orange font-nav mt-6 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-md shadow-[#F25C19]/20"
            >
              <span>Go to Login</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[#0E2239]">
                Set a new password
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Enter your new password below (at least 8 characters).
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
              >
                {formError}
              </div>
            )}

            <form
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="mt-5 space-y-4"
            >
              <div>
                <label
                  htmlFor="reset-password"
                  className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
                >
                  New Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reset-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    {...register('password')}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2.5 pr-10 pl-10 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none focus:ring-4 focus:ring-[#DCE8F2]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-[#0E2239]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reset-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter your new password"
                    {...register('confirmPassword')}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2.5 pr-3.5 pl-10 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none focus:ring-4 focus:ring-[#DCE8F2]"
                  />
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-orange font-nav flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-md shadow-[#F25C19]/20 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Updating password...</span>
                  </>
                ) : (
                  <>
                    <span>Reset Password</span>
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
        )}
      </div>
    </AuthLayout>
  );
}
