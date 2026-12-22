import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { useMileHuntStore } from '../store/useMileHuntStore';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const login = useMileHuntStore((s) => s.login);
  const socialAuth = useMileHuntStore((s) => s.socialAuth);
  const showToast = useMileHuntStore((s) => s.showToast);

  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [socialLoading, setSocialLoading] = useState<'google' | 'linkedin' | null>(
    null
  );

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true,
    },
  });

  const redirectByRole = (role: 'seeker' | 'recruiter' | 'admin') => {
    if (role === 'admin') {
      navigate('/admin');
    } else if (role === 'recruiter') {
      navigate('/recruiter');
    } else {
      navigate('/jobs');
    }
  };

  const onSubmit = async (values: LoginFormValues) => {
    setFormError(null);
    try {
      const user = await login(values);
      redirectByRole(user.role);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to log in right now.';
      setFormError(message);
      showToast(message, 'error');
    }
  };

  const handleSocialLogin = async (provider: 'google' | 'linkedin') => {
    setFormError(null);
    setSocialLoading(provider);
    try {
      const user = await socialAuth(provider, 'seeker');
      redirectByRole(user.role);
    } finally {
      setSocialLoading(null);
    }
  };

  const fillDemo = (role: 'seeker' | 'recruiter' | 'admin') => {
    const emailMap = {
      seeker: 'seeker@milehunt.in',
      recruiter: 'recruiter@milehunt.in',
      admin: 'admin@milehunt.in',
    };
    setValue('email', emailMap[role], { shouldValidate: true });
    setValue('password', 'Demo@1234', { shouldValidate: true });
    setFormError(null);
  };

  return (
    <AuthLayout
      badgeText="Welcome Back"
      panelTitle="Pick up your career hunt right where you left off."
      panelSubtitle="Access your saved roles, live application tracker, and verified hiring group updates in one place."
    >
      <div className="mh-card rounded-3xl p-6 sm:p-8">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0E2239]">
            Log in to MileHunt
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Enter your credentials to access your account
          </p>
        </div>

        {/* Quick Demo Credentials Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCE8F2] bg-[#DCE8F2]/35 px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-[#0E2239]">Quick Demo Fill:</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fillDemo('seeker')}
              className="cursor-pointer rounded-full bg-white px-2.5 py-1 font-semibold text-[#0E2239] shadow-2xs transition hover:border-[#0E2239] hover:text-[#F25C19]"
            >
              Job Seeker
            </button>
            <button
              type="button"
              onClick={() => fillDemo('recruiter')}
              className="cursor-pointer rounded-full bg-[#0E2239] px-2.5 py-1 font-semibold text-white transition hover:bg-[#13294B]"
            >
              Recruiter
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin')}
              className="cursor-pointer rounded-full bg-emerald-600 px-2.5 py-1 font-semibold text-white transition hover:bg-emerald-700"
            >
              Admin
            </button>
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
          {/* Email */}
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-email"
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

          {/* Password */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[#0E2239]"
              >
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-[#F25C19] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                placeholder="Enter your password"
                {...register('password')}
                className={`w-full rounded-xl border bg-white py-2.5 pr-10 pl-10 text-sm text-[#0E2239] placeholder:text-slate-400 focus:outline-none focus:ring-4 ${
                  errors.password
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                    : 'border-[#E2E8F0] focus:border-[#F25C19] focus:ring-[#DCE8F2]'
                }`}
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

          {/* Remember Me */}
          <div className="flex items-center gap-2">
            <input
              id="login-remember"
              type="checkbox"
              {...register('rememberMe')}
              className="h-4 w-4 cursor-pointer rounded border-[#CBD5E1] accent-[#F25C19]"
            />
            <label
              htmlFor="login-remember"
              className="cursor-pointer text-xs font-medium text-slate-600"
            >
              Remember me on this device
            </label>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting || socialLoading !== null}
            className="btn-orange font-nav flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-md shadow-[#F25C19]/20 transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Log in</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E2E8F0]" />
          <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Or continue with (Demo)
          </span>
          <div className="h-px flex-1 bg-[#E2E8F0]" />
        </div>

        {/* Social Buttons (Demo) */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={isSubmitting || socialLoading !== null}
            onClick={() => handleSocialLogin('google')}
            className="flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0E2239] transition hover:border-[#0E2239]/30 hover:bg-[#F8FAFC] disabled:opacity-60"
          >
            {socialLoading === 'google' ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#F25C19]" />
            ) : (
              <span className="font-display font-extrabold text-[#F25C19]">G</span>
            )}
            <span>Google (Demo)</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting || socialLoading !== null}
            onClick={() => handleSocialLogin('linkedin')}
            className="flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0E2239] transition hover:border-[#0E2239]/30 hover:bg-[#F8FAFC] disabled:opacity-60"
          >
            {socialLoading === 'linkedin' ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#0E2239]" />
            ) : (
              <span className="font-display font-extrabold text-[#0E2239]">in</span>
            )}
            <span>LinkedIn (Demo)</span>
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-slate-600">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="font-semibold text-[#F25C19] hover:underline"
          >
            Sign up for free
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
