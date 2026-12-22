import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { ApiError, resolveApiUrl } from '../lib/api';
import { useMileHuntStore } from '../store/useMileHuntStore';
import type { UserRole } from '../types';

const registerSchema = z
  .object({
    role: z.enum(['seeker', 'recruiter']),
    name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    email: z.string().trim().email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    terms: z.boolean().refine((val) => val === true, {
      message: 'You must accept the Terms & Conditions',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

function getPasswordStrength(password: string) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (!password) {
    return { score: 0, label: '', barColor: 'bg-slate-200', textColor: 'text-slate-400' };
  }
  if (score <= 1) {
    return { score: 1, label: 'Weak', barColor: 'bg-rose-500', textColor: 'text-rose-600' };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair', barColor: 'bg-amber-500', textColor: 'text-amber-600' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', barColor: 'bg-[#F25C19]', textColor: 'text-[#F25C19]' };
  }
  return { score: 4, label: 'Strong', barColor: 'bg-emerald-500', textColor: 'text-emerald-600' };
}

interface OtpScreenProps {
  email: string;
  initialCooldown: number;
  onVerified: (role: UserRole) => void;
  onChangeEmail: () => void;
}

function OtpVerificationStep({
  email,
  initialCooldown,
  onVerified,
  onChangeEmail,
}: OtpScreenProps) {
  const verifyOtp = useMileHuntStore((s) => s.verifyOtp);
  const resendOtp = useMileHuntStore((s) => s.resendOtp);
  const showToast = useMileHuntStore((s) => s.showToast);

  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState<number>(initialCooldown);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    // Handle multi-digit paste/autofill inside a single box
    if (cleaned.length > 1) {
      applyDigitsFrom(index, cleaned);
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    setOtpError(null);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const applyDigitsFrom = (startIndex: number, raw: string) => {
    const onlyDigits = raw.replace(/\D/g, '').slice(0, 6);
    if (!onlyDigits) return;
    setDigits((prev) => {
      const next = [...prev];
      for (let i = 0; i < 6; i += 1) {
        if (i < onlyDigits.length && startIndex === 0) {
          next[i] = onlyDigits[i];
        } else if (startIndex + i < 6 && i < onlyDigits.length) {
          next[startIndex + i] = onlyDigits[i];
        }
      }
      return next;
    });
    setOtpError(null);
    const focusIdx = Math.min(5, startIndex + onlyDigits.length - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    applyDigitsFrom(0, pasted);
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    const code = digits.join('');
    if (!/^\d{6}$/.test(code)) {
      setOtpError('Please enter all 6 digits.');
      return;
    }
    setOtpError(null);
    setSubmitting(true);
    try {
      const user = await verifyOtp(email, code);
      onVerified(user.role);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to verify code.';
      setOtpError(message);
      showToast(message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setOtpError(null);
    setResending(true);
    try {
      const res = await resendOtp(email);
      setCooldown(res.resendCooldownSeconds);
      setDigits(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'OTP_RESEND_COOLDOWN') {
        const retry = (err.details as { retryAfterSeconds?: number } | undefined)
          ?.retryAfterSeconds;
        if (typeof retry === 'number' && retry > 0) {
          setCooldown(retry);
        }
      }
      const message =
        err instanceof Error ? err.message : 'Could not send code';
      setOtpError(message);
      showToast(message, 'error');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="animate-fade-up">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F25C19]/10 text-[#F25C19]">
        <ShieldCheck className="h-6 w-6" />
      </div>
      <h1 className="mt-4 font-display text-2xl font-extrabold text-[#0E2239]">
        Verify your email
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Enter the 6-digit code we sent to{' '}
        <span className="font-semibold text-[#0E2239]">{email}</span>. It
        expires in 10 minutes.
      </p>

      {otpError && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
        >
          {otpError}
        </div>
      )}

      <form onSubmit={handleVerify} className="mt-5 space-y-5">
        <div
          className="grid grid-cols-6 gap-2 sm:gap-3"
          aria-label="6-digit verification code"
        >
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              maxLength={6}
              aria-label={`Digit ${index + 1}`}
              value={digit}
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onPaste={handlePaste}
              onKeyDown={(e) => handleKeyDown(index, e)}
              className="h-12 w-full rounded-xl border border-[#E2E8F0] bg-white text-center font-display text-lg font-extrabold text-[#0E2239] focus:border-[#F25C19] focus:outline-none focus:ring-4 focus:ring-[#DCE8F2] sm:h-14 sm:text-xl"
            />
          ))}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-orange font-nav flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-md shadow-[#F25C19]/20 transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Verifying...</span>
            </>
          ) : (
            <>
              <span>Verify &amp; Continue</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-5 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={cooldown > 0 || resending}
          className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-semibold text-[#0E2239] transition hover:border-[#0E2239]/30 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {resending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-[#F25C19]" />
              <span>Sending new code...</span>
            </>
          ) : (
            <>
              <RefreshCw className="h-3.5 w-3.5 text-[#F25C19]" />
              <span>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
              </span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onChangeEmail}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-[#0E2239] hover:text-[#F25C19]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Change email</span>
        </button>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const verifyEmailParam = searchParams.get('verifyEmail')?.trim() ?? '';

  const registerUser = useMileHuntStore((s) => s.register);
  const oauthProviders = useMileHuntStore((s) => s.oauthProviders);
  const oauthProvidersLoaded = useMileHuntStore((s) => s.oauthProvidersLoaded);
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const authInitialized = useMileHuntStore((s) => s.authInitialized);
  const currentUser = useMileHuntStore((s) => s.user);
  const fetchOAuthProviders = useMileHuntStore((s) => s.fetchOAuthProviders);
  const showToast = useMileHuntStore((s) => s.showToast);

  useEffect(() => {
    void fetchOAuthProviders();
  }, [fetchOAuthProviders]);

  useEffect(() => {
    if (authInitialized && isAuthenticated && currentUser) {
      if (currentUser.role === 'admin') navigate('/admin', { replace: true });
      else if (currentUser.role === 'recruiter')
        navigate('/recruiter', { replace: true });
      else navigate('/jobs', { replace: true });
    }
  }, [authInitialized, isAuthenticated, currentUser, navigate]);

  const [manualVerifyEmail, setManualVerifyEmail] = useState<string>('');
  const [initialCooldown, setInitialCooldown] = useState<number>(60);
  const pendingEmail = manualVerifyEmail || verifyEmailParam;
  const effectiveCooldown = manualVerifyEmail ? initialCooldown : 0;
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: 'seeker',
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      terms: false,
    },
  });

  const selectedRole = useWatch({ control, name: 'role' });
  const passwordValue = useWatch({ control, name: 'password' });
  const strength = getPasswordStrength(passwordValue);

  const redirectByRole = (role: UserRole) => {
    if (role === 'admin') {
      navigate('/admin');
    } else if (role === 'recruiter') {
      navigate('/recruiter');
    } else {
      navigate('/jobs');
    }
  };

  const onSubmit = async (values: RegisterFormValues) => {
    setFormError(null);
    try {
      const result = await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
        role: values.role,
      });
      setInitialCooldown(result.resendCooldownSeconds ?? 60);
      setManualVerifyEmail(result.email);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to create account.';
      setFormError(message);
      showToast(message, 'error');
    }
  };

  const handleSocialSignup = (provider: 'google' | 'linkedin') => {
    const label = provider === 'google' ? 'Google' : 'LinkedIn';
    if (!oauthProvidersLoaded) {
      setFormError(`Checking ${label} sign-up availability... please try again.`);
      return;
    }
    if (!oauthProviders[provider]) {
      setFormError(`${label} sign-up is not configured on the server yet.`);
      return;
    }
    window.location.href = resolveApiUrl(
      `/api/auth/${provider}?role=${encodeURIComponent(selectedRole)}`
    );
  };

  return (
    <AuthLayout
      badgeText="Join MileHunt India"
      panelTitle="Create your free account in 30 seconds."
      panelSubtitle="Whether you are hunting for your next tech role or hiring top talent across India, MileHunt connects you directly."
    >
      <div className="mh-card rounded-3xl p-6 sm:p-8">
        {pendingEmail ? (
          <OtpVerificationStep
            key={pendingEmail}
            email={pendingEmail}
            initialCooldown={effectiveCooldown}
            onVerified={redirectByRole}
            onChangeEmail={() => {
              setManualVerifyEmail('');
              setFormError(null);
              if (searchParams.has('verifyEmail')) {
                searchParams.delete('verifyEmail');
                setSearchParams(searchParams, { replace: true });
              }
            }}
          />
        ) : (
        <>
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0E2239]">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Choose your role and get started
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

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
          {/* Role Selector */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#0E2239]">
              I am signing up as a
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setValue('role', 'seeker', { shouldValidate: true })}
                className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border p-3 text-left transition ${
                  selectedRole === 'seeker'
                    ? 'border-[#F25C19] bg-[#F25C19]/[0.05] ring-2 ring-[#F25C19]/20'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    selectedRole === 'seeker'
                      ? 'bg-[#F25C19] text-white'
                      : 'bg-white text-[#0E2239]'
                  }`}
                >
                  <UserCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-display text-xs font-bold text-[#0E2239]">
                    Job Seeker
                  </p>
                  <p className="text-[11px] text-slate-500">Find roles</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setValue('role', 'recruiter', { shouldValidate: true })
                }
                className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border p-3 text-left transition ${
                  selectedRole === 'recruiter'
                    ? 'border-[#0E2239] bg-[#DCE8F2]/40 ring-2 ring-[#0E2239]/15'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    selectedRole === 'recruiter'
                      ? 'bg-[#0E2239] text-white'
                      : 'bg-white text-[#0E2239]'
                  }`}
                >
                  <Briefcase className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-display text-xs font-bold text-[#0E2239]">
                    Recruiter
                  </p>
                  <p className="text-[11px] text-slate-500">Hire talent</p>
                </div>
              </button>
            </div>
          </div>

          {/* Full Name */}
          <div>
            <label
              htmlFor="register-name"
              className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
            >
              Full Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                aria-invalid={Boolean(errors.name)}
                placeholder="e.g., Aarav Sharma"
                {...register('name')}
                className={`w-full rounded-xl border bg-white py-2.5 pr-3.5 pl-10 text-sm text-[#0E2239] placeholder:text-slate-400 focus:outline-none focus:ring-4 ${
                  errors.name
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                    : 'border-[#E2E8F0] focus:border-[#F25C19] focus:ring-[#DCE8F2]'
                }`}
              />
            </div>
            {errors.name && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="register-email"
              className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="register-email"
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

          {/* Password + Strength Meter */}
          <div>
            <label
              htmlFor="register-password"
              className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                aria-invalid={Boolean(errors.password)}
                placeholder="Minimum 8 characters"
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

            {passwordValue && (
              <div className="mt-2">
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className={`h-1.5 rounded-full transition-colors ${
                        level <= strength.score
                          ? strength.barColor
                          : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
                <p className={`mt-1 text-[11px] font-semibold ${strength.textColor}`}>
                  Password strength: {strength.label}
                </p>
              </div>
            )}

            {errors.password && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.password.message}
              </p>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label
              htmlFor="register-confirm"
              className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
            >
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="register-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                aria-invalid={Boolean(errors.confirmPassword)}
                placeholder="Re-enter your password"
                {...register('confirmPassword')}
                className={`w-full rounded-xl border bg-white py-2.5 pr-10 pl-10 text-sm text-[#0E2239] placeholder:text-slate-400 focus:outline-none focus:ring-4 ${
                  errors.confirmPassword
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                    : 'border-[#E2E8F0] focus:border-[#F25C19] focus:ring-[#DCE8F2]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-[#0E2239]"
              >
                {showConfirm ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          {/* Terms */}
          <div>
            <div className="flex items-start gap-2">
              <input
                id="register-terms"
                type="checkbox"
                aria-invalid={Boolean(errors.terms)}
                {...register('terms')}
                className="mt-0.5 h-4 w-4 cursor-pointer rounded border-[#CBD5E1] accent-[#F25C19]"
              />
              <label
                htmlFor="register-terms"
                className="cursor-pointer text-xs leading-relaxed text-slate-600"
              >
                I agree to MileHunt&apos;s{' '}
                <Link
                  to="/terms"
                  target="_blank"
                  className="font-semibold text-[#0E2239] underline-offset-2 hover:text-[#F25C19] hover:underline"
                >
                  Terms &amp; Conditions
                </Link>{' '}
                and{' '}
                <Link
                  to="/privacy"
                  target="_blank"
                  className="font-semibold text-[#0E2239] underline-offset-2 hover:text-[#F25C19] hover:underline"
                >
                  Privacy Policy
                </Link>
                .
              </label>
            </div>
            {errors.terms && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.terms.message}
              </p>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-orange font-nav flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-md shadow-[#F25C19]/20 transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Creating account...</span>
              </>
            ) : (
              <>
                <span>
                  Create {selectedRole === 'recruiter' ? 'Recruiter' : 'Seeker'}{' '}
                  Account
                </span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E2E8F0]" />
          <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Or sign up with
          </span>
          <div className="h-px flex-1 bg-[#E2E8F0]" />
        </div>

        {/* Social Sign-up (Real OAuth) */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSocialSignup('google')}
            className="flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0E2239] transition hover:border-[#0E2239]/30 hover:bg-[#F8FAFC] disabled:opacity-60"
          >
            <span className="font-display font-extrabold text-[#F25C19]">G</span>
            <span>Google</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSocialSignup('linkedin')}
            className="flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0E2239] transition hover:border-[#0E2239]/30 hover:bg-[#F8FAFC] disabled:opacity-60"
          >
            <span className="font-display font-extrabold text-[#0E2239]">in</span>
            <span>LinkedIn</span>
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-slate-600">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-[#F25C19] hover:underline"
          >
            Log in
          </Link>
        </p>
        </>
        )}
      </div>
    </AuthLayout>
  );
}
