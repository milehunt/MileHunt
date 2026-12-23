import { type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Check,
  Clock,
  Columns3,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type { Job } from '../../types';
import { MatchRing } from '../common/MatchRing';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import { resolveApiUrl } from '../../lib/api';

interface JobCardProps {
  job: Job;
  index: number;
}

export function JobCard({ job, index }: JobCardProps) {
  const navigate = useNavigate();
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const userRole = useMileHuntStore((s) => s.user?.role);
  const isSeeker = isAuthenticated && userRole === 'seeker';
  const applied = useMileHuntStore((s) =>
    s.applications.some((a) => a.jobId === job.id)
  );
  const saved = useMileHuntStore((s) => s.savedJobIds.includes(job.id));
  const compared = useMileHuntStore((s) => s.compareJobIds.includes(job.id));
  const matchedSkillKeys = new Set(
    job.matchedSkills?.map((skill) => skill.trim().toLowerCase()) ?? []
  );

  const openJobDrawer = useMileHuntStore((s) => s.openJobDrawer);
  const applyToJob = useMileHuntStore((s) => s.applyToJob);
  const toggleSaveJob = useMileHuntStore((s) => s.toggleSaveJob);
  const toggleCompareJob = useMileHuntStore((s) => s.toggleCompareJob);
  const showToast = useMileHuntStore((s) => s.showToast);

  const handleApply = (e: MouseEvent<HTMLButtonElement>) => {
    if (!isAuthenticated) {
      showToast('Please log in to apply for jobs', 'error');
      navigate('/login');
      return;
    }
    if (!isSeeker) {
      showToast('Only job seeker accounts can apply for jobs.', 'error');
      return;
    }
    if (applied) return;
    void applyToJob(job.id, { x: e.clientX, y: e.clientY });
  };

  const handleSave = () => {
    if (!isAuthenticated) {
      showToast('Please log in to save jobs', 'error');
      navigate('/login');
      return;
    }
    if (!isSeeker) {
      showToast('Only job seeker accounts can save jobs.', 'error');
      return;
    }
    void toggleSaveJob(job.id);
  };

  const handleCardTilt = (e: MouseEvent<HTMLElement>) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rotateY = (x / rect.width - 0.5) * 6;
    const rotateX = (0.5 - y / rect.height) * 6;
    card.style.setProperty('--glint-x', `${x}px`);
    card.style.setProperty('--glint-y', `${y}px`);
    card.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(
      2
    )}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-3px)`;
  };

  const resetCardTilt = (e: MouseEvent<HTMLElement>) => {
    e.currentTarget.style.transform = '';
  };

  return (
    <article
      onMouseMove={handleCardTilt}
      onMouseLeave={resetCardTilt}
      style={{ animationDelay: `${Math.min(index * 50, 350)}ms` }}
      className="mh-card tilt-card card-stagger flex h-full flex-col justify-between rounded-3xl p-5"
    >
      <div>
        {/* Top Row: Deep Navy Monogram + Verified Group + Match Ring */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#0E2239] font-display text-xs font-extrabold text-white">
              {job.monogram}
              {job.companyLogoUrl && <img src={resolveApiUrl(job.companyLogoUrl)} alt={`${job.company} logo`} className="absolute inset-0 h-full w-full bg-white object-contain" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}
            </div>
            <div className="min-w-0">
              <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#DCE8F2]/65 px-2 py-0.5 text-[10px] font-bold text-[#0E2239]">
                <ShieldCheck className="h-3 w-3 shrink-0 text-[#F25C19]" />
                <span className="truncate">{job.hiringGroup}</span>
              </span>
              <p className="mt-0.5 truncate text-xs font-semibold text-slate-600">
                {job.company}
              </p>
            </div>
          </div>
          <MatchRing score={job.matchScore ?? job.match} />
        </div>

        {/* Title */}
        <h3 className="mt-3.5 font-display text-base leading-snug font-bold text-[#0E2239]">
          {job.title}
        </h3>
        {job.isRecommended && (
          <span className="mt-1 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
            Recommended for you
          </span>
        )}

        {/* Meta + Compare Toggle */}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            {job.location}
          </span>
          <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#0E2239]">
            {job.workMode}
          </span>
          <button
            type="button"
            onClick={() => toggleCompareJob(job.id)}
            className={`ml-auto inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold transition ${
              compared
                ? 'border-[#0E2239] bg-[#0E2239] text-white'
                : 'border-[#E2E8F0] bg-white text-slate-600 hover:border-[#0E2239] hover:text-[#0E2239]'
            }`}
          >
            {compared ? (
              <Check className="h-3 w-3" />
            ) : (
              <Columns3 className="h-3 w-3" />
            )}
            <span>{compared ? 'Comparing' : 'Compare'}</span>
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-display font-extrabold text-[#0E2239]">
            {job.salary}
          </span>
          <span className="text-slate-300">•</span>
          <span className="text-slate-600">{job.experience}</span>
          <span className="text-slate-300">•</span>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <Clock className="h-3 w-3" />
            {job.postedAgo}
          </span>
        </div>

        {/* Skills */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.skills.slice(0, 4).map((skill) => (
            <span
              key={skill}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                matchedSkillKeys.has(skill.trim().toLowerCase())
                  ? 'border-[#F25C19]/30 bg-[#FFF2EA] text-[#C2410C]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700'
              }`}
            >
              {skill}
            </span>
          ))}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5">
        <button
          type="button"
          onClick={() => openJobDrawer(job.id)}
          className="min-h-[38px] flex-1 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#0E2239] transition hover:border-[#0E2239]"
        >
          View Details
        </button>
        <button
          type="button"
          onClick={handleApply}
          disabled={isAuthenticated && applied}
          className={`flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-white transition active:scale-[0.98] disabled:cursor-default ${
            isAuthenticated && applied
              ? 'bg-emerald-600'
              : 'btn-orange cursor-pointer shadow-xs'
          }`}
        >
          {isAuthenticated && applied ? (
            <>
              <span>Applied</span>
              <Check className="h-3.5 w-3.5" />
            </>
          ) : (
            <span>Apply Now</span>
          )}
        </button>
        <button
          type="button"
          onClick={handleSave}
          aria-label="Bookmark job"
          className={`flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-xl border transition active:scale-95 ${
            isAuthenticated && saved
              ? 'border-[#F25C19]/30 bg-[#F25C19]/10 text-[#F25C19]'
              : 'border-[#E2E8F0] bg-white text-slate-400 hover:text-[#F25C19]'
          }`}
        >
          <Bookmark
            className={`h-4 w-4 ${isAuthenticated && saved ? 'fill-[#F25C19]' : ''}`}
          />
        </button>
      </div>
    </article>
  );
}
