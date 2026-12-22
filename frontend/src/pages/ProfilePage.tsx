import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  Briefcase,
  Camera,
  Download,
  FileText,
  Globe,
  GraduationCap,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Save,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { MatchRing } from '../components/common/MatchRing';
import { resolveApiUrl } from '../lib/api';
import { useMileHuntStore } from '../store/useMileHuntStore';
import type { EducationItem, ExperienceItem, UserProfile } from '../types';

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function ProfilePage() {
  const storedProfile = useMileHuntStore((s) => s.profile);
  const profileLoading = useMileHuntStore((s) => s.profileLoading);
  const profileError = useMileHuntStore((s) => s.profileError);
  const fetchProfile = useMileHuntStore((s) => s.fetchProfile);
  const user = useMileHuntStore((s) => s.user);
  const updateProfile = useMileHuntStore((s) => s.updateProfile);
  const uploadPhoto = useMileHuntStore((s) => s.uploadPhoto);
  const uploadResume = useMileHuntStore((s) => s.uploadResume);
  const removeResume = useMileHuntStore((s) => s.removeResume);
  const showToast = useMileHuntStore((s) => s.showToast);

  const baseProfile = useMemo<UserProfile>(
    () => ({
      ...storedProfile,
      name: storedProfile.name || user?.name || '',
      skills: [...storedProfile.skills],
      experience: [...storedProfile.experience],
      education: [...storedProfile.education],
      links: { ...storedProfile.links },
    }),
    [storedProfile, user?.name]
  );

  const [draft, setDraft] = useState<UserProfile | null>(null);
  const form = draft ?? baseProfile;
  const setForm = (
    updater: UserProfile | ((prev: UserProfile) => UserProfile)
  ) => {
    setDraft((prev) => {
      const current = prev ?? baseProfile;
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  const [skillInput, setSkillInput] = useState('');
  const [draggingResume, setDraggingResume] = useState(false);

  const [newExp, setNewExp] = useState<Omit<ExperienceItem, 'id'>>({
    role: '',
    company: '',
    duration: '',
    summary: '',
  });
  const [showExpForm, setShowExpForm] = useState(false);

  const [newEdu, setNewEdu] = useState<Omit<EducationItem, 'id'>>({
    degree: '',
    institution: '',
    year: '',
  });
  const [showEduForm, setShowEduForm] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);

  const completionScore = useMemo(() => {
    const checks = [
      Boolean(form.name.trim()),
      Boolean(form.headline.trim()),
      Boolean(form.location.trim()),
      Boolean(form.phone.trim()),
      Boolean(form.bio.trim()),
      form.skills.length >= 3,
      form.experience.length >= 1,
      form.education.length >= 1,
      Boolean(form.resumeName),
      Boolean(form.links.linkedin || form.links.github || form.links.portfolio),
    ];
    const done = checks.filter(Boolean).length;
    return Math.round((done / checks.length) * 100);
  }, [form]);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Please select a JPEG, PNG, or WebP image.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Profile photo must be under 2 MB.', 'error');
      return;
    }
    setUploadingPhoto(true);
    try {
      const photoUrl = await uploadPhoto(file);
      setForm((prev) => ({ ...prev, photoUrl }));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to upload photo.',
        'error'
      );
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleResumeFile = async (file: File | undefined) => {
    if (!file) return;
    const isPdfOrDoc =
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf') ||
      file.name.toLowerCase().endsWith('.doc') ||
      file.name.toLowerCase().endsWith('.docx');

    if (!isPdfOrDoc) {
      showToast('Please upload a PDF or Word document.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Resume file size must be 2 MB or less.', 'error');
      return;
    }
    setUploadingResume(true);
    try {
      const result = await uploadResume(file);
      setForm((prev) => ({
        ...prev,
        resumeName: result.resumeName,
        resumeSize: result.resumeSize,
        hasResume: result.hasResume,
      }));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to upload resume.',
        'error'
      );
    } finally {
      setUploadingResume(false);
    }
  };

  const handleResumeDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingResume(false);
    handleResumeFile(e.dataTransfer.files?.[0]);
  };

  const addSkill = () => {
    const clean = skillInput.trim();
    if (!clean) return;
    if (form.skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkillInput('');
      return;
    }
    setForm((prev) => ({ ...prev, skills: [...prev.skills, clean] }));
    setSkillInput('');
  };

  const handleSkillKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addSkill();
    }
  };

  const removeSkill = (skill: string) => {
    setForm((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skill),
    }));
  };

  const handleAddExperience = () => {
    if (!newExp.role.trim() || !newExp.company.trim()) {
      showToast('Please enter both role and company.', 'error');
      return;
    }
    setForm((prev) => ({
      ...prev,
      experience: [
        ...prev.experience,
        {
          id: `exp-${Date.now()}`,
          role: newExp.role.trim(),
          company: newExp.company.trim(),
          duration: newExp.duration.trim() || '2024 – Present',
          summary: newExp.summary.trim(),
        },
      ],
    }));
    setNewExp({ role: '', company: '', duration: '', summary: '' });
    setShowExpForm(false);
  };

  const handleAddEducation = () => {
    if (!newEdu.degree.trim() || !newEdu.institution.trim()) {
      showToast('Please enter both degree and institution.', 'error');
      return;
    }
    setForm((prev) => ({
      ...prev,
      education: [
        ...prev.education,
        {
          id: `edu-${Date.now()}`,
          degree: newEdu.degree.trim(),
          institution: newEdu.institution.trim(),
          year: newEdu.year.trim() || '2025',
        },
      ],
    }));
    setNewEdu({ degree: '', institution: '', year: '' });
    setShowEduForm(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      showToast('Full name must be at least 2 characters.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateProfile(form);
      setDraft(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to save profile.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  if (profileLoading && !form.name) {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-16">
        <div className="flex flex-col items-center gap-2 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#F25C19]" />
          <p className="text-xs font-semibold text-slate-500">
            Loading profile...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 pb-16 sm:px-8 animate-fade-up">
      {profileError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <span>{profileError}</span>
          <button
            type="button"
            onClick={() => void fetchProfile()}
            className="cursor-pointer rounded-lg border border-rose-200 bg-white px-3 py-1 text-[#0E2239]"
          >
            Retry
          </button>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Profile Header Card */}
        <section className="mh-card rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              {/* Avatar Upload */}
              <div className="relative">
                {form.photoUrl ? (
                  <img
                    src={resolveApiUrl(form.photoUrl)}
                    alt={form.name}
                    className="h-20 w-20 rounded-full border-2 border-[#DCE8F2] object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#0E2239] font-display text-xl font-extrabold text-white">
                    {getInitials(form.name || 'MH')}
                  </div>
                )}

                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                  aria-label="Upload profile photo"
                  className="btn-orange absolute -right-1 -bottom-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white shadow-sm disabled:opacity-60"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </div>

              <div>
                <h1 className="font-display text-2xl font-extrabold text-[#0E2239]">
                  {form.name || 'Your Profile'}
                </h1>
                <p className="mt-0.5 text-sm font-medium text-slate-600">
                  {form.headline || 'Add a crisp professional headline'}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  {form.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#F25C19]" />
                      {form.location}
                    </span>
                  )}
                  {form.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-[#0E2239]" />
                      {form.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Completion Ring + Save CTA */}
            <div className="flex w-full items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:w-auto">
              <div className="flex items-center gap-3">
                <MatchRing score={completionScore} />
                <div>
                  <p className="font-display text-xs font-bold text-[#0E2239]">
                    Profile Strength
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {completionScore >= 80 ? 'Recruiter Ready' : 'Keep adding details'}
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="btn-orange font-nav inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Personal Info & Bio */}
        <section className="mh-card rounded-3xl p-6 sm:p-8">
          <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
            Personal Information &amp; Bio
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
              >
                Phone Number
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-location"
                className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
              >
                Location
              </label>
              <input
                id="profile-location"
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g., Mumbai, Maharashtra"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-headline"
                className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
              >
                Headline
              </label>
              <input
                id="profile-headline"
                type="text"
                value={form.headline}
                onChange={(e) => setForm({ ...form, headline: e.target.value })}
                placeholder="e.g., Full Stack Developer · React & Node.js"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="profile-bio"
                className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
              >
                About / Bio
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                placeholder="Summarize your experience, key achievements, and target roles..."
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Skills */}
        <section className="mh-card rounded-3xl p-6 sm:p-8">
          <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
            Skills
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Add technical and domain skills to improve your job match scores
          </p>

          <div className="mt-4 flex gap-2">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={handleSkillKeyDown}
              placeholder="Type a skill (e.g., Next.js) and press Enter"
              className="flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
            />
            <button
              type="button"
              onClick={addSkill}
              className="font-nav inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0E2239] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#13294B]"
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {form.skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE8F2] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0E2239]"
              >
                <span>{skill}</span>
                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
                  aria-label={`Remove ${skill}`}
                  className="cursor-pointer rounded-full text-slate-400 hover:text-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        </section>

        {/* Experience & Education */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Experience */}
          <section className="mh-card rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-[#F25C19]" />
                <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                  Experience
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowExpForm((v) => !v)}
                className="font-nav inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19]"
              >
                <Plus className="h-3.5 w-3.5 text-[#F25C19]" />
                <span>Add Role</span>
              </button>
            </div>

            {showExpForm && (
              <div className="mt-4 space-y-2.5 rounded-2xl border border-[#DCE8F2] bg-[#F8FAFC] p-4">
                <input
                  type="text"
                  placeholder="Role (e.g., Frontend Developer)"
                  value={newExp.role}
                  onChange={(e) => setNewExp({ ...newExp, role: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs focus:border-[#F25C19] focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Company"
                    value={newExp.company}
                    onChange={(e) =>
                      setNewExp({ ...newExp, company: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs focus:border-[#F25C19] focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Duration (e.g., 2023–2025)"
                    value={newExp.duration}
                    onChange={(e) =>
                      setNewExp({ ...newExp, duration: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs focus:border-[#F25C19] focus:outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Key impact or responsibilities..."
                  value={newExp.summary}
                  onChange={(e) =>
                    setNewExp({ ...newExp, summary: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs focus:border-[#F25C19] focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowExpForm(false)}
                    className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddExperience}
                    className="btn-orange cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                  >
                    Save Role
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 space-y-3">
              {form.experience.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No experience added yet.
                </p>
              ) : (
                form.experience.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-bold text-[#0E2239]">
                          {item.role}
                        </p>
                        <p className="text-xs font-semibold text-slate-500">
                          {item.company} · {item.duration}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            experience: prev.experience.filter(
                              (e) => e.id !== item.id
                            ),
                          }))
                        }
                        aria-label="Delete experience"
                        className="cursor-pointer text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {item.summary && (
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {item.summary}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Education */}
          <section className="mh-card rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[#F25C19]" />
                <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                  Education
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowEduForm((v) => !v)}
                className="font-nav inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19]"
              >
                <Plus className="h-3.5 w-3.5 text-[#F25C19]" />
                <span>Add Degree</span>
              </button>
            </div>

            {showEduForm && (
              <div className="mt-4 space-y-2.5 rounded-2xl border border-[#DCE8F2] bg-[#F8FAFC] p-4">
                <input
                  type="text"
                  placeholder="Degree (e.g., B.E. Information Technology)"
                  value={newEdu.degree}
                  onChange={(e) => setNewEdu({ ...newEdu, degree: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs focus:border-[#F25C19] focus:outline-none"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Institution"
                    value={newEdu.institution}
                    onChange={(e) =>
                      setNewEdu({ ...newEdu, institution: e.target.value })
                    }
                    className="col-span-2 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs focus:border-[#F25C19] focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Year"
                    value={newEdu.year}
                    onChange={(e) => setNewEdu({ ...newEdu, year: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs focus:border-[#F25C19] focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEduForm(false)}
                    className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddEducation}
                    className="btn-orange cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                  >
                    Save Degree
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 space-y-3">
              {form.education.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No education added yet.
                </p>
              ) : (
                form.education.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-[#0E2239]">
                        {item.degree}
                      </p>
                      <p className="text-xs font-semibold text-slate-500">
                        {item.institution} · Class of {item.year}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          education: prev.education.filter(
                            (e) => e.id !== item.id
                          ),
                        }))
                      }
                      aria-label="Delete education"
                      className="cursor-pointer text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Resume Upload (seekers only) + Social Links */}
        <div
          className={`grid grid-cols-1 gap-6 ${
            user?.role === 'seeker' ? 'lg:grid-cols-2' : ''
          }`}
        >
          {user?.role === 'seeker' && (
          <section className="mh-card rounded-3xl p-6">
            <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
              Resume / CV
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Upload PDF or Word document (max 2 MB)
            </p>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingResume(true);
              }}
              onDragLeave={() => setDraggingResume(false)}
              onDrop={handleResumeDrop}
              onClick={() => resumeInputRef.current?.click()}
              className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                draggingResume
                  ? 'border-[#F25C19] bg-[#F25C19]/[0.05]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#F25C19]'
              }`}
            >
              <UploadCloud className="h-8 w-8 text-[#F25C19]" />
              <p className="mt-2 text-xs font-semibold text-[#0E2239]">
                {uploadingResume ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F25C19]" />
                    Uploading resume...
                  </span>
                ) : (
                  <>
                    Drag &amp; drop your resume here, or{' '}
                    <span className="text-[#F25C19] underline">browse</span>
                  </>
                )}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                PDF, DOC, DOCX up to 2 MB (private access only)
              </p>
              <input
                ref={resumeInputRef}
                type="file"
                accept=".pdf,.doc,.docx,application/pdf"
                onChange={(e) => void handleResumeFile(e.target.files?.[0])}
                className="hidden"
              />
            </div>

            {form.resumeName && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#DCE8F2] bg-[#DCE8F2]/30 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <FileText className="h-5 w-5 shrink-0 text-[#0E2239]" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0E2239]">
                      {form.resumeName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {form.resumeSize || 'Ready'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {form.hasResume && user?.id && (
                    <a
                      href={resolveApiUrl(`/api/profile/resumes/${user.id}`)}
                      aria-label="Download resume"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0E2239] hover:text-[#F25C19]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await removeResume();
                        setForm((prev) => ({
                          ...prev,
                          resumeName: '',
                          resumeSize: '',
                          hasResume: false,
                        }));
                      } catch (err) {
                        showToast(
                          err instanceof Error
                            ? err.message
                            : 'Failed to remove resume.',
                          'error'
                        );
                      }
                    }}
                    aria-label="Remove resume"
                    className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </section>
          )}

          {/* Social Links */}
          <section className="mh-card rounded-3xl p-6">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#F25C19]" />
              <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                Social &amp; Portfolio Links
              </h2>
            </div>
            <div className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="link-github"
                  className="mb-1 block text-xs font-semibold text-[#0E2239]"
                >
                  GitHub URL
                </label>
                <input
                  id="link-github"
                  type="url"
                  value={form.links.github}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      links: { ...form.links, github: e.target.value },
                    })
                  }
                  placeholder="https://github.com/username"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="link-linkedin"
                  className="mb-1 block text-xs font-semibold text-[#0E2239]"
                >
                  LinkedIn URL
                </label>
                <input
                  id="link-linkedin"
                  type="url"
                  value={form.links.linkedin}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      links: { ...form.links, linkedin: e.target.value },
                    })
                  }
                  placeholder="https://linkedin.com/in/username"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="link-portfolio"
                  className="mb-1 block text-xs font-semibold text-[#0E2239]"
                >
                  Portfolio Website
                </label>
                <input
                  id="link-portfolio"
                  type="url"
                  value={form.links.portfolio}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      links: { ...form.links, portfolio: e.target.value },
                    })
                  }
                  placeholder="https://yourportfolio.dev"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Save Bar */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn-orange font-nav inline-flex cursor-pointer items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold shadow-md shadow-[#F25C19]/20 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
          </button>
        </div>
      </form>
    </main>
  );
}
