import { useState } from 'react';
import { CheckCircle2, Eye, Mail, X, XCircle } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type { EmailLogItem } from '../../types';

function formatTemplateLabel(template: string) {
  switch (template) {
    case 'verification_code':
      return 'Verification Code';
    case 'approval_requested':
      return 'Request Received';
    case 'recruiter_approved':
      return 'Account Approved';
    case 'recruiter_rejected':
      return 'Account Rejected';
    default:
      return template.replace(/_/g, ' ');
  }
}

export function SentEmailsPanel() {
  const emailLogs = useMileHuntStore((s) => s.emailLogs);
  const [preview, setPreview] = useState<EmailLogItem | null>(null);

  return (
    <div className="mh-card rounded-3xl p-5 sm:p-6">
      <div>
        <h2 className="font-display text-lg font-extrabold text-[#0E2239] dark:text-white">
          Sent Emails Log
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Every real transactional email attempted by MileHunt via Resend / SMTP
        </p>
      </div>

      <div className="mt-5 space-y-2.5">
        {emailLogs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center dark:border-[#262e3d] dark:bg-[#0f141c]">
            <Mail className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 font-display text-sm font-bold text-[#0E2239] dark:text-white">
              No email logs yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Outgoing OTP, approval, rejection, and reset emails will appear
              here automatically.
            </p>
          </div>
        ) : (
          emailLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center dark:border-[#262e3d] dark:bg-[#0f141c]"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      log.status === 'sent'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                    }`}
                  >
                    {log.status === 'sent' ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    {log.status === 'sent' ? 'Sent' : 'Failed'}
                  </span>
                  <span className="rounded-full bg-[#DCE8F2]/80 px-2 py-0.5 text-[10px] font-semibold text-[#0E2239] dark:bg-slate-800 dark:text-slate-200">
                    {formatTemplateLabel(log.template)}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(log.createdAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="truncate text-sm font-bold text-[#0E2239] dark:text-white">
                  {log.subject}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  To: {log.to}
                </p>
                {log.error && (
                  <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                    Error: {log.error}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPreview(log)}
                className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#0E2239] transition hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-100"
              >
                <Eye className="h-3.5 w-3.5 text-[#F25C19]" />
                <span>Preview</span>
              </button>
            </div>
          ))
        )}
      </div>

      {/* Sandboxed Email Preview Modal */}
      {preview && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreview(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E2239]/50 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26]"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4 dark:border-[#262e3d]">
              <div className="min-w-0">
                <h3 className="truncate font-display text-base font-extrabold text-[#0E2239] dark:text-white">
                  {preview.subject}
                </h3>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  To: {preview.to} · {formatTemplateLabel(preview.template)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Close email preview"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {preview.bodyHtml ? (
                <iframe
                  title={`Preview: ${preview.subject}`}
                  sandbox=""
                  srcDoc={preview.bodyHtml}
                  className="h-[420px] w-full rounded-2xl border border-[#E2E8F0] bg-white"
                />
              ) : (
                <pre className="whitespace-pre-wrap rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 font-sans text-sm text-[#0E2239] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200">
                  {preview.bodyText || '(No preview content stored)'}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
