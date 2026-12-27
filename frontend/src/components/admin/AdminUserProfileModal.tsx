import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Download,
  FileText,
  Loader2,
  Pencil,
  UserRound,
} from 'lucide-react';
import { ProfileEditModal } from '../profile/ProfileEditModal';
import { resolveApiUrl } from '../../lib/api';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type {
  AdminUserProfile,
  AdminUserProfileUpdate,
  AdminUserRecord,
} from '../../types';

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
  return {
    name: user.name,
    ...user.profile,
    preferredLocations: user.profile.preferredLocations.join(', '),
    skills: user.profile.skills.join(', '),
    openToWork: user.profile.openToWork ?? true,
  };
}

function toUpdate(draft: ProfileDraft): AdminUserProfileUpdate {
  return {
    ...draft,
    preferredLocations: draft.preferredLocations
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    skills: draft.skills
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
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
        className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0E2239] outline-none focus:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#111620] dark:text-white"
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
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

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

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!profile || !draft) return;
    setSaving(true);
    setError('');
    try {
      const updatedProfile = await updateAdminUserProfile(
        profile.id,
        toUpdate(draft)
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

  return (
    <ProfileEditModal
      open={Boolean(selectedUser)}
      title={isEditing ? 'Edit user profile' : 'User profile'}
      subtitle={profile ? `${profile.name} · ${profile.email}` : selectedUser?.email}
      saving={saving}
      saveLabel="Save profile"
      hideFooter={!isEditing}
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
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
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

      {!loading && profile && draft && (
        <>
          {!isEditing ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F25C19]/10 text-[#F25C19]">
                    {profile.avatarUrl && !avatarLoadFailed ? (
                      <img
                        src={profile.avatarUrl}
                        alt=""
                        onError={() => setAvatarLoadFailed(true)}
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
