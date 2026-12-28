import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageLightbox } from '../common/ImageLightbox';
import {
  getCachedUserAvatarUrl,
  resolveUserAvatarUrl,
  UserAvatar,
} from '../common/UserAvatar';
import {
  BadgeCheck,
  Briefcase,
  Check,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  MessageCircle,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api, ApiError, resolveApiUrl } from '../../lib/api';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type {
  ConnectionRelationStatus,
  MemberPublicProfile,
  UserRole,
} from '../../types';

interface MemberProfileModalProps {
  memberId: string | null;
  onClose: () => void;
  onSelectMember: (memberId: string) => void;
  onStartChat: (memberId: string) => void;
  onConnectionChanged: () => void;
}

function getRoleLabel(role: UserRole) {
  if (role === 'admin') return 'Admin';
  if (role === 'employee') return 'Employee';
  if (role === 'recruiter') return 'Recruiter';
  return 'Seeker';
}

function getRoleBadgeClasses(role: UserRole) {
  if (role === 'admin') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30';
  }
  if (role === 'employee') {
    return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30';
  }
  if (role === 'recruiter') {
    return 'bg-[#F25C19]/10 text-[#F25C19] border-[#F25C19]/25 dark:bg-[#F25C19]/15 dark:text-[#FF8A50] dark:border-[#F25C19]/30';
  }
  return 'bg-[#DCE8F2]/60 text-[#0E2239] border-[#CBD5E1] dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';
}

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

