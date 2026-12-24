import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import { CompanyLogoPicker } from '../jobs/CompanyLogoPicker';
import type { Job } from '../../types';

const editJobSchema = z.object({
  title: z.string().trim().min(3, 'Job title must be at least 3 characters'),
  company: z.string().trim().min(2, 'Company is required'),
  companyLogoUrl: z.string().trim().max(1000).optional(),
  location: z.string().trim().min(2, 'Location is required'),
  minSalary: z.coerce.number().min(2).max(500),
  maxSalary: z.coerce.number().min(2).max(500),
  salaryNegotiable: z.boolean().default(false),
  workMode: z.enum(['Hybrid', 'Remote', 'On-site']),
  experience: z.string().trim().min(1),
  skills: z.string().trim().min(2, 'Add at least one skill'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters'),
  hr_email: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine(
      (v) => !v || z.string().email().safeParse(v).success,
      { message: 'Please enter a valid official HR email address' }
    ),
}).refine((values) => values.salaryNegotiable || values.maxSalary >= values.minSalary, {
  message: 'Max salary must be >= min salary',
  path: ['maxSalary'],
});

type EditValues = z.infer<typeof editJobSchema>;
const inputClass = 'w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none';

export function EditJobModal({ job, onClose }: { job: Job | null; onClose: () => void }) {
  const updateJob = useMileHuntStore((state) => state.updateJob);
  const isAdmin = useMileHuntStore((state) => state.user?.role === 'admin');
  const [submitError, setSubmitError] = useState('');
  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm<EditValues>({
    resolver: zodResolver(editJobSchema) as never,
  });

  useEffect(() => {
    if (!job) return;
    reset({
      title: job.title,
      company: job.company,
      companyLogoUrl: job.companyLogoUrl ?? '',
      location: job.location,
      minSalary: job.minSalary,
      maxSalary: job.maxSalary,
      salaryNegotiable: job.salaryNegotiable ?? false,
      workMode: job.workMode,
      experience: job.experience || '1–3 yrs',
      skills: job.skills.join(', '),
      description: job.description,
      hr_email: job.hrEmail ?? '',
    });
    setSubmitError('');
  }, [job, reset]);

  if (!job) return null;

  const onSubmit = async (values: EditValues) => {
    setSubmitError('');
    try {
      const { hr_email, ...rest } = values;
      await updateJob(job.id, isAdmin ? { ...rest, hr_email: hr_email?.trim() ?? '' } : rest);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save job changes.');
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0E2239]/55 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="edit-job-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-2xl sm:p-7">
        <header className="mb-5 flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#F25C19]">Job listing</p><h2 id="edit-job-title" className="mt-1 font-display text-xl font-extrabold text-[#0E2239]">Edit job</h2></div><button type="button" onClick={onClose} aria-label="Close edit job" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#F8FAFC] text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button></header>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Job title" error={errors.title?.message}><input {...register('title')} className={inputClass} /></Field>
            <Field label="Company" error={errors.company?.message}><input {...register('company')} className={inputClass} /></Field>
            <CompanyLogoPicker value={watch('companyLogoUrl') ?? ''} onChange={(url) => setValue('companyLogoUrl', url, { shouldDirty: true })} />
            <Field label="Location" error={errors.location?.message}><input {...register('location')} className={inputClass} /></Field>
            <Field label="Experience" error={errors.experience?.message}><input {...register('experience')} className={inputClass} /></Field>
            <Field label="Salary option"><label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] px-3 text-sm"><input type="checkbox" {...register('salaryNegotiable')} className="accent-[#F25C19]" /> Market standards &amp; talent</label></Field>
            {!watch('salaryNegotiable') && <><Field label="Minimum salary (LPA)" error={errors.minSalary?.message}><input type="number" min={2} max={500} {...register('minSalary')} className={inputClass} /></Field>
            <Field label="Maximum salary (LPA)" error={errors.maxSalary?.message}><input type="number" min={2} max={500} {...register('maxSalary')} className={inputClass} /></Field></>}
            <Field label="Work mode" error={errors.workMode?.message}><select {...register('workMode')} className={inputClass}><option value="Hybrid">Hybrid</option><option value="Remote">Remote</option><option value="On-site">On-site</option></select></Field>
            <Field label="Skills (comma separated)" error={errors.skills?.message}><input {...register('skills')} className={inputClass} /></Field>
          </div>
          {isAdmin && (
            <Field label="Official HR email (private — leave blank to disable forwarding)" error={errors.hr_email?.message}>
              <input type="email" placeholder="hr@company.com" {...register('hr_email')} className={inputClass} />
            </Field>
          )}
          <Field label="Role overview" error={errors.description?.message}><textarea rows={5} {...register('description')} className={inputClass} /></Field>
          {submitError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{submitError}</p>}
          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4"><button type="button" onClick={onClose} className="min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-slate-600">Cancel</button><button type="submit" disabled={isSubmitting} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#F25C19] px-5 text-sm font-bold text-white disabled:opacity-60">{isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}{isSubmitting ? 'Saving...' : 'Save changes'}</button></div>
        </form>
      </section>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return <label className="block text-xs font-semibold text-[#0E2239]">{label}{children}<span className="mt-1 block min-h-4 text-rose-600">{error}</span></label>;
}
