import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  Users,
} from 'lucide-react';
import { ApiError, api, resolveApiUrl } from '../lib/api';
import type { MemberPublicProfile, UserRole } from '../types';
import {
  getCachedUserAvatarUrl,
  resolveUserAvatarUrl,
  UserAvatar,
} from '../components/common/UserAvatar';
import { ImageLightbox } from '../components/common/ImageLightbox';

const CARD = 'rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm';
const LABEL = 'text-xs font-bold tracking-wide text-slate-500 uppercase';
const VALUE = 'mt-1 text-sm font-medium text-[#0F172A]';

function roleName(role: UserRole) {
  return role === 'admin'
    ? 'Admin'
    : role === 'employee'
      ? 'Employee'
      : role === 'recruiter'
        ? 'Recruiter'
        : 'Seeker';
}

function safeLink(value: string) {
  if (!value.trim()) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function PublicMemberProfilePage() {
  const { memberId = '' } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<MemberPublicProfile | null>(null);
  const [error, setError] = useState('');
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setProfile(null);
    setError('');
    api.get<{ profile: MemberPublicProfile }>(`/api/profile/members/${encodeURIComponent(memberId)}`)
      .then(({ profile: data }) => { if (active) setProfile(data); })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Could not load this candidate profile.');
      });
    return () => { active = false; };
  }, [memberId]);

  if (!profile && !error) {
    return <main className="mx-auto flex min-h-[60vh] max-w-4xl items-center justify-center px-4"><div className="flex items-center gap-3 text-sm font-medium text-slate-600"><Loader2 className="h-5 w-5 animate-spin text-[#F97316]" />Loading candidate profile…</div></main>;
  }

  if (!profile) {
    return <main className="mx-auto max-w-4xl px-4 py-14"><div className={`${CARD} text-center`}><h1 className="font-display text-xl font-extrabold text-[#0F172A]">Candidate profile unavailable</h1><p className="mt-2 text-sm text-slate-600">{error}</p><button type="button" onClick={() => navigate('/')} className="mt-5 rounded-full bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">Go to MileHunt</button></div></main>;
  }

  const preferredPhoto = profile.avatarUrl || profile.photoUrl || '';
  const remotePhotoUrl = preferredPhoto ? resolveApiUrl(preferredPhoto) : '';
  const cachedPhotoUrl = getCachedUserAvatarUrl(profile.id);
  const resolvedCachedPhoto = cachedPhotoUrl ? resolveUserAvatarUrl(cachedPhotoUrl) : '';
  const photoUrl = remotePhotoUrl && failedPhotoUrl !== remotePhotoUrl
    ? remotePhotoUrl
    : resolvedCachedPhoto && failedPhotoUrl !== resolvedCachedPhoto ? resolvedCachedPhoto : '';
  const socialLinks = [
    ['GitHub', profile.links.github],
    ['LinkedIn', profile.links.linkedin],
    ['Portfolio', profile.links.portfolio],
  ].map(([label, value]) => [label, safeLink(value)] as const).filter((item) => item[1]);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <button type="button" onClick={() => navigate('/')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#F97316]"><ArrowLeft className="h-4 w-4" />MileHunt</button>
      <div className="space-y-5">
        <section className={`${CARD} flex flex-col items-center text-center sm:p-8`}>
          <UserAvatar
            user={{ id: profile.id, name: profile.name, avatarUrl: photoUrl }}
            size="xl"
            onClick={photoUrl ? () => setPhotoPreviewOpen(true) : undefined}
            onImageError={(source) => setFailedPhotoUrl(source)}
            className="border border-[#E2E8F0]"
          />
          <div className="mt-4 flex items-center gap-2"><h1 className="font-display text-2xl font-extrabold text-[#0F172A]">{profile.name}</h1>{profile.verified && <BadgeCheck aria-label="Verified" className="h-5 w-5 text-emerald-600" />}</div>
          <span className="mt-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-[#F97316]">{roleName(profile.role)}</span>
          {(profile.currentRole || profile.currentCompany || profile.headline) && <p className="mt-3 text-sm font-medium text-slate-600">{profile.currentRole ? `${profile.currentRole}${profile.currentCompany ? ` at ${profile.currentCompany}` : ''}` : profile.headline}</p>}
          {(profile.summary || profile.bio) && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">{profile.summary || profile.bio}</p>}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500">{profile.city && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{profile.city}</span>}<span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-[#F97316]" />{profile.connectionsCount} {profile.connectionsCount === 1 ? 'connection' : 'connections'}</span>{profile.openToWork && <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">Open to work</span>}</div>
          <span className="mt-4 text-xs text-slate-400">Read-only candidate profile</span>
        </section>

        <section className={CARD}>
          <h2 className="font-display text-base font-extrabold text-[#0F172A]">Basic Details</h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">{[['Total experience', profile.totalExperience], ['Current city', profile.city], ['Notice period', profile.noticePeriod], ['Current salary', profile.currentSalary]].map(([label, value]) => <div key={label} className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-3"><dt className={LABEL}>{label}</dt><dd className={VALUE}>{value || 'Not added'}</dd></div>)}</dl>
        </section>

        <section className={CARD}>
          <h2 className="font-display text-base font-extrabold text-[#0F172A]">Career Preferences</h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">{[['Preferred location', profile.preferredLocations.join(', ')], ['Preferred role', profile.preferredRole], ['Preferred salary', profile.preferredSalary], ['Preferred shift', profile.preferredShift], ['Job type', profile.jobType], ['Employment type', profile.employmentType]].map(([label, value]) => <div key={label} className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-3"><dt className={LABEL}>{label}</dt><dd className={VALUE}>{value || 'Not set'}</dd></div>)}</dl>
        </section>

        <section className={CARD}><h2 className="font-display text-base font-extrabold text-[#0F172A]">Skills</h2>{profile.skills.length ? <div className="mt-3 flex flex-wrap gap-2">{profile.skills.map((skill) => <span key={skill} className="rounded-full border border-[#E2E8F0] bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#0F172A]">{skill}</span>)}</div> : <p className="mt-2 text-sm text-slate-500">No skills added yet.</p>}</section>

        <section className={CARD}><h2 className="font-display text-base font-extrabold text-[#0F172A]">Social Links</h2>{socialLinks.length ? <div className="mt-3 flex flex-wrap gap-2">{socialLinks.map(([label, href]) => <a key={label} href={href!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#F97316] hover:text-[#F97316]">{label}<ExternalLink className="h-3.5 w-3.5" /></a>)}</div> : <p className="mt-2 text-sm text-slate-500">Not added.</p>}</section>

        <section className={CARD}><h2 className="font-display text-base font-extrabold text-[#0F172A]">Resume / CV</h2>{profile.resumes.length ? <ul className="mt-3 space-y-2">{profile.resumes.map((resume) => <li key={resume.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-slate-50 p-3"><div className="flex min-w-0 items-center gap-2"><FileText className="h-4 w-4 shrink-0 text-[#F97316]" /><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#0F172A]">{resume.displayName}</p><p className="text-xs text-slate-500">{resume.createdAt ? new Date(resume.createdAt).toLocaleDateString() : 'Primary resume'}{resume.fileSize ? ` · ${resume.fileSize}` : ''}</p></div></div><a href={resolveApiUrl(resume.downloadUrl)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#F97316] hover:text-[#F97316]">View / Download<ExternalLink className="h-3.5 w-3.5" /></a></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No resume added.</p>}</section>

        <section className={CARD}><h2 className="inline-flex items-center gap-2 font-display text-base font-extrabold text-[#0F172A]"><Briefcase className="h-4 w-4 text-[#F97316]" />Experience</h2>{profile.experience.length ? <ul className="mt-3 space-y-2">{profile.experience.map((item, index) => <li key={item.id ?? index} className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-4"><h3 className="text-sm font-bold text-[#0F172A]">{item.role || 'Role'}</h3><p className="mt-1 text-xs text-slate-500">{[item.company, item.duration].filter(Boolean).join(' · ')}</p>{item.summary && <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.summary}</p>}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No experience added yet.</p>}</section>

        <section className={CARD}><h2 className="inline-flex items-center gap-2 font-display text-base font-extrabold text-[#0F172A]"><GraduationCap className="h-4 w-4 text-[#F97316]" />Education</h2>{profile.education.length ? <ul className="mt-3 space-y-2">{profile.education.map((item, index) => <li key={item.id ?? index} className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-4"><h3 className="text-sm font-bold text-[#0F172A]">{item.degree || 'Degree'}</h3><p className="mt-1 text-xs text-slate-500">{[item.institution, item.year].filter(Boolean).join(' · ')}</p></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No education added yet.</p>}</section>

        <section className={CARD}><h2 className="inline-flex items-center gap-2 font-display text-base font-extrabold text-[#0F172A]"><Users className="h-4 w-4 text-[#F97316]" />Connections ({profile.connectionsCount})</h2>{profile.connections.length ? <ul className="mt-3 grid gap-2 sm:grid-cols-2">{profile.connections.map((connection) => <li key={connection.id}><button type="button" onClick={() => navigate(`/members/${encodeURIComponent(connection.id)}`)} className="flex w-full items-center gap-3 rounded-xl border border-[#E2E8F0] bg-slate-50 p-3 text-left hover:border-[#F97316]"><UserAvatar user={{ id: connection.id, name: connection.name, avatarUrl: connection.avatarUrl || connection.photoUrl }} size="sm" /><span className="min-w-0"><span className="block truncate text-sm font-bold text-[#0F172A]">{connection.name}</span><span className="mt-1 block text-xs text-slate-500">{roleName(connection.role)}{connection.city ? ` · ${connection.city}` : ''}</span></span></button></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No connections yet.</p>}</section>
      </div>
      {photoPreviewOpen && photoUrl && (
        <ImageLightbox
          src={photoUrl}
          alt={profile.name}
          onClose={() => setPhotoPreviewOpen(false)}
        />
      )}
    </main>
  );
}
