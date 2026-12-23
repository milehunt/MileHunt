import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Briefcase, Loader2, Mail, X } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type { Job, WorkMode } from '../../types';

interface AdminPostJobModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (job: Job) => void;
}

function makeSlug(title: string, company: string): string {
  return `${title} ${company}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export function AdminPostJobModal({
  open,
  onClose,
  onCreated,
}: AdminPostJobModalProps) {
  if (!open) return null;
  return <AdminPostJobModalContent onClose={onClose} onCreated={onCreated} />;
}

function AdminPostJobModalContent({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (job: Job) => void;
}) {
  const showToast = useMileHuntStore((s) => s.showToast);

  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [companyLogoUrl, setCompanyLogoUrl] = useState('');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState<WorkMode>('Hybrid');
  const [minSalary, setMinSalary] = useState('6');
  const [maxSalary, setMaxSalary] = useState('12');
  const [salaryNegotiable, setSalaryNegotiable] = useState(false);
  const [experience, setExperience] = useState('0–3 yrs');
  const [skills, setSkills] = useState('');
  const [hiringGroup, setHiringGroup] = useState('MileHunt Curated Job');
  const [description, setDescription] = useState('');
  const [hrEmail, setHrEmail] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const effectiveSlug = slugTouched ? slug : makeSlug(title, company);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const minNum = Number(minSalary);
    const maxNum = Number(maxSalary);
    if (title.trim().length < 3) {
      setError('Job title must be at least 3 characters.');
      return;
    }
    if (company.trim().length < 2) {
      setError('Company name is required.');
      return;
    }
    if (location.trim().length < 2) {
      setError('Location is required.');
      return;
    }
    if (!salaryNegotiable && (Number.isNaN(minNum) || Number.isNaN(maxNum) || maxNum < minNum)) {
      setError('Max salary must be greater than or equal to min salary.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Description must be at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{ job: Job }>('/api/admin/jobs', {
        title: title.trim(),
        company: company.trim(),
        companyLogoUrl: companyLogoUrl.trim(),
        location: location.trim(),
        workMode,
        salaryNegotiable,
        minSalary: minNum,
        maxSalary: maxNum,
        experience: experience.trim() || '0–3 yrs',
        skills: skills.trim(),
        hiringGroup: hiringGroup.trim() || 'MileHunt Curated Job',
        description: description.trim(),
        hr_email: hrEmail.trim(),
        slug: effectiveSlug.trim(),
      });
      showToast('Curated job posted live!', 'success');
      onCreated(res.job);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not post job. Please check the fields and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Post curated job"
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#E2E8F0] px-5 py-4 dark:border-[#262e3d]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F25C19]/10 text-[#F25C19]">
              <Briefcase className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#0E2239] dark:text-white">
                Post Curated Job
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Add an official HR email to auto-forward applications with CVs
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-5"
        >
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            >
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200">
              Job Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Software Developer"
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200">
                Company *
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g., Soranova"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200">
                Location *
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Bengaluru / Remote"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200">Company logo URL (optional)</label>
            <input type="url" value={companyLogoUrl} onChange={(e) => setCompanyLogoUrl(e.target.value)} placeholder="https://company.com/logo.png" className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100" />
            <p className="mt-1 text-[11px] text-slate-500">Use a public image URL. Leave blank to show the company initials.</p>
          </div>

          {/* Official HR Email (Admin only — hidden from job seekers) */}
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-3.5 dark:border-indigo-500/20 dark:bg-indigo-500/10">
            <label
              htmlFor="admin-hr-email"
              className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#0E2239] dark:text-slate-100"
            >
              <Mail className="h-3.5 w-3.5 text-[#4F46E5] dark:text-indigo-400" />
              <span>Official HR Email (Private — not shown to seekers)</span>
            </label>
            <input
              id="admin-hr-email"
              type="email"
              value={hrEmail}
              onChange={(e) => setHrEmail(e.target.value)}
              placeholder="hr@company.com"
              className="w-full rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-sm text-[#0E2239] focus:border-[#4F46E5] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              When a candidate applies, their CV is emailed directly to this address via Resend.
            </p>
          </div>

          {/* URL Slug */}
          <div>
            <label
              htmlFor="admin-job-slug"
              className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200"
            >
              Job Slug (URL)
            </label>
            <input
              id="admin-job-slug"
              type="text"
              value={effectiveSlug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="software-developer-soranova"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-mono text-[#0E2239] focus:border-[#F25C19] focus:bg-white focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              https://milehunt.in/jobs/{effectiveSlug || 'your-job-slug'}
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs font-medium text-[#0E2239]">
            <input type="checkbox" checked={salaryNegotiable} onChange={(e) => setSalaryNegotiable(e.target.checked)} className="mt-0.5 accent-[#F25C19]" />
            <span>Salary as per market standards &amp; talent</span>
          </label>
          <div className="grid grid-cols-3 gap-3">
          {!salaryNegotiable && <>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200">
                Min LPA
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={minSalary}
                onChange={(e) => setMinSalary(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200">
                Max LPA
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={maxSalary}
                onChange={(e) => setMaxSalary(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
              />
            </div>
          </>}
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200">Work Mode</label>
              <select value={workMode} onChange={(e) => setWorkMode(e.target.value as WorkMode)} className="w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100">
                <option value="Hybrid">Hybrid</option><option value="Remote">Remote</option><option value="On-site">On-site</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200">
                Experience
              </label>
              <input
                type="text"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="0–3 yrs"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200">
                Source / Group
              </label>
              <input
                type="text"
                value={hiringGroup}
                onChange={(e) => setHiringGroup(e.target.value)}
                placeholder="MileHunt Curated Job"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200">
              Skills (comma-separated)
            </label>
            <input
              type="text"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="React, TypeScript, Node.js"
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E2239] dark:text-slate-200">
              Job Description *
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the role, responsibilities, and requirements..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-orange inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold shadow-sm disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Post Live Job</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modal, document.body)
    : modal;
}
