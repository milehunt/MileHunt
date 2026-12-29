import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Clock, Loader2, ShieldCheck, X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import { CompanyLogoPicker } from '../jobs/CompanyLogoPicker';

const postJobSchema = z
  .object({
    title: z.string().trim().min(3, 'Job title must be at least 3 characters'),
    company: z.string().trim().min(2, 'Company is required'),
    companyLogoUrl: z.string().trim().max(1000).optional(),
    location: z.string().trim().min(2, 'Location is required'),
    minSalary: z.coerce.number().min(2).max(500),
    maxSalary: z.coerce.number().min(2).max(500),
    salaryNegotiable: z.boolean().default(false),
    workMode: z.enum(['Hybrid', 'Remote', 'On-site']),
    experience: z
      .string()
      .trim()
      .min(1, 'Experience is required')
      .max(40, 'Experience must be 40 characters or fewer'),
    skills: z.string().trim().min(2, 'Add at least one skill'),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters'),
  })
  .refine((d) => d.maxSalary >= d.minSalary, {
    message: 'Max salary must be >= min salary',
    path: ['maxSalary'],
  });

type PostJobFormValues = z.infer<typeof postJobSchema>;

export function PostJobModal() {
  const open = useMileHuntStore((s) => s.postJobModalOpen);
  const user = useMileHuntStore((s) => s.user);
  const setOpen = useMileHuntStore((s) => s.setPostJobModalOpen);
  const navigate = useNavigate();

  if (!open) return null;

  if (
    user?.role === 'recruiter' &&
    user.approvalStatus &&
    user.approvalStatus !== 'approved'
  ) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pending Admin Approval"
        onClick={() => setOpen(false)}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E2239]/55 p-4 backdrop-blur-xs"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="animate-fade-up w-full max-w-md rounded-3xl border border-[#E2E8F0] bg-white p-7 text-center shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26]"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
            <Clock className="h-7 w-7" />
          </div>

          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Pending Admin Approval
          </span>

          <h2 className="mt-3 font-display text-2xl font-extrabold text-[#0E2239] dark:text-white">
            Approval Request Sent to Admin
          </h2>

          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Your email is verified. Our team is reviewing your recruiter
            account
            {user.companyName ? (
              <>
                {' '}
                for{' '}
                <strong className="text-[#0E2239] dark:text-white">
                  {user.companyName}
                </strong>
              </>
            ) : null}
            . Complete at least 80% of your profile so the admin can review and
            approve you faster. Once approved, you will receive a confirmation
            email at{' '}
            <strong className="text-[#0E2239] dark:text-white">
              {user.email}
            </strong>{' '}
            and can post jobs.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/');
              }}
              className="font-nav inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-sm font-semibold text-[#0E2239] transition hover:border-[#0E2239] dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-100"
            >
              Back to Home
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/profile');
              }}
              className="btn-orange font-nav inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold shadow-sm"
            >
              <span>Back to Profile</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <PostJobModalContent />;
}

