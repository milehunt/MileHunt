import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Check, FileText, Loader2, Upload, X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type { Job } from '../../types';

interface ApplyCvModalProps {
  open: boolean;
  job: Job;
  coords?: { x: number; y: number };
  onClose: () => void;
  onApplied: () => void;
}

export function ApplyCvModal({
  open,
  job,
  coords,
  onClose,
  onApplied,
}: ApplyCvModalProps) {
  if (!open) return null;
  return (
    <ApplyCvModalContent
      job={job}
      coords={coords}
      onClose={onClose}
      onApplied={onApplied}
    />
  );
}

function ApplyCvModalContent({
  job,
  coords,
  onClose,
  onApplied,
}: {
  job: Job;
  coords?: { x: number; y: number };
  onClose: () => void;
  onApplied: () => void;
}) {
  const navigate = useNavigate();
  const resumes = useMileHuntStore((s) => s.profile.resumes ?? []);
  const fetchProfile = useMileHuntStore((s) => s.fetchProfile);
  const applyToJob = useMileHuntStore((s) => s.applyToJob);
  const closeJobDrawer = useMileHuntStore((s) => s.closeJobDrawer);

  const [selectedResumeId, setSelectedResumeId] = useState<string>(
    resumes[0]?.id ?? ''
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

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

  const effectiveResumeId =
    selectedResumeId && resumes.some((r) => r.id === selectedResumeId)
      ? selectedResumeId
      : (resumes[0]?.id ?? '');

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    const ok = await applyToJob(
      job.id,
      coords,
      effectiveResumeId || undefined
    );
    setSubmitting(false);
    if (ok) {
      onApplied();
      onClose();
    }
  };

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select CV to apply"
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26]"
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4 dark:border-[#262e3d]">
          <div>
            <h2 className="font-display text-base font-extrabold text-[#0E2239] dark:text-white">
              Select CV to Apply
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {job.title} · {job.company}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-5">
          {resumes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center dark:border-[#262e3d] dark:bg-[#0f141c]">
              <FileText className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-2 text-sm font-bold text-[#0E2239] dark:text-slate-100">
                No CV uploaded yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Upload a PDF, DOC, or DOCX resume in your Profile so recruiters receive it with your application.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  closeJobDrawer();
                  navigate('/profile');
                }}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#F25C19] bg-[#F25C19]/10 px-4 py-2 text-xs font-bold text-[#F25C19] hover:bg-[#F25C19] hover:text-white"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload CV in Profile
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Choose which CV to attach:
              </p>
              {resumes.map((cv) => {
                const selected = effectiveResumeId === cv.id;
                return (
                  <button
                    key={cv.id}
                    type="button"
                    onClick={() => setSelectedResumeId(cv.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#F25C19] bg-[#F25C19]/5 ring-1 ring-[#F25C19]/30'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-slate-300 dark:border-[#262e3d] dark:bg-[#0f141c]'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        selected
                          ? 'bg-[#F25C19] text-white'
                          : 'bg-white text-slate-500 ring-1 ring-slate-200 dark:bg-[#161b26] dark:ring-[#262e3d]'
                      }`}
                    >
                      <FileText className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#0E2239] dark:text-slate-100">
                        {cv.displayName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {cv.fileSize || 'Resume file'}
                      </p>
                    </div>
                    {selected && (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F25C19] text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  closeJobDrawer();
                  navigate('/profile');
                }}
                className="inline-flex cursor-pointer items-center gap-1 pt-1 text-xs font-semibold text-[#F25C19] hover:underline"
              >
                <Upload className="h-3 w-3" />
                Manage or upload another CV
              </button>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit()}
              className="btn-orange inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold shadow-sm disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {resumes.length > 0 ? 'Apply with Selected CV' : 'Apply Without CV'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modal, document.body)
    : modal;
}
