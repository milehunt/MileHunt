import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  Save,
  User,
} from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0E2239] placeholder:text-slate-400 focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100';

const LABEL_CLASS =
  'mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#0E2239] dark:text-slate-200';

export function RecruiterProfileView() {
  const navigate = useNavigate();
  const user = useMileHuntStore((s) => s.user);
  const profile = useMileHuntStore((s) => s.profile);
  const profileLoading = useMileHuntStore((s) => s.profileLoading);
  const profileError = useMileHuntStore((s) => s.profileError);
  const fetchProfile = useMileHuntStore((s) => s.fetchProfile);
  const updateProfile = useMileHuntStore((s) => s.updateProfile);
  const showToast = useMileHuntStore((s) => s.showToast);

  const [name, setName] = useState(profile.name || user?.name || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    setName(profile.name || user?.name || '');
    setPhone(profile.phone || '');
  }, [profile.name, profile.phone, user?.name]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    if (cleanName.length < 2) {
      showToast('Please enter your full name.', 'error');
      return;
    }

    setSaving(true);
    try {
      const ok = await updateProfile({
        name: cleanName,
        phone: cleanPhone,
      });
      if (ok) {
        showToast('Account & contact details saved!', 'success');
      }
    } finally {
      setSaving(false);
    }
  };

  if (profileLoading && !profile.name && !user?.name) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-16">
        <div className="flex flex-col items-center gap-2 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#F25C19]" />
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Loading profile...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 pb-24 sm:px-6 md:py-10 md:pb-16 animate-fade-up">
      {profileError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          <span>{profileError}</span>
          <button
            type="button"
            onClick={() => void fetchProfile()}
            className="cursor-pointer rounded-lg border border-rose-200 bg-white px-3 py-1 text-[#0E2239] dark:border-rose-500/30 dark:bg-[#161b26] dark:text-slate-100"
          >
            Retry
          </button>
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7 dark:border-[#262e3d] dark:bg-[#161b26]">
        <div className="border-b border-slate-200 pb-4 dark:border-[#262e3d]">
          <span className="inline-flex items-center rounded-full bg-[#F25C19]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#F25C19]">
            Recruiter Profile
          </span>
          <h1 className="mt-2 font-display text-xl font-extrabold text-[#0E2239] sm:text-2xl dark:text-white">
            Account &amp; Contact Details
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
            Required for Login &amp; Alerts
          </p>
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="mt-5 space-y-5">
          {/* 1. Full Name */}
          <div>
            <label htmlFor="rec-full-name" className={LABEL_CLASS}>
              <User className="h-3.5 w-3.5 text-[#F25C19]" />
              <span>Full Name</span>
            </label>
            <input
              id="rec-full-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              required
              className={INPUT_CLASS}
            />
          </div>

          {/* 2. Official Work Email Address */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="rec-work-email"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#0E2239] dark:text-slate-200"
              >
                <Mail className="h-3.5 w-3.5 text-[#F25C19]" />
                <span>Official Work Email Address</span>
              </label>
              {user?.emailVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <BadgeCheck className="h-3 w-3" />
                  Verified
                </span>
              )}
            </div>
            <input
              id="rec-work-email"
              type="email"
              value={user?.email ?? ''}
              readOnly
              disabled
              className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600 dark:border-[#262e3d] dark:bg-[#0f141c]/60 dark:text-slate-400"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Using a domain email like{' '}
              <span className="font-semibold text-[#0E2239] dark:text-slate-200">
                @company.com
              </span>{' '}
              instead of{' '}
              <span className="font-semibold text-[#0E2239] dark:text-slate-200">
                @gmail.com
              </span>{' '}
              is the fastest way to verify authenticity.
            </p>
          </div>

          {/* 3. Mobile Number */}
          <div>
            <label htmlFor="rec-mobile" className={LABEL_CLASS}>
              <Phone className="h-3.5 w-3.5 text-[#F25C19]" />
              <span>Mobile Number</span>
            </label>
            <input
              id="rec-mobile"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className={INPUT_CLASS}
            />
          </div>

          {/* 4. Password (Or OAuth via Google/LinkedIn) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#262e3d] dark:bg-[#0f141c]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#F25C19] ring-1 ring-slate-200 dark:bg-[#161b26] dark:ring-[#262e3d]">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-[#0E2239] dark:text-slate-100">
                    Password (Or OAuth via Google/LinkedIn)
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Manage your login password or reset it via email.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/forgot-password')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0E2239] transition hover:border-[#F25C19] hover:text-[#F25C19] dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-100"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Change Password</span>
              </button>
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-[#262e3d]">
            <button
              type="submit"
              disabled={saving}
              className="btn-orange font-nav inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
