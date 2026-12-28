import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Briefcase,
  Building2,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Link2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  User,
  UserRound,
} from 'lucide-react';
import { INDIA_STATES } from '../../constants/indiaStates';
import { CompanyLogoPicker } from '../jobs/CompanyLogoPicker';
import { ProfileEditModal } from '../profile/ProfileEditModal';
import { resolveApiUrl } from '../../lib/api';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type {
  AdminUserProfile,
  AdminUserProfileUpdate,
  AdminUserRecord,
} from '../../types';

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

const INPUT_CLASS =
  'mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0E2239] placeholder:text-slate-400 outline-none focus:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#111620] dark:text-white';

const LABEL_CLASS =
  'flex items-center gap-1.5 text-xs font-semibold text-[#0E2239] dark:text-slate-200';

function safeExternalUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? trimmed
        : `https://${trimmed}`
    );
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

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

function formatApprovalStatus(status?: string) {
  if (!status) return '—';
  return status
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

interface AdminUserProfileModalProps {
  user: AdminUserRecord | null;
  onClose: () => void;
  readOnly?: boolean;
}

interface ProfileDraft {
  name: string;
  headline: string;
  bio: string;
  location: string;
  phone: string;
  currentRole: string;
  currentCompany: string;
  companyName: string;
  companyWebsite: string;
  companyLegalName: string;
  companyLogoUrl: string;
  companyIndustry: string;
  companySize: string;
  companyType: string;
  companyAddress: string;
  companyState: string;
  companyPinCode: string;
  companyAbout: string;
  linkedinUrl: string;
  summary: string;
  preferredLocations: string;
  preferredRole: string;
  preferredSalary: string;
  preferredShift: string;
  jobType: string;
  employmentType: string;
  totalExperience: string;
  currentSalary: string;
  noticePeriod: string;
  skills: string;
  openToWork: boolean;
}

function toDraft(user: AdminUserProfile): ProfileDraft {
  const companyName =
    user.profile.companyName ||
    user.profile.currentCompany ||
    user.companyName ||
    '';
  return {
    name: user.name,
    ...user.profile,
    companyName,
    currentCompany: user.profile.currentCompany || companyName,
    companyWebsite: user.profile.companyWebsite || user.companyWebsite || '',
    companyLegalName: user.profile.companyLegalName ?? '',
    companyLogoUrl: user.profile.companyLogoUrl ?? '',
    companyIndustry: user.profile.companyIndustry ?? '',
    companySize: user.profile.companySize ?? '',
    companyType: user.profile.companyType ?? '',
    companyAddress: user.profile.companyAddress ?? '',
    companyState: user.profile.companyState ?? '',
    companyPinCode: user.profile.companyPinCode ?? '',
    companyAbout: user.profile.companyAbout ?? '',
    linkedinUrl: user.profile.linkedinUrl ?? '',
    preferredLocations: user.profile.preferredLocations.join(', '),
    skills: user.profile.skills.join(', '),
    openToWork: user.profile.openToWork ?? true,
  };
}

function toUpdate(
  draft: ProfileDraft,
  isRecruiter: boolean
): AdminUserProfileUpdate {
  if (isRecruiter) {
    const companyDisplay = draft.companyName.trim();
    return {
      name: draft.name.trim(),
      currentRole: draft.currentRole.trim(),
      phone: draft.phone.trim(),
      currentCompany: companyDisplay,
      companyName: companyDisplay,
      companyLegalName: draft.companyLegalName.trim(),
      companyLogoUrl: draft.companyLogoUrl.trim(),
      companyIndustry: draft.companyIndustry.trim(),
      companySize: draft.companySize.trim(),
      companyType: draft.companyType.trim(),
      companyAddress: draft.companyAddress.trim(),
      location: draft.location.trim(),
      companyState: draft.companyState.trim(),
      companyPinCode: draft.companyPinCode.trim(),
      companyWebsite: draft.companyWebsite.trim(),
      linkedinUrl: draft.linkedinUrl.trim(),
      companyAbout: draft.companyAbout.trim(),
    };
  }
  return {
    name: draft.name,
    headline: draft.headline,
    bio: draft.bio,
    location: draft.location,
    phone: draft.phone,
    currentRole: draft.currentRole,
    currentCompany: draft.currentCompany,
    summary: draft.summary,
    preferredLocations: draft.preferredLocations
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    preferredRole: draft.preferredRole,
    preferredSalary: draft.preferredSalary,
    preferredShift: draft.preferredShift,
    jobType: draft.jobType,
    employmentType: draft.employmentType,
    totalExperience: draft.totalExperience,
    currentSalary: draft.currentSalary,
    noticePeriod: draft.noticePeriod,
    skills: draft.skills
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    openToWork: draft.openToWork,
  };
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unable to load user profile';
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-slate-50 p-3 dark:bg-[#111620]">
      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-[#0E2239] dark:text-slate-100">
        {value || '—'}
      </dd>
    </div>
  );
}

function RecruiterFieldView({
  label,
  value,
  icon,
  badge,
  helper,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  helper?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className={LABEL_CLASS}>
          {icon}
          <span>{label}</span>
        </span>
        {badge}
      </div>
      <div className="min-h-[42px] break-words rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-sm text-[#0E2239] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100">
        {value || <span className="text-slate-400">Not added</span>}
      </div>
      {helper}
    </div>
  );
}

function RecruiterLinkView({
  label,
  url,
  icon,
}: {
  label: string;
  url: string;
  icon?: React.ReactNode;
}) {
  const safeUrl = safeExternalUrl(url);
  return (
    <div className="min-w-0">
      <span className={`mb-1.5 ${LABEL_CLASS}`}>
        {icon}
        <span>{label}</span>
      </span>
      <div className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-sm dark:border-[#262e3d] dark:bg-[#0f141c]">
        {safeUrl ? (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex max-w-full items-center gap-1.5 break-all font-medium text-sky-600 hover:underline dark:text-sky-400"
          >
            <span className="truncate">{url}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          </a>
        ) : (
          <span className="text-slate-400">Not added</span>
        )}
      </div>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
      {label}
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={INPUT_CLASS}
      />
    </label>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
      {label}
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={3}
        className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0E2239] outline-none focus:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#111620] dark:text-white"
      />
    </label>
  );
}

export function AdminUserProfileModal({
  user: selectedUser,
  onClose,
  readOnly = false,
}: AdminUserProfileModalProps) {
  const fetchAdminUserProfile = useMileHuntStore(
    (state) => state.fetchAdminUserProfile
  );
  const updateAdminUserProfile = useMileHuntStore(
    (state) => state.updateAdminUserProfile
  );
  const [profile, setProfile] = useState<AdminUserProfile | null>(null);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedUser) return;
    let active = true;
    void fetchAdminUserProfile(selectedUser.id)
      .then((loadedProfile) => {
        if (!active) return;
        setProfile(loadedProfile);
        setDraft(toDraft(loadedProfile));
        setError('');
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAdminUserProfile, loadAttempt, selectedUser]);

  const isRecruiter = Boolean(
    profile ? profile.role === 'recruiter' : selectedUser?.role === 'recruiter'
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!profile || !draft) return;

    if (isRecruiter) {
      if (draft.name.trim().length < 2) {
        setError('Please enter the recruiter full name.');
        return;
      }
      if (!isValidOptionalUrl(draft.companyWebsite)) {
        setError('Official website URL must start with http:// or https://');
        return;
      }
      if (!isValidOptionalUrl(draft.linkedinUrl)) {
        setError('LinkedIn page URL must start with http:// or https://');
        return;
      }
      const cleanPin = draft.companyPinCode.trim();
      if (cleanPin && !/^\d{6}$/.test(cleanPin)) {
        setError('PIN Code must be a 6-digit number.');
        return;
      }
    }

    setSaving(true);
    setError('');
    try {
      const updatedProfile = await updateAdminUserProfile(
        profile.id,
        toUpdate(draft, isRecruiter)
      );
      setProfile(updatedProfile);
      setDraft(toDraft(updatedProfile));
      setIsEditing(false);
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  const updateDraft = <K extends keyof ProfileDraft>(
    key: K,
    value: ProfileDraft[K]
  ) => {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  };

  const avatarUrl = profile?.avatarUrl ? resolveApiUrl(profile.avatarUrl) : '';
  const companyLogoSrc = profile?.profile.companyLogoUrl
    ? resolveApiUrl(profile.profile.companyLogoUrl)
    : '';
  const recruiterDisplayCompany =
    profile?.profile.currentCompany ||
    profile?.profile.companyName ||
    profile?.companyName ||
    '';
  const recruiterWebsite =
    profile?.profile.companyWebsite || profile?.companyWebsite || '';

  return (
    <ProfileEditModal
      open={Boolean(selectedUser)}
      title={
        isRecruiter
          ? isEditing
            ? 'Edit recruiter profile'
            : 'Recruiter profile'
          : isEditing
            ? 'Edit user profile'
            : 'User profile'
      }
      subtitle={profile ? `${profile.name} · ${profile.email}` : selectedUser?.email}
      saving={saving}
      saveLabel="Save profile"
      hideFooter={!isEditing}
      maxWidthClass={isRecruiter ? 'md:max-w-5xl' : 'md:max-w-lg'}
      onClose={onClose}
      onSubmit={isEditing ? handleSubmit : undefined}
    >
      {loading && (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading profile…
        </div>
      )}

      {!loading && error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <p role="alert">{error}</p>
            {!profile && (
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setError('');
                  setLoadAttempt((attempt) => attempt + 1);
                }}
                className="mt-2 cursor-pointer font-semibold underline"
              >
                Try again
              </button>
            )}
          </div>
        </div>
      )}

      {!loading && profile && draft && isRecruiter && (
        <>
          {!isEditing ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
                {/* 1. Account & Contact Details */}
                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5 dark:border-[#262e3d] dark:bg-[#161b26]">
                  <div className="border-b border-slate-200 pb-4 dark:border-[#262e3d]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full bg-[#F25C19]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#F25C19]">
                        Recruiter Profile
                      </span>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setIsEditing(true);
                          }}
                          className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#111620] dark:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit profile
                        </button>
                      )}
                    </div>
                    <h3 className="mt-2 font-display text-lg font-extrabold text-[#0E2239] sm:text-xl dark:text-white">
                      1. Account &amp; Contact Details
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Required for Login &amp; Alerts
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-[#262e3d] dark:bg-[#0f141c]">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F25C19]/10 text-[#F25C19]">
                      {avatarUrl && failedAvatarUrl !== avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt=""
                          onError={() => setFailedAvatarUrl(avatarUrl)}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        <UserRound className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-bold text-[#0E2239] dark:text-white">
                        {profile.name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                        <span className="text-slate-500 dark:text-slate-400">
                          {profile.status}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <span
                          className={
                            profile.verified
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {profile.verified ? 'Verified' : 'Unverified'}
                        </span>
                        {profile.approvalStatus && (
                          <>
                            <span className="text-slate-300 dark:text-slate-600">·</span>
                            <span className="text-[#F25C19]">
                              {formatApprovalStatus(profile.approvalStatus)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 space-y-4">
                    <RecruiterFieldView
                      label="Full Name"
                      value={profile.name}
                      icon={<User className="h-3.5 w-3.5 text-[#F25C19]" />}
                    />
                    <RecruiterFieldView
                      label="Designation"
                      value={profile.profile.currentRole}
                      icon={<Briefcase className="h-3.5 w-3.5 text-[#F25C19]" />}
                    />
                    <RecruiterFieldView
                      label="Official Work Email Address"
                      value={profile.email}
                      icon={<Mail className="h-3.5 w-3.5 text-[#F25C19]" />}
                      badge={
                        profile.emailVerified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                            <BadgeCheck className="h-3 w-3" />
                            Verified
                          </span>
                        ) : null
                      }
                      helper={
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
                      }
                    />
                    <RecruiterFieldView
                      label="Mobile Number"
                      value={profile.profile.phone}
                      icon={<Phone className="h-3.5 w-3.5 text-[#F25C19]" />}
                    />

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#262e3d] dark:bg-[#0f141c]">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#F25C19] ring-1 ring-slate-200 dark:bg-[#161b26] dark:ring-[#262e3d]">
                          <Lock className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-xs font-bold text-[#0E2239] dark:text-slate-100">
                            Password (Or OAuth via Google/LinkedIn)
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            Managed by the recruiter via password reset or Google/LinkedIn sign-in.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Detail label="Joined" value={profile.joinedAt} />
                      <Detail
                        label="Approval"
                        value={formatApprovalStatus(profile.approvalStatus)}
                      />
                    </div>
                    {profile.rejectionReason && (
                      <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                        Rejection reason: {profile.rejectionReason}
                      </p>
                    )}
                  </div>
                </section>

                {/* 2. Company / Organization Details */}
                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-7 dark:border-[#262e3d] dark:bg-[#161b26]">
                  <div className="border-b border-slate-200 pb-4 dark:border-[#262e3d]">
                    <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#0E2239] sm:text-xl dark:text-white">
                      <Building2 className="h-5 w-5 text-[#F25C19]" />
                      <span>2. Company / Organization Details</span>
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Displayed to Candidates
                    </p>
                  </div>

                  <div className="mt-4 space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <RecruiterFieldView
                        label="Legal Company Name"
                        value={profile.profile.companyLegalName ?? ''}
                      />
                      <RecruiterFieldView
                        label="Brand / Display Name"
                        value={recruiterDisplayCompany}
                      />
                    </div>

                    <div>
                      <span className={`mb-1.5 ${LABEL_CLASS}`}>
                        <span>Company Logo</span>
                      </span>
                      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-[#262e3d] dark:bg-[#0f141c]">
                        {companyLogoSrc && failedLogoUrl !== companyLogoSrc ? (
                          <img
                            src={companyLogoSrc}
                            alt={recruiterDisplayCompany || 'Company logo'}
                            onError={() => setFailedLogoUrl(companyLogoSrc)}
                            className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1 dark:border-[#262e3d]"
                          />
                        ) : (
                          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-slate-400 dark:border-[#262e3d] dark:bg-[#161b26]">
                            <Building2 className="h-6 w-6" />
                          </span>
                        )}
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {companyLogoSrc && failedLogoUrl !== companyLogoSrc
                            ? 'Uploaded company logo shown on recruiter profile and listings.'
                            : 'No company logo uploaded yet.'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <RecruiterFieldView
                        label="Industry / Sector"
                        value={profile.profile.companyIndustry ?? ''}
                      />
                      <RecruiterFieldView
                        label="Company Size"
                        value={profile.profile.companySize ?? ''}
                      />
                      <RecruiterFieldView
                        label="Company Type"
                        value={profile.profile.companyType ?? ''}
                      />
                    </div>

                    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-[#262e3d] dark:bg-[#0f141c]">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[#0E2239] dark:text-slate-200">
                        <MapPin className="h-3.5 w-3.5 text-[#F25C19]" />
                        <span>Office Address / Headquarters Location</span>
                      </p>
                      <div className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-[#0E2239] dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-100">
                        {profile.profile.companyAddress || (
                          <span className="text-slate-400">Not added</span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <Detail label="City" value={profile.profile.location} />
                        <Detail
                          label="State"
                          value={profile.profile.companyState ?? ''}
                        />
                        <Detail
                          label="PIN Code"
                          value={profile.profile.companyPinCode ?? ''}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <RecruiterLinkView
                        label="Official Website URL"
                        url={recruiterWebsite}
                        icon={<Globe className="h-3.5 w-3.5 text-[#F25C19]" />}
                      />
                      <RecruiterLinkView
                        label="LinkedIn Page URL"
                        url={profile.profile.linkedinUrl ?? ''}
                        icon={<Link2 className="h-3.5 w-3.5 text-[#F25C19]" />}
                      />
                    </div>

                    <RecruiterFieldView
                      label="About the Company"
                      value={profile.profile.companyAbout ?? ''}
                    />
                  </div>
                </section>
              </div>

              {profile.resumes && profile.resumes.length > 0 && (
                <section>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Resume / CV
                  </h3>
                  <ul className="space-y-2">
                    {profile.resumes.map((resume) => (
                      <li
                        key={resume.id}
                        className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-slate-50 p-3 dark:bg-[#111620]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <FileText className="h-4 w-4 shrink-0 text-[#F25C19]" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#0E2239] dark:text-slate-100">
                              {resume.displayName}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {resume.fileSize || 'Uploaded file'}
                            </p>
                          </div>
                        </div>
                        <a
                          href={resolveApiUrl(resume.downloadUrl)}
                          download={resume.displayName}
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#F25C19] px-3 text-xs font-semibold text-white transition hover:bg-[#d94d0e]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download CV</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
              {/* Edit 1. Account & Contact Details */}
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-5 dark:border-[#262e3d] dark:bg-[#161b26]">
                <div className="border-b border-slate-200 pb-3 dark:border-[#262e3d]">
                  <span className="inline-flex items-center rounded-full bg-[#F25C19]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#F25C19]">
                    Recruiter Profile
                  </span>
                  <h3 className="mt-2 font-display text-lg font-extrabold text-[#0E2239] dark:text-white">
                    1. Account &amp; Contact Details
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Email, role, account status, and verification are managed separately.
                  </p>
                </div>
                <TextField
                  label="Full Name"
                  value={draft.name}
                  onChange={(value) => updateDraft('name', value)}
                />
                <TextField
                  label="Designation"
                  value={draft.currentRole}
                  onChange={(value) => updateDraft('currentRole', value)}
                />
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Official Work Email Address
                  <input
                    type="email"
                    value={profile.email}
                    readOnly
                    disabled
                    className="mt-1.5 min-h-10 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 dark:border-[#262e3d] dark:bg-[#0f141c]/60 dark:text-slate-400"
                  />
                </label>
                <TextField
                  label="Mobile Number"
                  type="tel"
                  value={draft.phone}
                  onChange={(value) => updateDraft('phone', value)}
                />
              </section>

              {/* Edit 2. Company / Organization Details */}
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-7 dark:border-[#262e3d] dark:bg-[#161b26]">
                <div className="border-b border-slate-200 pb-3 dark:border-[#262e3d]">
                  <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#0E2239] dark:text-white">
                    <Building2 className="h-5 w-5 text-[#F25C19]" />
                    <span>2. Company / Organization Details</span>
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Displayed to Candidates
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <TextField
                    label="Legal Company Name"
                    value={draft.companyLegalName}
                    onChange={(value) => updateDraft('companyLegalName', value)}
                  />
                  <TextField
                    label="Brand / Display Name"
                    value={draft.companyName}
                    onChange={(value) => updateDraft('companyName', value)}
                  />
                </div>

                <CompanyLogoPicker
                  value={draft.companyLogoUrl}
                  onChange={(url) => updateDraft('companyLogoUrl', url)}
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <TextField
                    label="Industry / Sector"
                    value={draft.companyIndustry}
                    onChange={(value) => updateDraft('companyIndustry', value)}
                  />
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Company Size
                    <select
                      value={draft.companySize}
                      onChange={(event) =>
                        updateDraft('companySize', event.target.value)
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">Select size</option>
                      {COMPANY_SIZES.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Company Type
                    <select
                      value={draft.companyType}
                      onChange={(event) =>
                        updateDraft('companyType', event.target.value)
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">Select type</option>
                      {COMPANY_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#262e3d] dark:bg-[#0f141c]">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#0E2239] dark:text-slate-200">
                    <MapPin className="h-3.5 w-3.5 text-[#F25C19]" />
                    <span>Office Address / Headquarters Location</span>
                  </p>
                  <TextField
                    label="Street Address"
                    value={draft.companyAddress}
                    onChange={(value) => updateDraft('companyAddress', value)}
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <TextField
                      label="City"
                      value={draft.location}
                      onChange={(value) => updateDraft('location', value)}
                    />
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      State
                      <select
                        value={draft.companyState}
                        onChange={(event) =>
                          updateDraft('companyState', event.target.value)
                        }
                        className={INPUT_CLASS}
                      >
                        <option value="">Select state</option>
                        {INDIA_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      PIN Code
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={draft.companyPinCode}
                        onChange={(event) =>
                          updateDraft(
                            'companyPinCode',
                            event.target.value.replace(/\D/g, '').slice(0, 6)
                          )
                        }
                        placeholder="400001"
                        className={INPUT_CLASS}
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <TextField
                    label="Official Website URL"
                    type="url"
                    value={draft.companyWebsite}
                    onChange={(value) => updateDraft('companyWebsite', value)}
                  />
                  <TextField
                    label="LinkedIn Page URL"
                    type="url"
                    value={draft.linkedinUrl}
                    onChange={(value) => updateDraft('linkedinUrl', value)}
                  />
                </div>

                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  About the Company
                  <textarea
                    value={draft.companyAbout}
                    onChange={(event) =>
                      updateDraft('companyAbout', event.target.value)
                    }
                    rows={4}
                    maxLength={1000}
                    className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0E2239] outline-none focus:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#111620] dark:text-white"
                  />
                </label>
              </section>
            </div>
          )}
        </>
      )}

      {!loading && profile && draft && !isRecruiter && (
        <>
          {!isEditing ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F25C19]/10 text-[#F25C19]">
                    {avatarUrl && failedAvatarUrl !== avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt=""
                        onError={() => setFailedAvatarUrl(avatarUrl)}
                        className="h-full w-full rounded-full object-cover"
                      />
                    ) : (
                      <UserRound className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-display font-bold text-[#0E2239] dark:text-white">
                      {profile.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {profile.role} · {profile.status}
                    </p>
                  </div>
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19] dark:border-[#262e3d] dark:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit profile
                  </button>
                )}
              </div>

              <section>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Resume / CV
                </h3>
                {profile.resumes && profile.resumes.length > 0 ? (
                  <ul className="space-y-2">
                    {profile.resumes.map((resume) => (
                      <li
                        key={resume.id}
                        className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-slate-50 p-3 dark:bg-[#111620]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <FileText className="h-4 w-4 shrink-0 text-[#F25C19]" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#0E2239] dark:text-slate-100">
                              {resume.displayName}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {resume.createdAt
                                ? new Date(resume.createdAt).toLocaleDateString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })
                                : 'Primary CV'}
                              {resume.fileSize ? ` · ${resume.fileSize}` : ''}
                            </p>
                          </div>
                        </div>
                        <a
                          href={resolveApiUrl(resume.downloadUrl)}
                          download={resume.displayName}
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#F25C19] px-3 text-xs font-semibold text-white transition hover:bg-[#d94d0e]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download CV</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500 dark:bg-[#111620] dark:text-slate-400">
                    No CV uploaded yet.
                  </p>
                )}
              </section>

              <section>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Account
                </h3>
                <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Detail label="Email" value={profile.email} />
                  <Detail label="Role" value={profile.role} />
                  <Detail label="Status" value={profile.status} />
                  <Detail label="Verified" value={profile.verified ? 'Yes' : 'No'} />
                  <Detail label="Email verified" value={profile.emailVerified ? 'Yes' : 'No'} />
                  <Detail label="City" value={profile.city} />
                  <Detail label="Joined" value={profile.joinedAt} />
                </dl>
              </section>

              <section>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Profile
                </h3>
                <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Detail label="Headline" value={profile.profile.headline} />
                  <Detail label="Location" value={profile.profile.location} />
                  <Detail label="Phone" value={profile.profile.phone} />
                  <Detail label="Current role" value={profile.profile.currentRole} />
                  <Detail label="Current company" value={profile.profile.currentCompany} />
                  <Detail label="Preferred role" value={profile.profile.preferredRole} />
                  <Detail label="Preferred locations" value={profile.profile.preferredLocations.join(', ')} />
                  <Detail label="Preferred salary" value={profile.profile.preferredSalary} />
                  <Detail label="Preferred shift" value={profile.profile.preferredShift} />
                  <Detail label="Job type" value={profile.profile.jobType} />
                  <Detail label="Employment type" value={profile.profile.employmentType} />
                  <Detail label="Total experience" value={profile.profile.totalExperience} />
                  <Detail label="Current salary" value={profile.profile.currentSalary} />
                  <Detail label="Notice period" value={profile.profile.noticePeriod} />
                  <Detail label="Skills" value={profile.profile.skills.join(', ')} />
                  <Detail label="Open to work" value={profile.profile.openToWork ? 'Yes' : 'No'} />
                  <Detail label="Bio" value={profile.profile.bio} />
                  <Detail label="Summary" value={profile.profile.summary} />
                </dl>
              </section>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-slate-500">
                Email, role, account status, and verification are managed separately.
              </p>
              <TextField
                label="Name"
                value={draft.name}
                onChange={(value) => updateDraft('name', value)}
              />
              <TextField
                label="Headline"
                value={draft.headline}
                onChange={(value) => updateDraft('headline', value)}
              />
              <TextField
                label="Location"
                value={draft.location}
                onChange={(value) => updateDraft('location', value)}
              />
              <TextField
                label="Phone"
                value={draft.phone}
                onChange={(value) => updateDraft('phone', value)}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextField
                  label="Current role"
                  value={draft.currentRole}
                  onChange={(value) => updateDraft('currentRole', value)}
                />
                <TextField
                  label="Current company"
                  value={draft.currentCompany}
                  onChange={(value) => updateDraft('currentCompany', value)}
                />
                <TextField
                  label="Preferred role"
                  value={draft.preferredRole}
                  onChange={(value) => updateDraft('preferredRole', value)}
                />
                <TextField
                  label="Preferred locations (comma-separated)"
                  value={draft.preferredLocations}
                  onChange={(value) => updateDraft('preferredLocations', value)}
                />
                <TextField
                  label="Preferred salary"
                  value={draft.preferredSalary}
                  onChange={(value) => updateDraft('preferredSalary', value)}
                />
                <TextField
                  label="Preferred shift"
                  value={draft.preferredShift}
                  onChange={(value) => updateDraft('preferredShift', value)}
                />
                <TextField
                  label="Job type"
                  value={draft.jobType}
                  onChange={(value) => updateDraft('jobType', value)}
                />
                <TextField
                  label="Employment type"
                  value={draft.employmentType}
                  onChange={(value) => updateDraft('employmentType', value)}
                />
                <TextField
                  label="Total experience"
                  value={draft.totalExperience}
                  onChange={(value) => updateDraft('totalExperience', value)}
                />
                <TextField
                  label="Current salary"
                  value={draft.currentSalary}
                  onChange={(value) => updateDraft('currentSalary', value)}
                />
                <TextField
                  label="Notice period"
                  value={draft.noticePeriod}
                  onChange={(value) => updateDraft('noticePeriod', value)}
                />
                <TextField
                  label="Skills (comma-separated)"
                  value={draft.skills}
                  onChange={(value) => updateDraft('skills', value)}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#0E2239] dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={draft.openToWork}
                  onChange={(event) => updateDraft('openToWork', event.target.checked)}
                  className="h-4 w-4 accent-[#F25C19]"
                />
                Open to work
              </label>
              <TextAreaField
                label="Bio"
                value={draft.bio}
                onChange={(value) => updateDraft('bio', value)}
              />
              <TextAreaField
                label="Summary"
                value={draft.summary}
                onChange={(value) => updateDraft('summary', value)}
              />
            </div>
          )}
        </>
      )}
    </ProfileEditModal>
  );
}
