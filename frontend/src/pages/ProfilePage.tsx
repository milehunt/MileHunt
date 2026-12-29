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
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  Calendar,
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  GraduationCap,
  IndianRupee,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Send,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { MatchRing } from '../components/common/MatchRing';
import { MemberProfileModal } from '../components/modals/MemberProfileModal';
import { ImageLightbox } from '../components/common/ImageLightbox';
import { UserAvatar } from '../components/common/UserAvatar';
import { ProfileEditModal } from '../components/profile/ProfileEditModal';
import { RecruiterProfileView } from '../components/profile/RecruiterProfileView';
import { INDIA_CITIES } from '../constants/indiaCities';
import { INDIA_STATES } from '../constants/indiaStates';
import { resolveApiUrl } from '../lib/api';
import { useMileHuntStore } from '../store/useMileHuntStore';
import { getProfileViewNotificationId } from '../utils/notifications';
import { calculateProfileCompletion } from '../utils/profileCompletion';
import type { EducationItem, ExperienceItem } from '../types';

type ActiveModal =
  | null
  | 'hero'
  | 'performance'
  | 'preferences'
  | 'basic'
  | 'skills'
  | 'experience'
  | 'education'
  | 'links';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0E2239] placeholder:text-slate-400 focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100';

const LABEL_CLASS =
  'mb-1.5 block text-xs font-semibold text-[#0E2239] dark:text-slate-200';

const EDIT_BTN_CLASS =
  'flex min-h-[40px] min-w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full text-sky-600 transition hover:bg-sky-50 active:scale-95 dark:text-sky-400 dark:hover:bg-sky-500/10';

const CARD_CLASS =
  'rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-[#262e3d] dark:bg-[#161b26]';

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatInrSalary(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Not added yet';
  if (trimmed.includes('₹') || /[a-zA-Z]/.test(trimmed)) return trimmed;
  const digitsOnly = trimmed.replace(/[,\s]/g, '');
  if (/^\d+$/.test(digitsOnly)) {
    return `₹ ${Number(digitsOnly).toLocaleString('en-IN')}`;
  }
  return trimmed;
}

function readPhotoAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Could not read the selected photo.'));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the selected photo.'));
    reader.readAsDataURL(file);
  });
}

