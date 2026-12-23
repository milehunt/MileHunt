import { useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Check,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import { resolveApiUrl } from '../../lib/api';
import type { Job } from '../../types';
import { computeMonthlyInHand } from '../../utils/salary';
import { ApplyCvModal } from './ApplyCvModal';

export function JobDrawer() {
  const drawerJobId = useMileHuntStore((s) => s.drawerJobId);
  const jobs = useMileHuntStore((s) => s.jobs);
  const savedJobs = useMileHuntStore((s) => s.savedJobs);
  const job =
    jobs.find((j) => j.id === drawerJobId) ??
    savedJobs.find((j) => j.id === drawerJobId) ??
    null;

  if (!job) return null;
  return <JobDrawerContent key={job.id} job={job} />;
}

function JobDrawerContent({ job }: { job: Job }) {
  const navigate = useNavigate();
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const userRole = useMileHuntStore((s) => s.user?.role);
  const isSeeker = isAuthenticated && userRole === 'seeker';
  const userSkills = useMileHuntStore((s) => s.profile.skills);
  const savedJobIds = useMileHuntStore((s) => s.savedJobIds);
  const applications = useMileHuntStore((s) => s.applications);
  const closeJobDrawer = useMileHuntStore((s) => s.closeJobDrawer);
  const toggleSaveJob = useMileHuntStore((s) => s.toggleSaveJob);
  const showToast = useMileHuntStore((s) => s.showToast);

  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applyCoords, setApplyCoords] = useState<
    { x: number; y: number } | undefined
  >(undefined);

  const [estimatedLpa, setEstimatedLpa] = useState<number>(() =>
    Number(((job.minSalary + job.maxSalary) / 2).toFixed(1))
  );

  const applied = isSeeker && applications.some((a) => a.jobId === job.id);
  const saved = isSeeker && savedJobIds.includes(job.id);

  const matchedSkills = job.skills.filter((s) =>
    userSkills.some((u) => u.toLowerCase() === s.toLowerCase())
  );
  const missingSkills = job.skills.filter(
    (s) => !userSkills.some((u) => u.toLowerCase() === s.toLowerCase())
  );

  const handleSave = () => {
    if (!isAuthenticated) {
      closeJobDrawer();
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

  const handleApply = (e: MouseEvent<HTMLButtonElement>) => {
    if (!isAuthenticated) {
      closeJobDrawer();
      showToast('Please log in to apply for jobs', 'error');
      navigate('/login');
      return;
    }
    if (!isSeeker) {
      showToast('Only job seeker accounts can apply for jobs.', 'error');
      return;
    }
    if (applied) return;
    setApplyCoords({ x: e.clientX, y: e.clientY });
    setApplyModalOpen(true);
  };

  const handleShare = async () => {
    const url = new URL('/home', window.location.origin).toString();
    const shareData = {
      title: `${job.title} at ${job.company}`,
      text: `Check out this job on MileHunt: ${job.title} at ${job.company}`,
      url,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        showToast('Job shared successfully');
        return;
      }

      await navigator.clipboard.writeText(url);
      showToast('Home page link copied to clipboard');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      showToast('Unable to share this job. Please try again.', 'error');
    }
  };

  return (
    <div
      onClick={closeJobDrawer}
      className="fixed inset-0 z-50 flex justify-end bg-[#0E2239]/45 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-drawer-in flex h-full w-full max-w-xl flex-col overflow-hidden bg-white shadow-2xl sm:rounded-l-3xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-5 sm:px-6">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#0E2239] font-display text-sm font-extrabold text-white">
              {job.monogram}
              {job.companyLogoUrl && <img src={resolveApiUrl(job.companyLogoUrl)} alt={`${job.company} logo`} className="absolute inset-0 h-full w-full bg-white object-contain" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#DCE8F2]/80 px-2.5 py-0.5 text-xs font-semibold text-[#0E2239]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#F25C19]" />
                <span>Verified · {job.hiringGroup}</span>
              </span>
              <h2 className="mt-1.5 font-display text-xl font-extrabold text-[#0E2239]">
                {job.title}
              </h2>
              <p className="text-sm font-semibold text-slate-600">
                {job.company}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeJobDrawer}
            aria-label="Close job details"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-xs font-semibold text-slate-500">Location</p>
              <p className="mt-1 text-sm font-bold text-[#0E2239]">
                {job.location} · {job.workMode}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-xs font-semibold text-slate-500">
                Compensation
              </p>
              <p className="mt-1 font-display text-sm font-extrabold text-[#0E2239]">
                {job.salary}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-xs font-semibold text-slate-500">Experience</p>
              <p className="mt-1 text-sm font-bold text-[#0E2239]">
                {job.experience}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-xs font-semibold text-slate-500">Posted</p>
              <p className="mt-1 text-sm font-bold text-[#0E2239]">
                {job.postedAgo}
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-nav text-xs font-bold tracking-wider text-[#0E2239] uppercase">
              Role Overview
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {job.description}
            </p>
          </div>

          {/* Skill Match Breakdown */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-nav text-xs font-bold tracking-wider text-[#0E2239] uppercase">
                Skill Match Breakdown
              </h3>
              <span className="font-display text-xs font-extrabold text-emerald-700">
                {matchedSkills.length}/{job.skills.length} Skills Matched
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {matchedSkills.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
                >
                  <Check className="h-3 w-3" />
                  {s}
                </span>
              ))}
              {missingSkills.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800"
                >
                  <Sparkles className="h-3 w-3" />
                  Pick up: {s}
                </span>
              ))}
            </div>
          </div>

          {/* Live Monthly In-Hand Salary Estimator */}
          {!job.salaryNegotiable && <div className="rounded-2xl border border-[#DCE8F2] bg-[#DCE8F2]/30 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-nav text-xs font-bold tracking-wider text-[#0E2239] uppercase">
                  Estimated Monthly In-Hand
                </h3>
                <p className="text-[11px] text-slate-500">
                  Slide between min &amp; max offer
                </p>
              </div>
              <div className="text-right">
                <p className="font-display text-lg font-extrabold text-[#0E2239]">
                  {computeMonthlyInHand(estimatedLpa)}
                </p>
                <p className="text-[11px] font-bold text-[#F25C19]">
                  ₹{estimatedLpa} LPA
                </p>
              </div>
            </div>
            <input
              type="range"
              min={job.minSalary}
              max={job.maxSalary}
              step={0.5}
              value={estimatedLpa}
              onChange={(e) => setEstimatedLpa(parseFloat(e.target.value))}
              className="mt-3 w-full cursor-pointer accent-[#F25C19]"
            />
            <div className="mt-1 flex justify-between text-[11px] font-semibold text-slate-500">
              <span>₹{job.minSalary} LPA</span>
              <span>₹{job.maxSalary} LPA</span>
            </div>
          </div>}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-3 border-t border-[#E2E8F0] bg-white px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={handleSave}
            className={`flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition ${
              saved
                ? 'border-[#F25C19]/30 bg-[#F25C19]/10 text-[#F25C19]'
                : 'border-[#E2E8F0] bg-white text-[#0E2239] hover:bg-[#F8FAFC]'
            }`}
          >
            <Bookmark
              className={`h-4 w-4 ${saved ? 'fill-[#F25C19]' : ''}`}
            />
            <span>{saved ? 'Saved' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Share job"
            title="Share job"
            className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0E2239] transition hover:bg-[#F8FAFC]"
          >
            <Share2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={applied}
            className={`font-nav flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition active:scale-[0.98] disabled:cursor-default ${
              applied
                ? 'bg-emerald-600'
                : 'btn-orange cursor-pointer shadow-md shadow-[#F25C19]/25'
            }`}
          >
            {applied ? (
              <>
                <span>Applied</span>
                <Check className="h-4 w-4" />
              </>
            ) : (
              <>
                <span>1-Click Smart Apply</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>

      <ApplyCvModal
        open={applyModalOpen}
        job={job}
        coords={applyCoords}
        onClose={() => setApplyModalOpen(false)}
        onApplied={() => setApplyModalOpen(false)}
      />
    </div>
  );
}
