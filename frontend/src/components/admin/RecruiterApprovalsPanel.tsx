import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  Check,
  Clock,
  ExternalLink,
  MailCheck,
  MessageSquare,
  UserRound,
  X,
  XCircle,
} from 'lucide-react';
import { AdminUserProfileModal } from './AdminUserProfileModal';
import { RecruiterAdminChatModal } from './RecruiterAdminChatModal';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type { AdminUserRecord, RecruiterApprovalItem } from '../../types';
import { extractEmailDomain } from '../../utils/emailValidation';

function toAdminUserRecord(item: RecruiterApprovalItem): AdminUserRecord {
  return {
    id: item.id,
    name: item.name,
    email: item.email,
    role: 'recruiter',
    status: item.status,
    verified: item.verified,
    emailVerified: item.emailVerified,
    approvalStatus: item.approvalStatus,
    companyName: item.companyName,
    companyWebsite: item.companyWebsite,
    rejectionReason: item.rejectionReason,
    requestedAt: item.requestedAt,
    approvedAt: item.approvedAt,
    joinedAt: item.joinedAt,
    city: '',
  };
}

type FilterMode = 'pending_approval' | 'approved' | 'rejected' | 'all';

const FILTERS: { id: FilterMode; label: string }[] = [
  { id: 'pending_approval', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
];

export function RecruiterApprovalsPanel() {
  const recruiterApprovals = useMileHuntStore((s) => s.recruiterApprovals);
  const approveRecruiter = useMileHuntStore((s) => s.approveRecruiter);
  const rejectRecruiter = useMileHuntStore((s) => s.rejectRecruiter);

  const [filter, setFilter] = useState<FilterMode>('pending_approval');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] =
    useState<RecruiterApprovalItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [profileTarget, setProfileTarget] =
    useState<AdminUserRecord | null>(null);
  const [chatTarget, setChatTarget] =
    useState<RecruiterApprovalItem | null>(null);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of recruiterApprovals) {
      if (r.approvalStatus === 'pending_approval') pending += 1;
      else if (r.approvalStatus === 'approved') approved += 1;
      else if (r.approvalStatus === 'rejected') rejected += 1;
    }
    return { pending, approved, rejected, all: recruiterApprovals.length };
  }, [recruiterApprovals]);

  const filtered = useMemo(() => {
    if (filter === 'all') return recruiterApprovals;
    return recruiterApprovals.filter((r) => r.approvalStatus === filter);
  }, [recruiterApprovals, filter]);

  const handleApprove = async (id: string) => {
    setBusyId(id);
    await approveRecruiter(id);
    setBusyId(null);
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    const ok = await rejectRecruiter(rejectTarget.id, rejectReason.trim());
    setBusyId(null);
    if (ok) {
      setRejectTarget(null);
      setRejectReason('');
    }
  };

  const statusBadge = (status: RecruiterApprovalItem['approvalStatus']) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
          <BadgeCheck className="h-3.5 w-3.5" />
          Approved
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
          <XCircle className="h-3.5 w-3.5" />
          Rejected
        </span>
      );
    }
    if (status === 'pending_approval') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
          <Clock className="h-3.5 w-3.5" />
          Pending Approval
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {status.replace('_', ' ')}
      </span>
    );
  };

  return (
    <div className="mh-card rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#0E2239] dark:text-white">
            Recruiter Approvals
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Review verified company accounts before granting recruiter login
            access
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => {
            const count =
              f.id === 'pending_approval'
                ? counts.pending
                : f.id === 'approved'
                  ? counts.approved
                  : f.id === 'rejected'
                    ? counts.rejected
                    : counts.all;
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`font-nav inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#0E2239] text-white dark:bg-[#F25C19]'
                    : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#0E2239] hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200'
                }`}
              >
                <span>{f.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center dark:border-[#262e3d] dark:bg-[#0f141c]">
            <p className="font-display text-sm font-bold text-[#0E2239] dark:text-white">
              No recruiter accounts in this view
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              New recruiters who verify their company email will appear under
              Pending.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const domain = extractEmailDomain(item.email);
            const dateLabel = item.requestedAt
              ? new Date(item.requestedAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : item.joinedAt || '—';
            const isBusy = busyId === item.id;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center dark:border-[#262e3d] dark:bg-[#0f141c]"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setProfileTarget(toAdminUserRecord(item))}
                      className="cursor-pointer font-display text-sm font-extrabold text-[#0E2239] underline-offset-2 hover:text-[#F25C19] hover:underline dark:text-white dark:hover:text-[#F25C19]"
                    >
                      {item.name}
                    </button>
                    {statusBadge(item.approvalStatus)}
                    {typeof item.profileCompletion === 'number' && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          item.profileCompletion >= 80
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                        }`}
                      >
                        Profile: {item.profileCompletion}%
                      </span>
                    )}
                    {item.emailVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-[#161b26] dark:text-emerald-300">
                        <MailCheck className="h-3 w-3" />
                        Email Verified
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Building2 className="h-3.5 w-3.5 text-[#F25C19]" />
                      {item.companyName || 'Company not specified'}
                    </span>
                    <span className="truncate">{item.email}</span>
                    {domain && (
                      <span className="rounded-md bg-[#DCE8F2]/80 px-2 py-0.5 text-[10px] font-bold text-[#0E2239] dark:bg-slate-800 dark:text-sky-300">
                        @{domain}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Requested: {dateLabel}</span>
                    {item.companyWebsite && (
                      <a
                        href={item.companyWebsite}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-sky-600 hover:underline dark:text-sky-400"
                      >
                        <span>Website</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  {item.rejectionReason && (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                      Rejection reason: {item.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProfileTarget(toAdminUserRecord(item))}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#0E2239] transition hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-200"
                  >
                    <UserRound className="h-3.5 w-3.5 text-[#F25C19]" />
                    <span>Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatTarget(item)}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Chat</span>
                  </button>
                  {item.approvalStatus !== 'approved' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleApprove(item.id)}
                      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{isBusy ? 'Working...' : 'Approve'}</span>
                    </button>
                  )}
                  {item.approvalStatus !== 'rejected' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectTarget(item);
                        setRejectReason('');
                      }}
                      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setRejectTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E2239]/50 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-extrabold text-[#0E2239] dark:text-white">
                  Reject Recruiter Request
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {rejectTarget.name} ·{' '}
                  {rejectTarget.companyName || rejectTarget.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                aria-label="Close modal"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <label
                htmlFor="reject-reason"
                className="mb-1.5 block text-xs font-semibold text-[#0E2239] dark:text-slate-200"
              >
                Reason (optional, included in rejection email)
              </label>
              <textarea
                id="reject-reason"
                rows={3}
                maxLength={500}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Unable to verify company domain ownership."
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
              />
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-h-[40px] cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0E2239] dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={() => void handleConfirmReject()}
                className="min-h-[40px] cursor-pointer rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {busyId === rejectTarget.id
                  ? 'Rejecting...'
                  : 'Reject & Send Email'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recruiter Profile Modal (read-only in approvals) */}
      <AdminUserProfileModal
        user={profileTarget}
        onClose={() => setProfileTarget(null)}
        readOnly
      />

      {/* Admin <-> Recruiter Verification Chat Modal */}
      <RecruiterAdminChatModal
        recruiter={chatTarget}
        onClose={() => setChatTarget(null)}
        onViewProfile={(recruiter) => {
          setChatTarget(null);
          setProfileTarget(toAdminUserRecord(recruiter));
        }}
      />
    </div>
  );
}