function PostJobModalContent() {
  const user = useMileHuntStore((s) => s.user);
  const profile = useMileHuntStore((s) => s.profile);
  const fetchProfile = useMileHuntStore((s) => s.fetchProfile);
  const setOpen = useMileHuntStore((s) => s.setPostJobModalOpen);
  const postNewJob = useMileHuntStore((s) => s.postNewJob);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const defaultCompany = (
    profile.companyLegalName ||
    profile.currentCompany ||
    profile.companyName ||
    user?.companyName ||
    ''
  ).trim();
  const defaultLocation = (profile.location || '').trim();
  const defaultLogoUrl = (profile.companyLogoUrl || '').trim();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<PostJobFormValues>({
    resolver: zodResolver(postJobSchema) as never,
    defaultValues: {
      company: defaultCompany,
      location: defaultLocation,
      companyLogoUrl: defaultLogoUrl,
      minSalary: 10,
      maxSalary: 16,
      salaryNegotiable: false,
      workMode: 'Hybrid',
      experience: '1–3 yrs',
    },
  });
  const salaryNegotiable = watch('salaryNegotiable');

  useEffect(() => {
    if (user?.role === 'recruiter') {
      void fetchProfile({ silent: true });
    }
  }, [user?.role, fetchProfile]);

  useEffect(() => {
    if (defaultCompany && !dirtyFields.company) {
      setValue('company', defaultCompany);
    }
    if (defaultLocation && !dirtyFields.location) {
      setValue('location', defaultLocation);
    }
    if (defaultLogoUrl && !dirtyFields.companyLogoUrl) {
      setValue('companyLogoUrl', defaultLogoUrl);
    }
  }, [
    defaultCompany,
    defaultLocation,
    defaultLogoUrl,
    dirtyFields.company,
    dirtyFields.location,
    dirtyFields.companyLogoUrl,
    setValue,
  ]);

  const onSubmit = async (values: PostJobFormValues) => {
    setSubmitError(null);
    try {
      await postNewJob(values);
      reset();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to post job right now.'
      );
    }
  };

  return (
    <div
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E2239]/45 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mh-card max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6 shadow-2xl animate-fade-up"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold text-[#0E2239]">
            Post a Live Job
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close post job modal"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E2239]">
              Job Title
            </label>
            <input
              {...register('title')}
              type="text"
              placeholder="e.g., Senior React Developer"
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239]">
                Company
              </label>
              <input
                {...register('company')}
                type="text"
                placeholder="e.g., WorkGrid"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
              />
              {errors.company && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.company.message}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239]">
                Location
              </label>
              <input
                {...register('location')}
                type="text"
                placeholder="e.g., Mumbai"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
              />
              {errors.location && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.location.message}
                </p>
              )}
            </div>
          </div>

          <CompanyLogoPicker value={watch('companyLogoUrl') ?? ''} onChange={(url) => setValue('companyLogoUrl', url, { shouldDirty: true })} />

          <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs font-medium text-[#0E2239]">
            <input {...register('salaryNegotiable')} type="checkbox" className="mt-0.5 accent-[#F25C19]" />
            <span>Salary as per market standards &amp; talent</span>
          </label>
          <div className="grid grid-cols-3 gap-3">
          {!salaryNegotiable && <>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239]">
                Min LPA
              </label>
              <input
                {...register('minSalary')}
                type="number"
                min={2}
                max={500}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
              />
              {errors.minSalary && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.minSalary.message}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239]">
                Max LPA
              </label>
              <input
                {...register('maxSalary')}
                type="number"
                min={2}
                max={500}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
              />
              {errors.maxSalary && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.maxSalary.message}
                </p>
              )}
            </div>
          </>}
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E2239]">Work Mode</label>
              <select {...register('workMode')} className="w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none">
                <option value="Hybrid">Hybrid</option><option value="Remote">Remote</option><option value="On-site">On-site</option>
              </select>
              {errors.workMode && <p className="mt-1 text-xs text-rose-600">{errors.workMode.message}</p>}
            </div>
          </div>

          <div>
            <label
              htmlFor="post-job-experience"
              className="mb-1 block text-xs font-semibold text-[#0E2239]"
            >
              Experience
            </label>
            <input
              id="post-job-experience"
              {...register('experience')}
              type="text"
              placeholder="e.g., 0–3 yrs, Fresher"
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
            />
            {errors.experience && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.experience.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E2239]">
              Skills (comma separated)
            </label>
            <input
              {...register('skills')}
              type="text"
              placeholder="React, TypeScript, Node.js, Tailwind CSS"
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
            />
            {errors.skills && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.skills.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E2239]">
              Role Overview
            </label>
            <textarea
              {...register('description')}
              rows={2}
              placeholder="Brief summary of the role..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.description.message}
              </p>
            )}
          </div>

          {submitError && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {submitError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-orange font-nav inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold shadow-sm disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isSubmitting ? 'Publishing...' : 'Publish to Live Feed'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
