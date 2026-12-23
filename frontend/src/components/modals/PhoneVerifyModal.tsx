import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useMileHuntStore } from '../../store/useMileHuntStore';

interface PhoneVerifyModalProps {
  open: boolean;
  onClose: () => void;
}

const RESEND_COOLDOWN_SECONDS = 60;

export function PhoneVerifyModal({ open, onClose }: PhoneVerifyModalProps) {
  if (!open) return null;
  return <PhoneVerifyModalContent onClose={onClose} />;
}

function PhoneVerifyModalContent({ onClose }: { onClose: () => void }) {
  const user = useMileHuntStore((s) => s.user);
  const markPhoneVerified = useMileHuntStore((s) => s.markPhoneVerified);
  const showToast = useMileHuntStore((s) => s.showToast);

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phoneInput, setPhoneInput] = useState(user?.phone_number ?? '');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(() => {
      setCountdown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const cleanDigits = phoneInput.replace(/\D/g, '').slice(0, 10);

  const handleSendOtp = async (e?: FormEvent) => {
    e?.preventDefault();
    setError(null);
    const target = step === 'otp' && normalizedPhone ? normalizedPhone : cleanDigits;
    if (!/^[6-9]\d{9}$/.test(target)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post<{
        success: boolean;
        phone_number: string;
        message: string;
      }>('/api/verify/phone/send-otp', { phone_number: target });
      setNormalizedPhone(res.phone_number);
      setStep('otp');
      setOtpInput('');
      setCountdown(RESEND_COOLDOWN_SECONDS);
      showToast(res.message || 'OTP sent to your mobile number.', 'success');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not send OTP. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = otpInput.replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(code)) {
      setError('Please enter the 6-digit OTP sent to your mobile.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post<{
        verified: boolean;
        phone_number: string;
        is_phone_verified: boolean;
        message: string;
      }>('/api/verify/phone/verify-otp', {
        phone_number: normalizedPhone,
        otp: code,
      });
      if (res.verified) {
        markPhoneVerified(res.phone_number);
        showToast(
          res.message || 'Mobile number verified successfully!',
          'success'
        );
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Invalid or expired OTP. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Verify Mobile Number"
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-[#262e3d]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-400">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-extrabold text-[#0E2239] dark:text-white">
                Verify Mobile Number
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {step === 'phone'
                  ? 'Step 1 of 2 · Enter your 10-digit mobile'
                  : 'Step 2 of 2 · Enter 6-digit OTP'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mobile verification"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {step === 'phone' ? (
            <form onSubmit={(e) => void handleSendOtp(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="verify-phone-input"
                  className="mb-1.5 block text-xs font-semibold text-[#0E2239] dark:text-slate-200"
                >
                  Mobile Number (India)
                </label>
                <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-[#4F46E5] focus-within:ring-2 focus-within:ring-indigo-100 dark:border-[#262e3d] dark:bg-[#0f141c]">
                  <span className="flex items-center gap-1.5 border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-600 dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-300">
                    <Smartphone className="h-4 w-4 text-[#4F46E5] dark:text-indigo-400" />
                    +91
                  </span>
                  <input
                    id="verify-phone-input"
                    type="tel"
                    inputMode="numeric"
                    autoFocus
                    maxLength={10}
                    value={cleanDigits}
                    onChange={(e) =>
                      setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))
                    }
                    placeholder="9876543210"
                    className="w-full bg-transparent px-3.5 py-2.5 text-sm font-medium tracking-wide text-[#0E2239] placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  We will send a 6-digit OTP valid for 5 minutes via SMS.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || cleanDigits.length !== 10}
                className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending OTP...</span>
                  </>
                ) : (
                  <span>Send OTP</span>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-slate-700 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-slate-200">
                OTP sent to{' '}
                <strong className="font-bold text-[#0E2239] dark:text-white">
                  +91 {normalizedPhone}
                </strong>
                .{' '}
                <button
                  type="button"
                  onClick={() => {
                    setStep('phone');
                    setError(null);
                  }}
                  className="cursor-pointer font-semibold text-[#4F46E5] hover:underline dark:text-indigo-400"
                >
                  Change Number
                </button>
              </div>

              <div>
                <label
                  htmlFor="verify-otp-input"
                  className="mb-1.5 block text-xs font-semibold text-[#0E2239] dark:text-slate-200"
                >
                  Enter 6-Digit OTP
                </label>
                <input
                  id="verify-otp-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) =>
                    setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="000000"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-center font-display text-xl font-extrabold tracking-[0.35em] text-[#0E2239] placeholder:text-slate-300 focus:border-[#4F46E5] focus:ring-2 focus:ring-indigo-100 focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={loading || otpInput.replace(/\D/g, '').length !== 6}
                className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Verify OTP</span>
                  </>
                )}
              </button>

              <div className="text-center">
                {countdown > 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Resend OTP in <strong>{countdown}s</strong>
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleSendOtp()}
                    className="cursor-pointer text-xs font-semibold text-[#4F46E5] hover:underline disabled:opacity-60 dark:text-indigo-400"
                  >
                    Resend OTP
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modal, document.body)
    : modal;
}
