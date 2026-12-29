import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  Globe,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  User,
} from 'lucide-react';
import { INDIA_STATES } from '../../constants/indiaStates';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import { calculateProfileCompletion } from '../../utils/profileCompletion';
import { MatchRing } from '../common/MatchRing';
import { CompanyLogoPicker } from '../jobs/CompanyLogoPicker';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0E2239] placeholder:text-slate-400 focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100';

const LABEL_CLASS =
  'mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#0E2239] dark:text-slate-200';

const COMPANY_SIZES = [
  '1–10 employees',
  '11–50 employees',
  '51–200 employees',
  '201–500 employees',
  '500+ employees',
];

const COMPANY_TYPES = [
  'Private Limited',
  'Startup',
  'MNC',
  'Staffing / Recruitment Agency',
  'Public Limited',
  'LLP / Partnership',
  'Non-Profit / NGO',
];

function isValidOptionalUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function RecruiterProfileView() {
  const navigate = useNavigate();
  const user = useMileHuntStore((s) => s.user);
  const profile = useMileHuntStore((s) => s.profile);
  const profileLoading = useMileHuntStore((s) => s.profileLoading);
  const profileError = useMileHuntStore((s) => s.profileError);
  const fetchProfile = useMileHuntStore((s) => s.fetchProfile);
  const updateProfile = useMileHuntStore((s) => s.updateProfile);
  const showToast = useMileHuntStore((s) => s.showToast);

  // 1. Account & Contact Details
  const [name, setName] = useState(profile.name || user?.name || '');
  const [designation, setDesignation] = useState(profile.currentRole || '');
  const [phone, setPhone] = useState(profile.phone || '');

  // 2. Company / Organization Details
  const [companyLegalName, setCompanyLegalName] = useState(
    profile.companyLegalName || ''
  );
  const [companyDisplayName, setCompanyDisplayName] = useState(
    profile.currentCompany || profile.companyName || ''
  );
  const [companyLogoUrl, setCompanyLogoUrl] = useState(
    profile.companyLogoUrl || ''
  );
  const [companyIndustry, setCompanyIndustry] = useState(
    profile.companyIndustry || ''
  );
  const [companySize, setCompanySize] = useState(profile.companySize || '');
  const [companyType, setCompanyType] = useState(profile.companyType || '');
  const [companyAddress, setCompanyAddress] = useState(
    profile.companyAddress || ''
  );
  const [companyCity, setCompanyCity] = useState(profile.location || '');
  const [companyState, setCompanyState] = useState(profile.companyState || '');
  const [companyPinCode, setCompanyPinCode] = useState(
    profile.companyPinCode || ''
  );
  const [companyWebsite, setCompanyWebsite] = useState(
    profile.companyWebsite || profile.links?.portfolio || ''
  );
  const [companyLinkedIn, setCompanyLinkedIn] = useState(
    profile.links?.linkedin || ''
  );
  const [companyAbout, setCompanyAbout] = useState(profile.companyAbout || '');

  const [saving, setSaving] = useState(false);

  const completionPercent = useMemo(
    () =>
      calculateProfileCompletion(
        {
          name: name.trim(),
          role: 'recruiter',
          companyName: companyDisplayName.trim(),
          companyWebsite: companyWebsite.trim(),
        },
        {
          ...profile,
          name: name.trim(),
          currentRole: designation.trim(),
          phone: phone.trim(),
          companyLegalName: companyLegalName.trim(),
          currentCompany: companyDisplayName.trim(),
          companyName: companyDisplayName.trim(),
          companyIndustry: companyIndustry.trim(),
          companySize: companySize.trim(),
          companyType: companyType.trim(),
          companyAddress: companyAddress.trim(),
          location: companyCity.trim(),
          companyState: companyState.trim(),
          companyPinCode: companyPinCode.trim(),
          companyWebsite: companyWebsite.trim(),
          companyAbout: companyAbout.trim(),
          links: {
            github: profile.links?.github ?? '',
            linkedin: companyLinkedIn.trim(),
            portfolio: companyWebsite.trim(),
          },
        }
      ),
    [
      companyAbout,
      companyAddress,
      companyCity,
      companyDisplayName,
      companyIndustry,
      companyLegalName,
      companyLinkedIn,
      companyPinCode,
      companySize,
      companyState,
      companyType,
      companyWebsite,
      designation,
      name,
      phone,
      profile,
    ]
  );

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    setName(profile.name || user?.name || '');
    setDesignation(profile.currentRole || '');
    setPhone(profile.phone || '');
    setCompanyLegalName(profile.companyLegalName || '');
    setCompanyDisplayName(profile.currentCompany || profile.companyName || '');
    setCompanyLogoUrl(profile.companyLogoUrl || '');
    setCompanyIndustry(profile.companyIndustry || '');
    setCompanySize(profile.companySize || '');
    setCompanyType(profile.companyType || '');
    setCompanyAddress(profile.companyAddress || '');
    setCompanyCity(profile.location || '');
    setCompanyState(profile.companyState || '');
    setCompanyPinCode(profile.companyPinCode || '');
    setCompanyWebsite(profile.companyWebsite || profile.links?.portfolio || '');
    setCompanyLinkedIn(profile.links?.linkedin || '');
    setCompanyAbout(profile.companyAbout || '');
  }, [profile, user?.name]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      showToast('Please enter your full name.', 'error');
      return;
    }
    if (!isValidOptionalUrl(companyWebsite)) {
      showToast('Official website URL must start with http:// or https://', 'error');
      return;
    }
    if (!isValidOptionalUrl(companyLinkedIn)) {
      showToast('LinkedIn page URL must start with http:// or https://', 'error');
      return;
    }
    const cleanPin = companyPinCode.trim();
    if (cleanPin && !/^\d{6}$/.test(cleanPin)) {
      showToast('PIN Code must be a 6-digit number.', 'error');
      return;
    }

    setSaving(true);
    try {
      const ok = await updateProfile({
        name: cleanName,
        currentRole: designation.trim(),
        phone: phone.trim(),
        currentCompany: companyDisplayName.trim(),
        companyName: companyDisplayName.trim(),
        companyLegalName: companyLegalName.trim(),
        companyLogoUrl: companyLogoUrl.trim(),
        companyIndustry: companyIndustry.trim(),
        companySize: companySize.trim(),
        companyType: companyType.trim(),
        companyAddress: companyAddress.trim(),
        location: companyCity.trim(),
        companyState: companyState.trim(),
        companyPinCode: cleanPin,
        companyWebsite: companyWebsite.trim(),
        companyAbout: companyAbout.trim(),
        links: {
          github: profile.links?.github ?? '',
          linkedin: companyLinkedIn.trim(),
          portfolio: companyWebsite.trim(),
        },
      });
      if (ok) {
        showToast('Recruiter profile saved!', 'success');
      }
    } finally {
      setSaving(false);
    }
  };

  if (profileLoading && !profile.name && !user?.name) {
    return (
      <main className="mx-auto flex w-full max-w-7xl flex-1 items-center justify-center px-4 py-16">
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
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 pb-24 sm:px-6 lg:px-8 md:py-10 md:pb-16 animate-fade-up">
      {profileError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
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

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-[#262e3d] dark:bg-[#161b26]">
        <div className="flex items-center gap-3.5">
          <MatchRing score={completionPercent} />
          <div>
            <p className="font-display text-sm font-extrabold text-[#0E2239] sm:text-base dark:text-white">
              Profile {completionPercent}% complete
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {completionPercent >= 95
                ? 'Save changes to keep your profile verified.'
                : completionPercent >= 80
                  ? 'You can post jobs. Fill the remaining fields to reach 100%.'
                  : 'Complete 80% to post jobs and 95% for automatic verification.'}
            </p>
          </div>
        </div>
        <div className="w-full sm:w-56">
          <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#0E2239] dark:text-slate-200">
            <span>Profile strength</span>
            <span className={completionPercent >= 95 ? 'text-emerald-600' : 'text-[#F25C19]'}>
              {completionPercent}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Profile completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={completionPercent}
            className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                completionPercent >= 95 ? 'bg-emerald-500' : 'bg-[#F25C19]'
              }`}
              style={{ width: `${completionPercent}%` }}
            />
          </div>
        </div>
      </section>

      <form
        onSubmit={(e) => void handleSave(e)}
        className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-6"
      >
        {/* 1. Account & Contact Details */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7 lg:col-span-5 dark:border-[#262e3d] dark:bg-[#161b26]">
          <div className="border-b border-slate-200 pb-4 dark:border-[#262e3d]">
            <span className="inline-flex items-center rounded-full bg-[#F25C19]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#F25C19]">
              Recruiter Profile
            </span>
            <h1 className="mt-2 font-display text-xl font-extrabold text-[#0E2239] sm:text-2xl dark:text-white">
              1. Account &amp; Contact Details
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
              Required for Login &amp; Alerts
            </p>
          </div>

          <div className="mt-5 space-y-5">
            {/* Full Name */}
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

            {/* Designation */}
            <div>
              <label htmlFor="rec-designation" className={LABEL_CLASS}>
                <Briefcase className="h-3.5 w-3.5 text-[#F25C19]" />
                <span>Designation</span>
              </label>
              <input
                id="rec-designation"
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g., HR Manager, Talent Acquisition Lead"
                className={INPUT_CLASS}
              />
            </div>

            {/* Official Work Email Address */}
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

            {/* Mobile Number */}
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

            {/* Password (Or OAuth via Google/LinkedIn) */}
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
          </div>
        </section>

        {/* 2. Company / Organization Details (Displayed to Candidates) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7 lg:col-span-7 dark:border-[#262e3d] dark:bg-[#161b26]">
          <div className="border-b border-slate-200 pb-4 dark:border-[#262e3d]">
            <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-[#0E2239] sm:text-2xl dark:text-white">
              <Building2 className="h-5 w-5 text-[#F25C19]" />
              <span>2. Company / Organization Details</span>
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
              Displayed to Candidates
            </p>
          </div>

          <div className="mt-5 space-y-5">
            {/* Company Name: Legal + Brand/Display */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="comp-legal-name" className={LABEL_CLASS}>
                  <span>Legal Company Name</span>
                </label>
                <input
                  id="comp-legal-name"
                  type="text"
                  value={companyLegalName}
                  onChange={(e) => setCompanyLegalName(e.target.value)}
                  placeholder="e.g., Acme Technologies Pvt. Ltd."
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="comp-display-name" className={LABEL_CLASS}>
                  <span>Brand / Display Name</span>
                </label>
                <input
                  id="comp-display-name"
                  type="text"
                  value={companyDisplayName}
                  onChange={(e) => setCompanyDisplayName(e.target.value)}
                  placeholder="e.g., Acme Tech"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* Company Logo */}
            <div>
              <CompanyLogoPicker
                value={companyLogoUrl}
                onChange={(url) => setCompanyLogoUrl(url)}
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Recommended: square format (PNG or JPG).
              </p>
            </div>

            {/* Industry, Size, Type */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="comp-industry" className={LABEL_CLASS}>
                  <span>Industry / Sector</span>
                </label>
                <input
                  id="comp-industry"
                  type="text"
                  value={companyIndustry}
                  onChange={(e) => setCompanyIndustry(e.target.value)}
                  placeholder="Manufacturing, IT, Retail..."
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="comp-size" className={LABEL_CLASS}>
                  <span>Company Size</span>
                </label>
                <select
                  id="comp-size"
                  value={companySize}
                  onChange={(e) => setCompanySize(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Select size</option>
                  {COMPANY_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="comp-type" className={LABEL_CLASS}>
                  <span>Company Type</span>
                </label>
                <select
                  id="comp-type"
                  value={companyType}
                  onChange={(e) => setCompanyType(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Select type</option>
                  {COMPANY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Office Address / HQ Location */}
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-[#262e3d] dark:bg-[#0f141c]">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#0E2239] dark:text-slate-200">
                <MapPin className="h-3.5 w-3.5 text-[#F25C19]" />
                <span>Office Address / Headquarters Location</span>
              </p>
              <input
                id="comp-address"
                type="text"
                value={companyAddress}
                onChange={(e) => setCompanyAddress(e.target.value)}
                placeholder="Building, street, area, landmark"
                className={INPUT_CLASS}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="comp-city" className={LABEL_CLASS}>
                    <span>City</span>
                  </label>
                  <input
                    id="comp-city"
                    type="text"
                    value={companyCity}
                    onChange={(e) => setCompanyCity(e.target.value)}
                    placeholder="e.g., Mumbai"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="comp-state" className={LABEL_CLASS}>
                    <span>State</span>
                  </label>
                  <select
                    id="comp-state"
                    value={companyState}
                    onChange={(e) => setCompanyState(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select state</option>
                    {INDIA_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="comp-pin" className={LABEL_CLASS}>
                    <span>PIN Code</span>
                  </label>
                  <input
                    id="comp-pin"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={companyPinCode}
                    onChange={(e) =>
                      setCompanyPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="400001"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            {/* Official Website URL & LinkedIn Page URL */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="comp-website" className={LABEL_CLASS}>
                  <Globe className="h-3.5 w-3.5 text-[#F25C19]" />
                  <span>Official Website URL</span>
                </label>
                <input
                  id="comp-website"
                  type="url"
                  value={companyWebsite}
                  onChange={(e) => setCompanyWebsite(e.target.value)}
                  placeholder="https://company.com"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="comp-linkedin" className={LABEL_CLASS}>
                  <Link2 className="h-3.5 w-3.5 text-[#F25C19]" />
                  <span>LinkedIn Page URL</span>
                </label>
                <input
                  id="comp-linkedin"
                  type="url"
                  value={companyLinkedIn}
                  onChange={(e) => setCompanyLinkedIn(e.target.value)}
                  placeholder="https://linkedin.com/company/your-company"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* About the Company */}
            <div>
              <label htmlFor="comp-about" className={LABEL_CLASS}>
                <span>About the Company</span>
              </label>
              <textarea
                id="comp-about"
                rows={4}
                maxLength={1000}
                value={companyAbout}
                onChange={(e) => setCompanyAbout(e.target.value)}
                placeholder="Write a short 2–4 line summary of what your business does..."
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-right text-[11px] text-slate-400">
                {companyAbout.length}/1000
              </p>
            </div>
          </div>

          <div className="mt-6 flex justify-end border-t border-slate-200 pt-4 dark:border-[#262e3d]">
            <button
              type="submit"
              disabled={saving}
              className="btn-orange font-nav inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </section>
      </form>
    </main>
  );
}
