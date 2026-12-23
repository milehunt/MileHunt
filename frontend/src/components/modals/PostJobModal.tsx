import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';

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
  if (!open) return null;
  return <PostJobModalContent />;
}

function PostJobModalContent() {
  const setOpen = useMileHuntStore((s) => s.setPostJobModalOpen);
  const postNewJob = useMileHuntStore((s) => s.postNewJob);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<PostJobFormValues>({
    resolver: zodResolver(postJobSchema) as never,
    defaultValues: {
      minSalary: 10,
      maxSalary: 16,
      salaryNegotiable: false,
      workMode: 'Hybrid',
    },
  });
  const salaryNegotiable = watch('salaryNegotiable');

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

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E2239]">Company logo URL (optional)</label>
            <input {...register('companyLogoUrl')} type="url" placeholder="https://company.com/logo.png" className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none" />
            <p className="mt-1 text-[11px] text-slate-500">Use a public image URL. Leave blank to show company initials.</p>
          </div>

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