export function ProfilePage() {
  const navigate = useNavigate();
  const profile = useMileHuntStore((s) => s.profile);
  const profileLoading = useMileHuntStore((s) => s.profileLoading);
  const profileError = useMileHuntStore((s) => s.profileError);
  const fetchProfile = useMileHuntStore((s) => s.fetchProfile);
  const user = useMileHuntStore((s) => s.user);
  const updateProfile = useMileHuntStore((s) => s.updateProfile);
  const uploadPhoto = useMileHuntStore((s) => s.uploadPhoto);
  const removeAvatar = useMileHuntStore((s) => s.removeAvatar);
  const uploadResume = useMileHuntStore((s) => s.uploadResume);
  const removeResume = useMileHuntStore((s) => s.removeResume);
  const chatPeople = useMileHuntStore((s) => s.chatPeople);
  const fetchChatPeople = useMileHuntStore((s) => s.fetchChatPeople);
  const chatPeopleLoading = useMileHuntStore((s) => s.chatPeopleLoading);
  const chatPeopleError = useMileHuntStore((s) => s.chatPeopleError);
  const seenNotificationIds = useMileHuntStore((s) => s.seenNotificationIds);
  const markAllNotificationsRead = useMileHuntStore(
    (s) => s.markAllNotificationsRead
  );
  const showToast = useMileHuntStore((s) => s.showToast);

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [connectionsModalOpen, setConnectionsModalOpen] = useState(false);
  const [profileModalMemberId, setProfileModalMemberId] = useState<string | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const [showPhotoLightbox, setShowPhotoLightbox] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [deletingResumeId, setDeletingResumeId] = useState<string | null>(null);
  const [draggingResume, setDraggingResume] = useState(false);
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [cachedPhotoUrl, setCachedPhotoUrl] = useState<string | null>(null);

  const cachedPhotoKey = user?.id ? `milehunt:profile-photo:${user.id}` : null;

  useEffect(() => {
    try {
      setCachedPhotoUrl(cachedPhotoKey ? localStorage.getItem(cachedPhotoKey) : null);
    } catch {
      setCachedPhotoUrl(null);
    }
  }, [cachedPhotoKey]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  // Modal form drafts
  const [heroDraft, setHeroDraft] = useState({
    name: '',
    currentRole: '',
    currentCompany: '',
    summary: '',
  });
  const [prefDraft, setPrefDraft] = useState({
    preferredLocationsText: '',
    preferredRole: '',
    preferredSalary: '',
    preferredShift: '',
    jobType: '',
    employmentType: '',
  });
  const [basicDraft, setBasicDraft] = useState({
    totalExperience: '',
    city: '',
    state: '',
    currentSalary: '',
    noticePeriod: '',
    phone: '',
  });
  const [skillsDraft, setSkillsDraft] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [expDraft, setExpDraft] = useState<ExperienceItem>({
    id: '',
    role: '',
    company: '',
    duration: '',
    summary: '',
  });
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [eduDraft, setEduDraft] = useState<EducationItem>({
    id: '',
    degree: '',
    institution: '',
    year: '',
  });
  const [editingEduId, setEditingEduId] = useState<string | null>(null);
  const [linksDraft, setLinksDraft] = useState({
    github: '',
    linkedin: '',
    portfolio: '',
  });

  const photoInputRef = useRef<HTMLInputElement>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void fetchProfile();
    void fetchChatPeople({ silent: true });
  }, [fetchProfile, fetchChatPeople]);

  const myConnections = useMemo(
    () =>
      chatPeople.filter(
        (p) => !p.isSelf && p.connectionStatus === 'accepted'
      ),
    [chatPeople]
  );

  const pendingIncomingRequests = useMemo(
    () =>
      chatPeople.filter(
        (p) => !p.isSelf && p.connectionStatus === 'pending_received'
      ),
    [chatPeople]
  );

  const displayName = profile.name || user?.name || 'Your Profile';
  const remotePhotoUrl = profile.photoUrl ? resolveApiUrl(profile.photoUrl) : '';
  const resolvedPhoto = photoPreviewUrl || (
    remotePhotoUrl && failedPhotoUrl !== remotePhotoUrl
      ? remotePhotoUrl
      : cachedPhotoUrl || ''
  );
  const showPhoto = Boolean(resolvedPhoto && failedPhotoUrl !== resolvedPhoto);

  const roleCompanyLine = useMemo(() => {
    const role = profile.currentRole?.trim();
    const company = profile.currentCompany?.trim();
    if (role && company) return `${role}, ${company}`;
    if (role) return role;
    if (company) return company;
    return profile.headline?.trim() || 'Add your current role & company';
  }, [profile.currentRole, profile.currentCompany, profile.headline]);

  const summaryLine =
    profile.summary?.trim() ||
    profile.bio?.trim() ||
    'Add a short summary about your experience and career goals.';

  const recruiterStats = profile.recruiterStats ?? {
    resumeDownloads: 0,
    profileBookmarked: 0,
    profileShortlisted: 0,
    profileViewed: 0,
  };
  const profileViewedCount = recruiterStats.profileViewed ?? 0;
  const totalRecruiterActions =
    profileViewedCount +
    recruiterStats.resumeDownloads +
    recruiterStats.profileBookmarked +
    recruiterStats.profileShortlisted;
  const recruiterActivity = profile.recruiterActivity ?? [];
  const unseenViewNotifIds = useMemo(
    () =>
      recruiterActivity
        .filter((item) => item.type === 'view')
        .slice(0, 10)
        .map((item) => getProfileViewNotificationId(item))
        .filter((id) => !seenNotificationIds.includes(id)),
    [recruiterActivity, seenNotificationIds]
  );
  const openPerformanceModal = () => {
    setActiveModal('performance');
    if (unseenViewNotifIds.length > 0) {
      markAllNotificationsRead(unseenViewNotifIds);
    }
  };

  const completionScore = useMemo(
    () => calculateProfileCompletion(user, profile),
    [profile, user]
  );

  // Modal openers
  const openHeroModal = () => {
    setHeroDraft({
      name: profile.name || user?.name || '',
      currentRole: profile.currentRole || '',
      currentCompany: profile.currentCompany || '',
      summary: profile.summary || profile.bio || '',
    });
    setActiveModal('hero');
  };

  const openPreferencesModal = () => {
    setPrefDraft({
      preferredLocationsText: (profile.preferredLocations ?? []).join(', '),
      preferredRole: profile.preferredRole || '',
      preferredSalary: profile.preferredSalary || '',
      preferredShift: profile.preferredShift || '',
      jobType: profile.jobType || '',
      employmentType: profile.employmentType || '',
    });
    setActiveModal('preferences');
  };

  const openBasicModal = () => {
    const locationParts = (profile.location || '').split(',').map((part) => part.trim()).filter(Boolean);
    const matchingState = INDIA_STATES.find((state) =>
      locationParts.some((part) => part.toLowerCase() === state.toLowerCase())
    ) || '';
    const stateIndex = matchingState
      ? locationParts.findIndex((part) => part.toLowerCase() === matchingState.toLowerCase())
      : -1;
    setBasicDraft({
      totalExperience: profile.totalExperience || '',
      city: stateIndex >= 0 ? locationParts.slice(0, stateIndex).join(', ') : (locationParts[0] || ''),
      state: matchingState,
      currentSalary: profile.currentSalary || '',
      noticePeriod: profile.noticePeriod || '',
      phone: profile.phone || '',
    });
    setActiveModal('basic');
  };

  const openSkillsModal = () => {
    setSkillsDraft([...profile.skills]);
    setSkillInput('');
    setActiveModal('skills');
  };

  const openExpModal = (item?: ExperienceItem) => {
    if (item) {
      setEditingExpId(item.id);
      setExpDraft({ ...item });
    } else {
      setEditingExpId(null);
      setExpDraft({
        id: `exp-${Date.now()}`,
        role: '',
        company: '',
        duration: '',
        summary: '',
      });
    }
    setActiveModal('experience');
  };

  const openEduModal = (item?: EducationItem) => {
    if (item) {
      setEditingEduId(item.id);
      setEduDraft({ ...item });
    } else {
      setEditingEduId(null);
      setEduDraft({
        id: `edu-${Date.now()}`,
        degree: '',
        institution: '',
        year: '',
      });
    }
    setActiveModal('education');
  };

  const openLinksModal = () => {
    setLinksDraft({ ...profile.links });
    setActiveModal('links');
  };

  // Upload handlers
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
    const previewUrl = URL.createObjectURL(file);
    setPhotoPreviewUrl(previewUrl);
    setFailedPhotoUrl(null);
    setUploadingPhoto(true);
    try {
      await uploadPhoto(file);
      setFailedPhotoUrl(null);
      try {
        const dataUrl = await readPhotoAsDataUrl(file);
        setCachedPhotoUrl(dataUrl);
        if (cachedPhotoKey) localStorage.setItem(cachedPhotoKey, dataUrl);
      } catch {
        // Cloud storage remains the primary photo store if local caching is unavailable.
      }
    } catch (err) {
      setPhotoPreviewUrl(null);
      showToast(
        err instanceof Error ? err.message : 'Failed to upload photo.',
        'error'
      );
    } finally {
      setPhotoPreviewUrl(null);
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    setRemovingPhoto(true);
    try {
      await removeAvatar();
      setCachedPhotoUrl(null);
      setFailedPhotoUrl(null);
      try {
        if (cachedPhotoKey) localStorage.removeItem(cachedPhotoKey);
      } catch {
        // Ignore browser storage restrictions after server removal.
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not remove profile photo.', 'error');
    } finally {
      setRemovingPhoto(false);
    }
  };

  const MAX_RESUMES = 5;
  const resumeList = useMemo(() => {
    if (profile.resumes && profile.resumes.length > 0) {
      return profile.resumes;
    }
    if (profile.resumeName && profile.hasResume && user?.id) {
      return [
        {
          id: 'primary',
          displayName: profile.resumeName,
          fileSize: profile.resumeSize || 'Uploaded',
          createdAt: '',
          downloadUrl: `/api/profile/resumes/${user.id}`,
        },
      ];
    }
    return [];
  }, [profile.resumes, profile.resumeName, profile.resumeSize, profile.hasResume, user]);

  const handleResumeFiles = async (fileList: FileList | File[] | null | undefined) => {
    const files = fileList ? Array.from(fileList) : [];
    if (files.length === 0) return;

    const remainingSlots = MAX_RESUMES - resumeList.length;
    if (remainingSlots <= 0) {
      showToast(
        `You can upload up to ${MAX_RESUMES} resumes. Delete one to add another.`,
        'error'
      );
      return;
    }

    const toUpload = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      showToast(
        `Only ${remainingSlots} more resume${remainingSlots === 1 ? '' : 's'} can be added (max ${MAX_RESUMES}).`,
        'error'
      );
    }

    setUploadingResume(true);
    try {
      for (const file of toUpload) {
        const isPdf =
          file.type === 'application/pdf' ||
          file.name.toLowerCase().endsWith('.pdf');

        if (!isPdf) {
          showToast(
            `"${file.name}" skipped — upload PDF only.`,
            'error'
          );
          continue;
        }
        if (file.size > 5 * 1024 * 1024) {
          showToast(
            `"${file.name}" skipped — file must be 5 MB or less.`,
            'error'
          );
          continue;
        }
        await uploadResume(file);
      }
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
    void handleResumeFiles(e.dataTransfer.files);
  };

  const handleDeleteResume = async (resumeId: string) => {
    setDeletingResumeId(resumeId);
    try {
      await removeResume(resumeId);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete resume.',
        'error'
      );
    } finally {
      setDeletingResumeId(null);
    }
  };

  // Save handlers
  const saveSection = async (
    payload: Parameters<typeof updateProfile>[0],
    message: string
  ) => {
    setSaving(true);
    try {
      await updateProfile(payload, message);
      setActiveModal(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to save changes.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHero = (e: FormEvent) => {
    e.preventDefault();
    if (heroDraft.name.trim().length < 2) {
      showToast('Full name must be at least 2 characters.', 'error');
      return;
    }
    const headline =
      heroDraft.currentRole.trim() && heroDraft.currentCompany.trim()
        ? `${heroDraft.currentRole.trim()} · ${heroDraft.currentCompany.trim()}`
        : heroDraft.currentRole.trim() || heroDraft.currentCompany.trim();
    void saveSection(
      {
        name: heroDraft.name.trim(),
        currentRole: heroDraft.currentRole.trim(),
        currentCompany: heroDraft.currentCompany.trim(),
        summary: heroDraft.summary.trim(),
        bio: heroDraft.summary.trim(),
        ...(headline ? { headline } : {}),
      },
      'Profile header updated!'
    );
  };

  const handleSavePreferences = (e: FormEvent) => {
    e.preventDefault();
    const locations = prefDraft.preferredLocationsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    void saveSection(
      {
        preferredLocations: locations,
        preferredRole: prefDraft.preferredRole.trim(),
        preferredSalary: prefDraft.preferredSalary.trim(),
        preferredShift: prefDraft.preferredShift.trim(),
        jobType: prefDraft.jobType.trim(),
        employmentType: prefDraft.employmentType.trim(),
      },
      'Career preferences saved!'
    );
  };

  const handleSaveBasic = (e: FormEvent) => {
    e.preventDefault();
    void saveSection(
      {
        totalExperience: basicDraft.totalExperience.trim(),
        location: [basicDraft.city.trim(), basicDraft.state].filter(Boolean).join(', '),
        currentSalary: basicDraft.currentSalary.trim(),
        noticePeriod: basicDraft.noticePeriod.trim(),
        phone: basicDraft.phone.trim(),
      },
      'Basic details saved!'
    );
  };

  const addDraftSkill = () => {
    const clean = skillInput.trim();
    if (!clean) return;
    if (skillsDraft.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkillInput('');
      return;
    }
    setSkillsDraft((prev) => [...prev, clean]);
    setSkillInput('');
  };

  const handleSkillKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addDraftSkill();
    }
  };

  const handleSaveSkills = (e: FormEvent) => {
    e.preventDefault();
    void saveSection({ skills: skillsDraft }, 'Skills updated!');
  };

  const handleSaveExp = (e: FormEvent) => {
    e.preventDefault();
    if (!expDraft.role.trim() || !expDraft.company.trim()) {
      showToast('Please enter both role and company.', 'error');
      return;
    }
    const cleanItem: ExperienceItem = {
      id: editingExpId ?? (expDraft.id || `exp-${Date.now()}`),
      role: expDraft.role.trim(),
      company: expDraft.company.trim(),
      duration: expDraft.duration.trim() || 'Present',
      summary: expDraft.summary.trim(),
    };
    const nextList = editingExpId
      ? profile.experience.map((item) =>
          item.id === editingExpId ? cleanItem : item
        )
      : [...profile.experience, cleanItem];
    void saveSection(
      { experience: nextList },
      editingExpId ? 'Experience updated!' : 'Experience added!'
    );
  };

  const handleDeleteExp = (id: string) => {
    const nextList = profile.experience.filter((item) => item.id !== id);
    void saveSection({ experience: nextList }, 'Experience removed.');
  };

  const handleSaveEdu = (e: FormEvent) => {
    e.preventDefault();
    if (!eduDraft.degree.trim() || !eduDraft.institution.trim()) {
      showToast('Please enter both degree and institution.', 'error');
      return;
    }
    const cleanItem: EducationItem = {
      id: editingEduId ?? (eduDraft.id || `edu-${Date.now()}`),
      degree: eduDraft.degree.trim(),
      institution: eduDraft.institution.trim(),
      year: eduDraft.year.trim() || 'Present',
    };
    const nextList = editingEduId
      ? profile.education.map((item) =>
          item.id === editingEduId ? cleanItem : item
        )
      : [...profile.education, cleanItem];
    void saveSection(
      { education: nextList },
      editingEduId ? 'Education updated!' : 'Education added!'
    );
  };

  const handleDeleteEdu = (id: string) => {
    const nextList = profile.education.filter((item) => item.id !== id);
    void saveSection({ education: nextList }, 'Education removed.');
  };

  const handleSaveLinks = (e: FormEvent) => {
    e.preventDefault();
    void saveSection(
      {
        links: {
          github: linksDraft.github.trim(),
          linkedin: linksDraft.linkedin.trim(),
          portfolio: linksDraft.portfolio.trim(),
        },
      },
      'Social links updated!'
    );
  };

  if (user?.role === 'recruiter') {
    return <RecruiterProfileView />;
  }

  if (profileLoading && !profile.name && !user?.name) {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-16">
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
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-5 pb-24 sm:px-6 md:space-y-6 md:px-8 md:py-8 md:pb-16 animate-fade-up">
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

      {/* A. Centered Profile Hero Header */}
      <section className={`${CARD_CLASS} relative overflow-hidden p-5 sm:p-8`}>
        {/* Top Row: Profile Strength pill (left) + Edit Pencil (right) */}
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 dark:border-[#262e3d] dark:bg-[#0f141c]">
            <MatchRing score={completionScore} />
            <span className="text-[11px] font-bold text-[#0E2239] dark:text-slate-200">
              Complete
            </span>
          </div>

          <button
            type="button"
            onClick={openHeroModal}
            aria-label="Edit profile header"
            className={EDIT_BTN_CLASS}
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>

        {/* Centered Avatar + Identity */}
        <div className="mt-2 flex flex-col items-center text-center sm:mt-0">
          <div className="relative">
            <UserAvatar
              user={{ id: user?.id, name: displayName, avatarUrl: resolvedPhoto }}
              size="xl"
              onClick={showPhoto ? () => setShowPhotoLightbox(true) : undefined}
              onImageError={() => setFailedPhotoUrl(resolvedPhoto)}
              className="ring-4 ring-slate-100 dark:ring-[#262e3d]"
            />

            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => photoInputRef.current?.click()}
              aria-label="Change profile photo"
              className="btn-orange absolute -right-0.5 -bottom-0.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white shadow-sm transition active:scale-95 disabled:opacity-60 dark:border-[#161b26]"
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
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handlePhotoChange(e)}
              className="hidden"
            />
          </div>

          {(profile.avatarUrl || profile.photoUrl) && (
            <button
              type="button"
              disabled={removingPhoto || uploadingPhoto}
              onClick={() => void handleRemovePhoto()}
              className="mt-2 text-xs font-semibold text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-[#F97316] disabled:opacity-50"
            >
              {removingPhoto ? 'Removing photo…' : 'Remove photo'}
            </button>
          )}

          <h1 className="mt-3.5 font-display text-xl font-extrabold text-[#0E2239] sm:text-2xl dark:text-white">
            {displayName}
          </h1>
          <p className="mt-0.5 text-sm font-medium text-slate-600 dark:text-slate-300">
            {roleCompanyLine}
          </p>
          <p className="mt-1.5 line-clamp-2 max-w-xl text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-slate-400">
            {summaryLine}
          </p>

          <button
            type="button"
            onClick={() => {
              setConnectionsModalOpen(true);
              void fetchChatPeople();
            }}
            aria-label={`View ${myConnections.length} connections`}
            aria-haspopup="dialog"
            aria-expanded={connectionsModalOpen}
            aria-controls="profile-connections-dialog"
            className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-[#0E2239] transition hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
          >
            <Users className="h-3.5 w-3.5 text-[#F25C19]" />
            <span>
              {myConnections.length}{' '}
              {myConnections.length === 1 ? 'connection' : 'connections'}
            </span>
            {pendingIncomingRequests.length > 0 && (
              <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F25C19] px-1 text-[10px] font-bold text-white">
                {pendingIncomingRequests.length}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* Main Cards Grid: Exact mobile sequence (Performance → Preferences → Basic details), balanced PC layout */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:gap-5">
        {/* B. Card 1 — Here's how your profile is performing */}
        <section className={`${CARD_CLASS} order-1 md:col-span-5`}>
          <h2 className="font-display text-base font-extrabold text-[#0E2239] sm:text-lg dark:text-white">
            Here&apos;s how your profile is performing
          </h2>

          <div className="mt-4 flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-amber-200 bg-amber-50 font-display text-lg font-extrabold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
              {totalRecruiterActions}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-[#0E2239] dark:text-white">
                  Recruiter actions
                </p>
                {unseenViewNotifIds.length > 0 && (
                  <button
                    type="button"
                    onClick={openPerformanceModal}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#F25C19]/10 px-2 py-0.5 text-[10px] font-bold text-[#F25C19] transition hover:bg-[#F25C19]/15"
                  >
                    <Eye className="h-3 w-3" />
                    <span>
                      {unseenViewNotifIds.length} new{' '}
                      {unseenViewNotifIds.length === 1 ? 'view' : 'views'}
                    </span>
                  </button>
                )}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {profileViewedCount} Profile viewed,{' '}
                {recruiterStats.resumeDownloads} Resume downloaded,{' '}
                {recruiterStats.profileBookmarked} Profile bookmarked,{' '}
                {recruiterStats.profileShortlisted} Profile shortlisted
              </p>
              <button
                type="button"
                onClick={openPerformanceModal}
                className="mt-2 inline-flex cursor-pointer items-center text-xs font-bold text-sky-600 transition hover:underline dark:text-sky-400"
              >
                View details
              </button>
            </div>
          </div>
        </section>

        {/* C. Card 2 — Your career preferences */}
        <section
          className={`${CARD_CLASS} order-2 md:order-3 md:col-span-12`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-extrabold text-[#0E2239] sm:text-lg dark:text-white">
              Your career preferences
            </h2>
            <button
              type="button"
              onClick={openPreferencesModal}
              aria-label="Edit career preferences"
              className={EDIT_BTN_CLASS}
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-3 lg:gap-5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Preferred location
              </p>
              <p className="mt-1 truncate text-sm font-semibold text-[#0E2239] dark:text-slate-100">
                {profile.preferredLocations?.length
                  ? profile.preferredLocations.join(', ')
                  : 'Not set'}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Preferred role
              </p>
              <p className="mt-1 truncate text-sm font-semibold text-[#0E2239] dark:text-slate-100">
                {profile.preferredRole || 'Not set'}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Preferred salary
              </p>
              <p className="mt-1 truncate text-sm font-semibold text-[#0E2239] dark:text-slate-100">
                {profile.preferredSalary
                  ? formatInrSalary(profile.preferredSalary)
                  : 'Not set'}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Preferred shift
              </p>
              <p className="mt-1 truncate text-sm font-semibold text-[#0E2239] dark:text-slate-100">
                {profile.preferredShift || 'Not set'}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Job type
              </p>
              <p className="mt-1 truncate text-sm font-semibold text-[#0E2239] dark:text-slate-100">
                {profile.jobType || 'Not set'}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Employment type
              </p>
              <p className="mt-1 truncate text-sm font-semibold text-[#0E2239] dark:text-slate-100">
                {profile.employmentType || 'Not set'}
              </p>
            </div>
          </div>
        </section>

        {/* D. Card 3 — Basic details */}
        <section
          className={`${CARD_CLASS} order-3 md:order-2 md:col-span-7`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-extrabold text-[#0E2239] sm:text-lg dark:text-white">
              Basic details
            </h2>
            <button
              type="button"
              onClick={openBasicModal}
              aria-label="Edit basic details"
              className={EDIT_BTN_CLASS}
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>

          <ul className="mt-3 space-y-3 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0">
            <li className="flex items-center gap-3 text-sm text-[#0E2239] dark:text-slate-200">
              <Briefcase className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate">
                {profile.totalExperience || 'Add total experience'}
              </span>
            </li>
            <li className="flex items-center gap-3 text-sm text-[#0E2239] dark:text-slate-200">
              <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="min-w-0">
                <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Current city / location
                </span>
                <span className="block truncate font-semibold">
                  {profile.location || 'Add current city'}
                </span>
              </span>
            </li>
            <li className="flex items-center gap-3 text-sm text-[#0E2239] dark:text-slate-200">
              <IndianRupee className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate">
                {profile.currentSalary
                  ? formatInrSalary(profile.currentSalary)
                  : 'Add current salary'}
              </span>
            </li>
            <li className="flex items-center gap-3 text-sm text-[#0E2239] dark:text-slate-200">
              <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate">
                {profile.noticePeriod || 'Add notice period'}
              </span>
            </li>
            <li className="flex items-center gap-3 text-sm text-[#0E2239] dark:text-slate-200">
              <Phone className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate">
                {profile.phone || 'Add phone number'}
              </span>
            </li>
            {user?.email && (
              <li className="flex items-center gap-3 text-sm text-[#0E2239] dark:text-slate-200">
                <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="truncate">{user.email}</span>
              </li>
            )}
          </ul>
        </section>

        {/* E. Skills */}
        <section className={`${CARD_CLASS} order-4 md:col-span-6`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-extrabold text-[#0E2239] sm:text-lg dark:text-white">
              Skills
            </h2>
            <button
              type="button"
              onClick={openSkillsModal}
              aria-label="Edit skills"
              className={EDIT_BTN_CLASS}
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>

          {profile.skills.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              No skills added yet. Tap the pencil icon to add skills.
            </p>
          ) : (
            <div className="mt-3.5 flex flex-wrap gap-2">
              {profile.skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-[#0E2239] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* E. Social Links */}
        <section className={`${CARD_CLASS} order-5 md:col-span-6`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#F25C19]" />
              <h2 className="font-display text-base font-extrabold text-[#0E2239] sm:text-lg dark:text-white">
                Social Links
              </h2>
            </div>
            <button
              type="button"
              onClick={openLinksModal}
              aria-label="Edit social links"
              className={EDIT_BTN_CLASS}
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>

          <ul className="mt-3 space-y-2.5 text-sm">
            {[
              { label: 'GitHub', value: profile.links.github },
              { label: 'LinkedIn', value: profile.links.linkedin },
              { label: 'Portfolio', value: profile.links.portfolio },
            ].map((row) => (
              <li
                key={row.label}
                className="flex items-center justify-between gap-3"
              >
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {row.label}
                </span>
                {row.value ? (
                  <a
                    href={row.value}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-w-0 items-center gap-1 text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
                  >
                    <span className="truncate">{row.value}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    Not added
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* E. Resume / CV Upload (multiple resumes allowed, all signed-in users) */}
        <section className={`${CARD_CLASS} order-6 md:col-span-12`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0E2239] sm:text-lg dark:text-white">
                Resume / CV
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Upload up to {MAX_RESUMES} PDF resumes (max 5 MB each,
                private access only)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-[#0E2239] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200">
                {resumeList.length} / {MAX_RESUMES}
              </span>
              {resumeList.length < MAX_RESUMES && (
                <button
                  type="button"
                  disabled={uploadingResume}
                  onClick={() => resumeInputRef.current?.click()}
                  className="font-nav inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#0E2239] transition hover:border-[#F25C19] disabled:opacity-60 dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                >
                  <Plus className="h-3.5 w-3.5 text-[#F25C19]" />
                  <span>Add CV</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingResume(true);
              }}
              onDragLeave={() => setDraggingResume(false)}
              onDrop={handleResumeDrop}
              onClick={() => {
                if (resumeList.length < MAX_RESUMES && !uploadingResume) {
                  resumeInputRef.current?.click();
                }
              }}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition ${
                resumeList.length >= MAX_RESUMES
                  ? 'cursor-not-allowed border-slate-200 bg-slate-50/60 opacity-70 dark:border-[#262e3d] dark:bg-[#0f141c]/50'
                  : draggingResume
                    ? 'cursor-pointer border-[#F25C19] bg-[#F25C19]/5'
                    : 'cursor-pointer border-slate-300 bg-slate-50 hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c]'
              }`}
            >
              <UploadCloud className="h-7 w-7 text-[#F25C19]" />
              <p className="mt-2 text-xs font-semibold text-[#0E2239] dark:text-slate-200">
                {uploadingResume ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F25C19]" />
                    Uploading resume...
                  </span>
                ) : resumeList.length >= MAX_RESUMES ? (
                  `Maximum ${MAX_RESUMES} resumes uploaded`
                ) : (
                  <>
                    Tap or drag to upload resume(s), or{' '}
                    <span className="text-[#F25C19] underline">browse</span>
                  </>
                )}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                PDF only · multiple files supported · max 5 MB each
              </p>
              <input
                ref={resumeInputRef}
                type="file"
                multiple
                accept=".pdf,application/pdf"
                onChange={(e) => {
                  void handleResumeFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>

            {resumeList.length > 0 ? (
              <ul className="space-y-2.5">
                {resumeList.map((resume, idx) => {
                  const isDeleting = deletingResumeId === resume.id;
                  return (
                    <li
                      key={resume.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#262e3d] dark:bg-[#0f141c]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0E2239] shadow-xs dark:bg-[#161b26] dark:text-[#F25C19]">
                          <FileText className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-bold text-[#0E2239] dark:text-slate-100">
                              {resume.displayName}
                            </p>
                            {idx === 0 && (
                              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                Primary
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {resume.fileSize || 'Uploaded'}
                            {resume.createdAt
                              ? ` · ${new Date(resume.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <a
                          href={resolveApiUrl(resume.downloadUrl)}
                          aria-label={`Download ${resume.displayName}`}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#0E2239] transition hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-200"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Download</span>
                        </a>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleDeleteResume(resume.id)}
                          aria-label={`Delete ${resume.displayName}`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                        >
                          {isDeleting ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-5 text-center dark:border-[#262e3d] dark:bg-[#0f141c]/50">
                <FileText className="h-6 w-6 text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  No resumes uploaded yet
                </p>
                <button
                  type="button"
                  onClick={() => resumeInputRef.current?.click()}
                  className="btn-orange font-nav mt-3 inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add your first CV</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* E. Experience */}
        <section className={`${CARD_CLASS} order-7 md:col-span-6`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-[#F25C19]" />
              <h2 className="font-display text-base font-extrabold text-[#0E2239] sm:text-lg dark:text-white">
                Experience
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openExpModal()}
              className="font-nav inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#0E2239] transition hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5 text-[#F25C19]" />
              <span>Add</span>
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {profile.experience.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No experience added yet.
              </p>
            ) : (
              profile.experience.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#262e3d] dark:bg-[#0f141c]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#0E2239] dark:text-white">
                        {item.role}
                      </p>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {item.company} · {item.duration}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openExpModal(item)}
                        aria-label={`Edit ${item.role}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-500/10"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteExp(item.id)}
                        aria-label={`Delete ${item.role}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {item.summary && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.summary}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* E. Education */}
        <section className={`${CARD_CLASS} order-8 md:col-span-6`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-[#F25C19]" />
              <h2 className="font-display text-base font-extrabold text-[#0E2239] sm:text-lg dark:text-white">
                Education
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openEduModal()}
              className="font-nav inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#0E2239] transition hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5 text-[#F25C19]" />
              <span>Add</span>
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {profile.education.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No education added yet.
              </p>
            ) : (
              profile.education.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#262e3d] dark:bg-[#0f141c]"
                >
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-[#0E2239] dark:text-white">
                      {item.degree}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {item.institution} · {item.year}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEduModal(item)}
                      aria-label={`Edit ${item.degree}`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-500/10"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteEdu(item.id)}
                      aria-label={`Delete ${item.degree}`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Modals */}
      <ProfileEditModal
        open={activeModal === 'hero'}
        title="Edit Profile Header"
        subtitle="Update your name, role, company, photo, and short summary"
        saving={saving}
        onClose={() => setActiveModal(null)}
        onSubmit={handleSaveHero}
      >
        <div className="space-y-4">
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-[#262e3d] dark:bg-[#0f141c]">
            {showPhoto ? (
              <img
                src={resolvedPhoto}
                alt={displayName}
                className="h-14 w-14 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0E2239] font-display text-base font-extrabold text-white dark:bg-[#F25C19]">
                {getInitials(heroDraft.name || displayName)}
              </div>
            )}
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => photoInputRef.current?.click()}
              className="font-nav inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#0E2239] transition hover:border-[#F25C19] disabled:opacity-60 dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-100"
            >
              <Camera className="h-3.5 w-3.5 text-[#F25C19]" />
              <span>{uploadingPhoto ? 'Uploading...' : 'Change photo'}</span>
            </button>
          </div>
          <div>
            <label htmlFor="hero-name" className={LABEL_CLASS}>
              Full Name
            </label>
            <input
              id="hero-name"
              type="text"
              required
              value={heroDraft.name}
              onChange={(e) =>
                setHeroDraft((p) => ({ ...p, name: e.target.value }))
              }
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="hero-role" className={LABEL_CLASS}>
                Current Designation
              </label>
              <input
                id="hero-role"
                type="text"
                value={heroDraft.currentRole}
                onChange={(e) =>
                  setHeroDraft((p) => ({ ...p, currentRole: e.target.value }))
                }
                placeholder="e.g., Full Stack Developer"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="hero-company" className={LABEL_CLASS}>
                Current Company
              </label>
              <input
                id="hero-company"
                type="text"
                value={heroDraft.currentCompany}
                onChange={(e) =>
                  setHeroDraft((p) => ({
                    ...p,
                    currentCompany: e.target.value,
                  }))
                }
                placeholder="e.g., MileHunt Tech"
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="hero-summary" className={LABEL_CLASS}>
              Short Summary / Bio
            </label>
            <textarea
              id="hero-summary"
              rows={3}
              maxLength={600}
              value={heroDraft.summary}
              onChange={(e) =>
                setHeroDraft((p) => ({ ...p, summary: e.target.value }))
              }
              placeholder="Summarize your skills, experience, and target roles..."
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </ProfileEditModal>

      <ProfileEditModal
        open={activeModal === 'performance'}
        title="Recruiter Actions"
        subtitle="Real activity recorded on your MileHunt account"
        hideFooter
        onClose={() => setActiveModal(null)}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center dark:border-[#262e3d] dark:bg-[#0f141c]">
              <p className="font-display text-xl font-extrabold text-[#0E2239] dark:text-white">
                {profileViewedCount}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Profile viewed
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center dark:border-[#262e3d] dark:bg-[#0f141c]">
              <p className="font-display text-xl font-extrabold text-[#0E2239] dark:text-white">
                {recruiterStats.resumeDownloads}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Resume downloaded
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center dark:border-[#262e3d] dark:bg-[#0f141c]">
              <p className="font-display text-xl font-extrabold text-[#0E2239] dark:text-white">
                {recruiterStats.profileBookmarked}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Profile bookmarked
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center dark:border-[#262e3d] dark:bg-[#0f141c]">
              <p className="font-display text-xl font-extrabold text-[#0E2239] dark:text-white">
                {recruiterStats.profileShortlisted}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Profile shortlisted
              </p>
            </div>
          </div>

          {recruiterActivity.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center dark:border-[#262e3d] dark:bg-[#0f141c]">
              <p className="font-display text-sm font-bold text-[#0E2239] dark:text-white">
                No recruiter activity yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Keep your profile and resume updated so hiring teams can reach
                out directly.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {recruiterActivity.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-[#262e3d] dark:bg-[#0f141c]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                        item.type === 'shortlist'
                          ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : item.type === 'view'
                            ? 'bg-sky-50 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                      }`}
                    >
                      {item.type === 'view' ? (
                        <Eye className="h-4 w-4" />
                      ) : item.type === 'bookmark' ? (
                        <Bookmark className="h-4 w-4" />
                      ) : item.type === 'shortlist' ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <FileText className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0E2239] dark:text-white">
                        {item.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-medium text-slate-400">
                    {item.date}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setActiveModal(null);
                navigate(
                  user?.role === 'recruiter'
                    ? '/recruiter'
                    : user?.role === 'admin' || user?.role === 'employee'
                      ? '/admin'
                      : '/applications'
                );
              }}
              className="font-nav inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-[#0E2239] dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-200"
            >
              <Send className="h-3.5 w-3.5 text-[#F25C19]" />
              <span>
                {user?.role === 'admin'
                  ? 'Admin'
                  : user?.role === 'employee'
                    ? 'Employee'
                    : 'Applications'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveModal(null);
                navigate('/messages');
              }}
              className="btn-orange font-nav inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Open Chat</span>
            </button>
          </div>
        </div>
      </ProfileEditModal>

      <ProfileEditModal
        open={activeModal === 'preferences'}
        title="Your career preferences"
        subtitle="Help recruiters match you with the right opportunities"
        saving={saving}
        onClose={() => setActiveModal(null)}
        onSubmit={handleSavePreferences}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="pref-locations" className={LABEL_CLASS}>
              Preferred location(s) (comma-separated)
            </label>
            <input
              id="pref-locations"
              type="text"
              value={prefDraft.preferredLocationsText}
              onChange={(e) =>
                setPrefDraft((p) => ({
                  ...p,
                  preferredLocationsText: e.target.value,
                }))
              }
              placeholder="e.g., Mumbai, Bengaluru, Remote"
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pref-role" className={LABEL_CLASS}>
              Preferred role
            </label>
            <input
              id="pref-role"
              type="text"
              value={prefDraft.preferredRole}
              onChange={(e) =>
                setPrefDraft((p) => ({ ...p, preferredRole: e.target.value }))
              }
              placeholder="e.g., Frontend Engineer"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="pref-salary" className={LABEL_CLASS}>
              Preferred salary (INR)
            </label>
            <input
              id="pref-salary"
              type="text"
              value={prefDraft.preferredSalary}
              onChange={(e) =>
                setPrefDraft((p) => ({ ...p, preferredSalary: e.target.value }))
              }
              placeholder="e.g., 1800000"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="pref-shift" className={LABEL_CLASS}>
              Preferred shift
            </label>
            <select
              id="pref-shift"
              value={prefDraft.preferredShift}
              onChange={(e) =>
                setPrefDraft((p) => ({ ...p, preferredShift: e.target.value }))
              }
              className={INPUT_CLASS}
            >
              <option value="">Select shift</option>
              <option value="Flexible">Flexible</option>
              <option value="Day">Day</option>
              <option value="Night">Night</option>
            </select>
          </div>
          <div>
            <label htmlFor="pref-jobtype" className={LABEL_CLASS}>
              Job type
            </label>
            <select
              id="pref-jobtype"
              value={prefDraft.jobType}
              onChange={(e) =>
                setPrefDraft((p) => ({ ...p, jobType: e.target.value }))
              }
              className={INPUT_CLASS}
            >
              <option value="">Select job type</option>
              <option value="Permanent">Permanent</option>
              <option value="Contract">Contract</option>
              <option value="Internship">Internship</option>
            </select>
          </div>
          <div>
            <label htmlFor="pref-emptype" className={LABEL_CLASS}>
              Employment type
            </label>
            <select
              id="pref-emptype"
              value={prefDraft.employmentType}
              onChange={(e) =>
                setPrefDraft((p) => ({ ...p, employmentType: e.target.value }))
              }
              className={INPUT_CLASS}
            >
              <option value="">Select employment type</option>
              <option value="Full Time">Full Time</option>
              <option value="Part Time">Part Time</option>
            </select>
          </div>
        </div>
      </ProfileEditModal>

      <ProfileEditModal
        open={activeModal === 'basic'}
        title="Edit basic details"
        saving={saving}
        onClose={() => setActiveModal(null)}
        onSubmit={handleSaveBasic}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="basic-exp" className={LABEL_CLASS}>
              Total experience
            </label>
            <input
              id="basic-exp"
              type="text"
              value={basicDraft.totalExperience}
              onChange={(e) =>
                setBasicDraft((p) => ({
                  ...p,
                  totalExperience: e.target.value,
                }))
              }
              placeholder="e.g., Fresher or 3 Years"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="basic-state" className={LABEL_CLASS}>State / Union Territory</label>
            <select
              id="basic-state"
              value={basicDraft.state}
              onChange={(e) => setBasicDraft((p) => ({ ...p, state: e.target.value, city: '' }))}
              className={INPUT_CLASS}
            >
              <option value="">Select state / UT</option>
              {INDIA_STATES.map((state) => <option key={state} value={state}>{state}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="basic-city" className={LABEL_CLASS}>Current city</label>
            <select
              id="basic-city"
              value={basicDraft.city}
              onChange={(e) => setBasicDraft((p) => ({ ...p, city: e.target.value }))}
              className={INPUT_CLASS}
              disabled={!basicDraft.state}
            >
              <option value="">{basicDraft.state ? 'Select city' : 'Select state first'}</option>
              {(INDIA_CITIES[basicDraft.state as keyof typeof INDIA_CITIES] ?? []).map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Choose both to update your profile and the India map.
            </p>
          </div>
          <div>
            <label htmlFor="basic-salary" className={LABEL_CLASS}>
              Current salary (INR)
            </label>
            <input
              id="basic-salary"
              type="text"
              value={basicDraft.currentSalary}
              onChange={(e) =>
                setBasicDraft((p) => ({ ...p, currentSalary: e.target.value }))
              }
              placeholder="e.g., 1200000"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="basic-notice" className={LABEL_CLASS}>
              Notice period
            </label>
            <select
              id="basic-notice"
              value={basicDraft.noticePeriod}
              onChange={(e) =>
                setBasicDraft((p) => ({ ...p, noticePeriod: e.target.value }))
              }
              className={INPUT_CLASS}
            >
              <option value="">Select notice period</option>
              <option value="Immediate Joiner">Immediate Joiner</option>
              <option value="15 Days">15 Days</option>
              <option value="1 Month">1 Month</option>
              <option value="2 Months">2 Months</option>
              <option value="3 months notice period">
                3 months notice period
              </option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="basic-phone" className={LABEL_CLASS}>
              Phone number
            </label>
            <input
              id="basic-phone"
              type="tel"
              value={basicDraft.phone}
              onChange={(e) =>
                setBasicDraft((p) => ({ ...p, phone: e.target.value }))
              }
              placeholder="+91 98765 43210"
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </ProfileEditModal>

      <ProfileEditModal
        open={activeModal === 'skills'}
        title="Edit skills"
        subtitle="Add technical or domain skills to show recruiters your expertise"
        saving={saving}
        onClose={() => setActiveModal(null)}
        onSubmit={handleSaveSkills}
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={handleSkillKeyDown}
              placeholder="Type a skill and press Enter"
              className={INPUT_CLASS}
            />
            <button
              type="button"
              onClick={addDraftSkill}
              className="font-nav inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-[#0E2239] px-4 text-xs font-semibold text-white hover:bg-[#13294B] dark:bg-[#F25C19] dark:hover:bg-[#dc4e10]"
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {skillsDraft.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No skills added yet.
              </p>
            ) : (
              skillsDraft.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-[#0E2239] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                >
                  <span>{skill}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSkillsDraft((prev) => prev.filter((s) => s !== skill))
                    }
                    aria-label={`Remove ${skill}`}
                    className="cursor-pointer rounded-full text-slate-400 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>
      </ProfileEditModal>

      <ProfileEditModal
        open={activeModal === 'experience'}
        title={editingExpId ? 'Edit experience' : 'Add experience'}
        saving={saving}
        onClose={() => setActiveModal(null)}
        onSubmit={handleSaveExp}
      >
        <div className="space-y-3.5">
          <div>
            <label htmlFor="exp-role" className={LABEL_CLASS}>
              Role / Title
            </label>
            <input
              id="exp-role"
              type="text"
              required
              value={expDraft.role}
              onChange={(e) =>
                setExpDraft((p) => ({ ...p, role: e.target.value }))
              }
              placeholder="e.g., Frontend Developer"
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="exp-company" className={LABEL_CLASS}>
                Company
              </label>
              <input
                id="exp-company"
                type="text"
                required
                value={expDraft.company}
                onChange={(e) =>
                  setExpDraft((p) => ({ ...p, company: e.target.value }))
                }
                placeholder="Company name"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="exp-duration" className={LABEL_CLASS}>
                Duration
              </label>
              <input
                id="exp-duration"
                type="text"
                value={expDraft.duration}
                onChange={(e) =>
                  setExpDraft((p) => ({ ...p, duration: e.target.value }))
                }
                placeholder="e.g., 2023 – Present"
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="exp-summary" className={LABEL_CLASS}>
              Key impact / responsibilities
            </label>
            <textarea
              id="exp-summary"
              rows={3}
              value={expDraft.summary}
              onChange={(e) =>
                setExpDraft((p) => ({ ...p, summary: e.target.value }))
              }
              placeholder="Highlight achievements..."
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </ProfileEditModal>

      <ProfileEditModal
        open={activeModal === 'education'}
        title={editingEduId ? 'Edit education' : 'Add education'}
        saving={saving}
        onClose={() => setActiveModal(null)}
        onSubmit={handleSaveEdu}
      >
        <div className="space-y-3.5">
          <div>
            <label htmlFor="edu-degree" className={LABEL_CLASS}>
              Degree / Qualification
            </label>
            <input
              id="edu-degree"
              type="text"
              required
              value={eduDraft.degree}
              onChange={(e) =>
                setEduDraft((p) => ({ ...p, degree: e.target.value }))
              }
              placeholder="e.g., B.E. Information Technology"
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="edu-inst" className={LABEL_CLASS}>
                Institution
              </label>
              <input
                id="edu-inst"
                type="text"
                required
                value={eduDraft.institution}
                onChange={(e) =>
                  setEduDraft((p) => ({ ...p, institution: e.target.value }))
                }
                placeholder="College or university"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="edu-year" className={LABEL_CLASS}>
                Year
              </label>
              <input
                id="edu-year"
                type="text"
                value={eduDraft.year}
                onChange={(e) =>
                  setEduDraft((p) => ({ ...p, year: e.target.value }))
                }
                placeholder="e.g., 2025"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      </ProfileEditModal>

      <ProfileEditModal
        open={activeModal === 'links'}
        title="Edit social links"
        subtitle="Add full http(s) URLs to your public profiles"
        saving={saving}
        onClose={() => setActiveModal(null)}
        onSubmit={handleSaveLinks}
      >
        <div className="space-y-3.5">
          <div>
            <label htmlFor="link-github" className={LABEL_CLASS}>
              GitHub URL
            </label>
            <input
              id="link-github"
              type="url"
              value={linksDraft.github}
              onChange={(e) =>
                setLinksDraft((p) => ({ ...p, github: e.target.value }))
              }
              placeholder="https://github.com/username"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="link-linkedin" className={LABEL_CLASS}>
              LinkedIn URL
            </label>
            <input
              id="link-linkedin"
              type="url"
              value={linksDraft.linkedin}
              onChange={(e) =>
                setLinksDraft((p) => ({ ...p, linkedin: e.target.value }))
              }
              placeholder="https://linkedin.com/in/username"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="link-portfolio" className={LABEL_CLASS}>
              Portfolio Website
            </label>
            <input
              id="link-portfolio"
              type="url"
              value={linksDraft.portfolio}
              onChange={(e) =>
                setLinksDraft((p) => ({ ...p, portfolio: e.target.value }))
              }
              placeholder="https://yourportfolio.dev"
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </ProfileEditModal>

      {connectionsModalOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0E2239]/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setConnectionsModalOpen(false);
            }
          }}
        >
          <section
            id="profile-connections-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-connections-title"
            className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26]"
          >
            <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-[#262e3d]">
              <div className="flex min-w-0 items-center gap-2.5">
                <Users className="h-5 w-5 shrink-0 text-[#F25C19]" />
                <h2
                  id="profile-connections-title"
                  className="font-display text-lg font-extrabold text-[#0E2239] dark:text-white"
                >
                  Your connections
                </h2>
                <span className="rounded-full bg-[#DCE8F2]/70 px-2 py-0.5 text-xs font-bold text-[#0E2239] dark:bg-slate-800 dark:text-slate-200">
                  {myConnections.length}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close connections"
                onClick={() => setConnectionsModalOpen(false)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="min-h-32 flex-1 overflow-y-auto p-5">
              {chatPeopleLoading && myConnections.length === 0 ? (
                <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading connections…
                </div>
              ) : chatPeopleError && myConnections.length === 0 ? (
                <div className="flex min-h-32 flex-col items-center justify-center gap-2 text-center">
                  <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">
                    {chatPeopleError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void fetchChatPeople()}
                    className="cursor-pointer text-sm font-semibold text-[#F25C19] hover:underline"
                  >
                    Try again
                  </button>
                </div>
              ) : myConnections.length === 0 ? (
                <div className="flex min-h-32 flex-col items-center justify-center gap-2 text-center">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    You don’t have any connections yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setConnectionsModalOpen(false);
                      navigate('/messages');
                    }}
                    className="cursor-pointer text-sm font-semibold text-[#F25C19] hover:underline"
                  >
                    Find people
                  </button>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {myConnections.map((person) => (
                    <li key={person.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setConnectionsModalOpen(false);
                          setProfileModalMemberId(person.id);
                        }}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c]"
                      >
                        <UserAvatar
                          user={{
                            id: person.id,
                            name: person.name,
                            avatarUrl: person.avatarUrl || person.photoUrl,
                          }}
                          size="md"
                          className="ring-1 ring-slate-200 dark:ring-[#262e3d]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[#0E2239] dark:text-slate-100">
                            {person.name}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {person.role === 'recruiter'
                              ? 'Recruiter'
                              : person.role === 'admin'
                                ? 'Admin'
                                : 'Seeker'}
                            {person.city ? ` · ${person.city}` : ''}
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {myConnections.length > 0 && (
              <footer className="border-t border-slate-200 p-4 text-right dark:border-[#262e3d]">
                <button
                  type="button"
                  onClick={() => {
                    setConnectionsModalOpen(false);
                    navigate('/messages');
                  }}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-[#0E2239] transition hover:border-[#F25C19] dark:border-[#262e3d] dark:text-slate-100"
                >
                  <MessageCircle className="h-4 w-4 text-[#F25C19]" />
                  Find people
                </button>
              </footer>
            )}
          </section>
        </div>
      )}

      <MemberProfileModal
        memberId={profileModalMemberId}
        onClose={() => setProfileModalMemberId(null)}
        onSelectMember={(id) => setProfileModalMemberId(id)}
        onStartChat={(id) => {
          navigate(`/messages?peer=${encodeURIComponent(id)}`);
        }}
        onConnectionChanged={() => {
          void fetchChatPeople({ silent: true });
        }}
      />
      {showPhotoLightbox && showPhoto && (
        <ImageLightbox
          src={resolvedPhoto}
          alt={displayName}
          onClose={() => setShowPhotoLightbox(false)}
        />
      )}
    </main>
  );
}
