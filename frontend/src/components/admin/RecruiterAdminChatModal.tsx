import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Building2,
  Loader2,
  MessageSquare,
  Send,
  UserRound,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { RecruiterApprovalItem } from '../../types';

interface VerificationMessage {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  sender: {
    id: string;
    name: string;
    role: string;
    avatarUrl: string | null;
  };
}

interface MessagesResponse {
  messages: VerificationMessage[];
}

interface SendMessageResponse {
  emailSent?: boolean;
  message: VerificationMessage;
}

interface RecruiterAdminChatModalProps {
  recruiter: RecruiterApprovalItem | null;
  onClose: () => void;
  onViewProfile: (recruiter: RecruiterApprovalItem) => void;
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function RecruiterAdminChatModal({
  recruiter,
  onClose,
  onViewProfile,
}: RecruiterAdminChatModalProps) {
  const [messages, setMessages] = useState<VerificationMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const fetchMessages = useCallback(async (recruiterId: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiRequest<MessagesResponse>(
        `/api/admin/recruiter-approvals/${recruiterId}/messages`
      );
      setMessages(data.messages);
      setError('');
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Failed to load chat.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!recruiter) {
      setMessages([]);
      setDraft('');
      setError('');
      return;
    }
    void fetchMessages(recruiter.id);
    const interval = window.setInterval(() => {
      void fetchMessages(recruiter.id, true);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [recruiter, fetchMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!recruiter) return null;

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError('');
    setNotice('');
    try {
      const data = await apiRequest<SendMessageResponse>(
        `/api/admin/recruiter-approvals/${recruiter.id}/messages`,
        {
          method: 'POST',
          body: { body: text },
        }
      );
      setMessages((prev) => [...prev, data.message]);
      setDraft('');
      setNotice(
        data.emailSent
          ? `Sent to ${recruiter.email}`
          : 'Saved, but email delivery failed.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chat with ${recruiter.name}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E2239]/55 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[540px] max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4 dark:border-[#262e3d]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 shrink-0 text-[#F25C19]" />
              <h3 className="truncate font-display text-base font-extrabold text-[#0E2239] dark:text-white">
                {recruiter.name}
              </h3>
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 font-medium">
                <Building2 className="h-3 w-3 text-[#F25C19]" />
                {recruiter.companyName || 'Company not specified'}
              </span>
              <span className="truncate">{recruiter.email}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onViewProfile(recruiter)}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[11px] font-semibold text-[#0E2239] transition hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
            >
              <UserRound className="h-3 w-3 text-[#F25C19]" />
              <span>Profile</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close chat"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Messages Body */}
        <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-4 dark:bg-[#0f141c]">
          {loading ? (
            <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-[#F25C19]" />
              <span>Loading conversation...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <MessageSquare className="h-7 w-7 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 font-display text-sm font-bold text-[#0E2239] dark:text-white">
                No messages yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Ask {recruiter.name} for verification details, company website confirmation, or documents directly.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isAdminSide =
                msg.sender.role === 'admin' || msg.sender.role === 'employee';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isAdminSide ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words ${
                      isAdminSide
                        ? 'rounded-br-sm bg-[#0E2239] text-white dark:bg-[#F25C19]'
                        : 'rounded-bl-sm border border-[#E2E8F0] bg-white text-[#0E2239] dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-100'
                    }`}
                  >
                    {msg.body}
                  </div>
                  <span className="mt-1 px-1 text-[10px] text-slate-400">
                    {isAdminSide ? `${msg.sender.name} (Admin)` : msg.sender.name} ·{' '}
                    {formatMessageTime(msg.createdAt)}
                  </span>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Notice / Error */}
        {notice && !error && (
          <div className="border-t border-emerald-200 bg-emerald-50 px-4 py-1.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            {notice}
          </div>
        )}
        {error && (
          <div className="border-t border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Input */}
        <form
          onSubmit={(e) => void handleSend(e)}
          className="flex items-center gap-2 border-t border-[#E2E8F0] bg-white p-3 dark:border-[#262e3d] dark:bg-[#161b26]"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={2000}
            placeholder="Message will be sent to recruiter's email..."
            className="min-h-[40px] flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-sm text-[#0E2239] outline-none focus:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-white"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#F25C19] px-4 text-xs font-semibold text-white transition hover:bg-[#d94d0e] disabled:opacity-50"
          >
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