export function MemberProfileModal({
  memberId,
  onClose,
  onSelectMember,
  onStartChat,
  onConnectionChanged,
}: MemberProfileModalProps) {
  const showToast = useMileHuntStore((s) => s.showToast);
  const [fetchState, setFetchState] = useState<{
    memberId: string | null;
    profile: MemberPublicProfile | null;
    error: string | null;
  }>({ memberId: null, profile: null, error: null });
  const [busy, setBusy] = useState(false);
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);
  const [showFullProfile, setShowFullProfile] = useState(true);

  const profile = fetchState.memberId === memberId ? fetchState.profile : null;
  const error = fetchState.memberId === memberId ? fetchState.error : null;
  const loading = Boolean(memberId && fetchState.memberId !== memberId);

  useEffect(() => {
    if (!memberId) return;
    setShowFullProfile(true);
    let active = true;

    api
      .get<{ profile: MemberPublicProfile }>(
        `/api/chat/members/${encodeURIComponent(memberId)}/profile`
      )
      .then((res) => {
        if (!active) return;
        setFetchState({ memberId, profile: res.profile, error: null });
      })
      .catch((err) => {
        if (!active) return;
        setFetchState({
          memberId,
          profile: null,
          error:
            err instanceof ApiError
              ? err.message
              : 'Could not load this profile.',
        });
      });

    return () => {
      active = false;
    };
  }, [memberId]);

  useEffect(() => {
    if (!memberId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [memberId, onClose]);

  if (!memberId) return null;

  const updateStatus = (
    connectionStatus: ConnectionRelationStatus,
    connectionId: string | null,
    connectionsDelta = 0
  ) => {
    setFetchState((prev) =>
      prev.profile
        ? {
            ...prev,
            profile: {
              ...prev.profile,
              connectionStatus,
              connectionId,
              connectionsCount: Math.max(
                0,
                prev.profile.connectionsCount + connectionsDelta
              ),
            },
          }
        : prev
    );
    onConnectionChanged();
  };

  const handleSendRequest = async () => {
    if (!profile || busy) return;
    setBusy(true);
    try {
      const res = await api.post<{
        connectionId: string;
        connectionStatus: ConnectionRelationStatus;
      }>(`/api/chat/connections/${encodeURIComponent(profile.id)}/request`);
      updateStatus(
        res.connectionStatus,
        res.connectionId,
        res.connectionStatus === 'accepted' ? 1 : 0
      );
      showToast(
        res.connectionStatus === 'accepted'
          ? `Connected with ${profile.name}!`
          : `Connection request sent to ${profile.name}`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : 'Could not send connection request.',
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRespond = async (action: 'accept' | 'reject') => {
    if (!profile?.connectionId || busy) return;
    setBusy(true);
    try {
      const res = await api.post<{
        connectionId: string;
        connectionStatus: ConnectionRelationStatus;
      }>(
        `/api/chat/connections/${encodeURIComponent(profile.connectionId)}/respond`,
        { action }
      );
      updateStatus(
        res.connectionStatus,
        res.connectionId,
        action === 'accept' ? 1 : 0
      );
      showToast(
        action === 'accept'
          ? `Accepted ${profile.name}'s connection request`
          : 'Connection request declined',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Could not update request.',
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCancelOrRemove = async () => {
    if (!profile?.connectionId || busy) return;
    const wasAccepted = profile.connectionStatus === 'accepted';
    setBusy(true);
    try {
      await api.delete(
        `/api/chat/connections/${encodeURIComponent(profile.connectionId)}`
      );
      updateStatus('none', null, wasAccepted ? -1 : 0);
      showToast(
        wasAccepted ? 'Connection removed' : 'Connection request cancelled',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Could not update connection.',
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  const preferredPhoto = profile?.avatarUrl || profile?.photoUrl || '';
  const resolvedPreferredPhoto = preferredPhoto ? resolveApiUrl(preferredPhoto) : '';
  const cachedPhoto = getCachedUserAvatarUrl(profile?.id);
  const resolvedCachedPhoto = cachedPhoto ? resolveUserAvatarUrl(cachedPhoto) : '';
  const photoUrl = resolvedPreferredPhoto && failedPhotoUrl !== resolvedPreferredPhoto
    ? resolvedPreferredPhoto
    : resolvedCachedPhoto && failedPhotoUrl !== resolvedCachedPhoto ? resolvedCachedPhoto : '';
  const photoFailed = !photoUrl;
  const githubUrl = profile ? safeExternalUrl(profile.links.github) : null;
  const linkedinUrl = profile ? safeExternalUrl(profile.links.linkedin) : null;
  const portfolioUrl = profile ? safeExternalUrl(profile.links.portfolio) : null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-[#0E2239]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Member profile"
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#E2E8F0] bg-white shadow-2xl sm:rounded-3xl dark:border-[#262e3d] dark:bg-[#161b26]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5 dark:border-[#262e3d]">
          <h2 className="font-display text-base font-extrabold text-[#0E2239] dark:text-slate-100">
            Member Profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#0E2239] transition hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#F25C19]" />
              <p className="text-xs font-medium text-slate-500">
                Loading profile...
              </p>
            </div>
          ) : error || !profile ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                {error || 'Profile unavailable'}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Hero */}
              <div className="flex flex-col items-center text-center">
                <div className="relative">
                  <UserAvatar
                    user={{ id: profile.id, name: profile.name, avatarUrl: photoFailed ? null : photoUrl }}
                    size="lg"
                    onClick={photoUrl && !photoFailed ? () => setPhotoPreviewOpen(true) : undefined}
                    onImageError={(source) => setFailedPhotoUrl(source)}
                    className="ring-2 ring-[#E2E8F0] dark:ring-[#262e3d]"
                  />
                  <span
                    className={`absolute right-0.5 bottom-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-white dark:ring-[#161b26] ${
                      profile.isOnline
                        ? 'bg-emerald-500'
                        : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  />
                </div>

                <div className="mt-3 flex items-center gap-1.5">
                  <h3 className="font-display text-xl font-extrabold text-[#0E2239] dark:text-slate-100">
                    {profile.name}
                  </h3>
                  {profile.verified && (
                    <BadgeCheck className="h-5 w-5 shrink-0 text-emerald-500" />
                  )}
                </div>

                {(profile.currentRole || profile.companyName || profile.headline) && (
                  <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">
                    {profile.currentRole
                      ? `${profile.currentRole}${profile.currentCompany || profile.companyName ? ` at ${profile.currentCompany || profile.companyName}` : ''}`
                      : profile.headline || profile.companyName}
                  </p>
                )}
                {(profile.summary || profile.bio) && (
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {profile.summary || profile.bio}
                  </p>
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getRoleBadgeClasses(
                      profile.role
                    )}`}
                  >
                    {getRoleLabel(profile.role)}
                  </span>
                  {profile.city && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3.5 w-3.5" />
                      {profile.city}
                    </span>
                  )}
                  {profile.totalExperience && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <Briefcase className="h-3.5 w-3.5" />
                      {profile.totalExperience}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#0E2239] ring-1 ring-[#E2E8F0] dark:bg-[#0f141c] dark:text-slate-200 dark:ring-[#262e3d]">
                    <Users className="h-3 w-3 text-[#F25C19]" />
                    {profile.connectionsCount}{' '}
                    {profile.connectionsCount === 1 ? 'connection' : 'connections'}
                  </span>
                </div>

                {/* Action buttons */}
                {!profile.isSelf && (
                  <div className="mt-4 flex w-full flex-wrap items-center justify-center gap-2">
                    {profile.connectionStatus === 'accepted' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onStartChat(profile.id);
                          }}
                          className="btn-orange font-nav inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold shadow-xs"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Chat
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleCancelOrRemove()}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-300 hover:text-rose-600 disabled:opacity-60 dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-300"
                        >
                          <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
                          Connected · Remove
                        </button>
                      </>
                    ) : profile.connectionStatus === 'pending_received' ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRespond('accept')}
                          className="btn-orange font-nav inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold shadow-xs disabled:opacity-60"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          Accept Request
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRespond('reject')}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-300 hover:text-rose-600 disabled:opacity-60 dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-300"
                        >
                          Decline
                        </button>
                      </>
                    ) : profile.connectionStatus === 'pending_sent' ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                          <Clock className="h-3.5 w-3.5" />
                          Request Sent
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleCancelOrRemove()}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-300 hover:text-rose-600 disabled:opacity-60 dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSendRequest()}
                          className="btn-orange font-nav inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold shadow-xs disabled:opacity-60"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <UserPlus className="h-3.5 w-3.5" />
                          )}
                          Send Connection Request
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowFullProfile((shown) => !shown)}
                      aria-expanded={showFullProfile}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0E2239] transition hover:border-[#F25C19] hover:text-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                    >
                      {showFullProfile ? 'Hide Profile' : 'View Profile'}
                    </button>
                  </div>
                )}
              </div>

              {showFullProfile && (
                <div className="space-y-5 border-t border-[#E2E8F0] pt-5 dark:border-[#262e3d]">
              {profile.role === 'recruiter' && (
                profile.companyName ||
                profile.companyLegalName ||
                profile.companyIndustry ||
                profile.companyAbout ||
                profile.companyLogoUrl
              ) && (
                <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#262e3d] dark:bg-[#161b26]">
                  <div className="flex items-start gap-3">
                    {profile.companyLogoUrl && (
                      <img
                        src={resolveApiUrl(profile.companyLogoUrl)}
                        alt={profile.companyName || profile.companyLegalName || 'Company logo'}
                        className="h-12 w-12 shrink-0 rounded-xl border border-[#E2E8F0] bg-white object-contain p-1 dark:border-[#262e3d]"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-bold text-[#0E2239] dark:text-slate-100">
                        {profile.companyName || profile.companyLegalName || 'Company Details'}
                      </h4>
                      {profile.companyLegalName &&
                        profile.companyName &&
                        profile.companyLegalName !== profile.companyName && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {profile.companyLegalName}
                          </p>
                        )}
                      {profile.companyAbout && (
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {profile.companyAbout}
                        </p>
                      )}
                    </div>
                  </div>
                  <dl className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {[
                      ['Industry / Sector', profile.companyIndustry],
                      ['Company Size', profile.companySize],
                      ['Company Type', profile.companyType],
                      [
                        'Headquarters',
                        [
                          profile.companyAddress,
                          profile.city,
                          profile.companyState,
                          profile.companyPinCode,
                        ]
                          .filter(Boolean)
                          .join(', '),
                      ],
                    ]
                      .filter(([, val]) => Boolean(val))
                      .map(([label, val]) => (
                        <div
                          key={label}
                          className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 dark:border-[#262e3d] dark:bg-[#0f141c]"
                        >
                          <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {label}
                          </dt>
                          <dd className="mt-0.5 text-xs font-medium text-[#0E2239] dark:text-slate-200">
                            {val}
                          </dd>
                        </div>
                      ))}
                  </dl>
                  {(profile.companyWebsite || profile.links.linkedin) && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {profile.companyWebsite && safeExternalUrl(profile.companyWebsite) && (
                        <a
                          href={safeExternalUrl(profile.companyWebsite)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                        >
                          Website <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {profile.links.linkedin && safeExternalUrl(profile.links.linkedin) && (
                        <a
                          href={safeExternalUrl(profile.links.linkedin)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                        >
                          LinkedIn <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}
                </section>
              )}
              {/* Basic Details */}
              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#262e3d] dark:bg-[#161b26]">
                <h4 className="text-sm font-bold text-[#0E2239] dark:text-slate-100">Basic Details</h4>
                <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    ['Total experience', profile.totalExperience],
                    ['Current city', profile.city],
                    ['Notice period', profile.noticePeriod],
                    ['Current salary', profile.currentSalary],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#262e3d] dark:bg-[#0f141c]">
                      <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
                      <dd className="mt-1 text-sm font-medium text-[#0E2239] dark:text-slate-200">{value || 'Not added'}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              {/* Career Preferences */}
              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#262e3d] dark:bg-[#161b26]">
                <h4 className="text-sm font-bold text-[#0E2239] dark:text-slate-100">Career Preferences</h4>
                <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    ['Preferred location', profile.preferredLocations.join(', ')],
                    ['Preferred role', profile.preferredRole],
                    ['Preferred salary', profile.preferredSalary],
                    ['Preferred shift', profile.preferredShift],
                    ['Job type', profile.jobType],
                    ['Employment type', profile.employmentType],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#262e3d] dark:bg-[#0f141c]">
                      <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
                      <dd className="mt-1 text-sm font-medium text-[#0E2239] dark:text-slate-200">{value || 'Not set'}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              {/* About */}
              {(profile.summary || profile.bio) && (
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#262e3d] dark:bg-[#0f141c]">
                  <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    About
                  </h4>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#0E2239] dark:text-slate-200">
                    {profile.summary || profile.bio}
                  </p>
                </div>
              )}

              {/* Skills */}
              <div>
                <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">Skills</h4>
              {profile.skills.length > 0 ? (
                <div>
                  <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    Skills
                  </h4>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {profile.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0E2239] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ) : <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No skills added yet.</p>}
              </div>

              {/* Experience */}
              <div>
              {profile.experience.length > 0 ? (
                <div>
                  <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    Experience
                  </h4>
                  <ul className="mt-2 space-y-2">
                    {profile.experience.map((exp, idx) => (
                      <li
                        key={exp.id ?? idx}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#262e3d] dark:bg-[#0f141c]"
                      >
                        <p className="text-sm font-bold text-[#0E2239] dark:text-slate-100">
                          {exp.role || 'Role'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {[exp.company, exp.duration].filter(Boolean).join(' · ')}
                        </p>
                        {exp.summary && (
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {exp.summary}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No experience added yet.</p>}
              </div>

              {/* Education */}
              <div>
              {profile.education.length > 0 ? (
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    <GraduationCap className="h-3.5 w-3.5" />
                    Education
                  </h4>
                  <ul className="mt-2 space-y-2">
                    {profile.education.map((edu, idx) => (
                      <li
                        key={edu.id ?? idx}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#262e3d] dark:bg-[#0f141c]"
                      >
                        <p className="text-sm font-bold text-[#0E2239] dark:text-slate-100">
                          {edu.degree || 'Degree'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {[edu.institution, edu.year].filter(Boolean).join(' · ')}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No education added yet.</p>}
              </div>

              {/* Resume / CV */}
              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#262e3d] dark:bg-[#161b26]">
                <h4 className="text-sm font-bold text-[#0E2239] dark:text-slate-100">Resume / CV</h4>
                {profile.resumes.length ? (
                  <ul className="mt-3 space-y-2">
                    {profile.resumes.map((resume) => (
                      <li key={resume.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#262e3d] dark:bg-[#0f141c]">
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-[#F25C19]" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#0E2239] dark:text-slate-100">{resume.displayName}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{resume.createdAt ? new Date(resume.createdAt).toLocaleDateString() : 'Primary resume'}{resume.fileSize ? ` · ${resume.fileSize}` : ''}</p>
                          </div>
                        </div>
                        <a href={resolveApiUrl(resume.downloadUrl)} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19] hover:text-[#F25C19] dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-200">
                          View / Download <ExternalLink className="h-3 w-3" />
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No resume added.</p>}
              </section>

              {/* Social Links */}
              <section>
              <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">Social Links</h4>
              {(githubUrl || linkedinUrl || portfolioUrl) ? (
                <div className="flex flex-wrap gap-2">
                  {githubUrl && (
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                    >
                      GitHub <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {linkedinUrl && (
                    <a
                      href={linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                    >
                      LinkedIn <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {portfolioUrl && (
                    <a
                      href={portfolioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                    >
                      Portfolio <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ) : <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Not added.</p>}
              </section>
                </div>
              )}

              {/* Connections list */}
              <div className="border-t border-[#E2E8F0] pt-4 dark:border-[#262e3d]">
                <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  <Users className="h-3.5 w-3.5 text-[#F25C19]" />
                  Connections ({profile.connectionsCount})
                </h4>
                {profile.connections.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    No connections yet.
                  </p>
                ) : (
                  <ul className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {profile.connections.map((conn) => (
                      <li key={conn.id}>
                        <button
                          type="button"
                          onClick={() => onSelectMember(conn.id)}
                          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-left transition hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c]"
                        >
                          <UserAvatar
                            user={{ id: conn.id, name: conn.name, avatarUrl: conn.avatarUrl || conn.photoUrl }}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-[#0E2239] dark:text-slate-100">
                              {conn.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {getRoleLabel(conn.role)}
                              {conn.city ? ` · ${conn.city}` : ''}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      {photoPreviewOpen && photoUrl && (
        <ImageLightbox
          src={photoUrl}
          alt={profile?.name ?? 'Member'}
          onClose={() => setPhotoPreviewOpen(false)}
        />
      )}
    </div>,
    document.body
  );
}
