import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Check,
  Info,
  ShieldAlert,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useNotificationsData } from '../../hooks/useNotificationsData';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import {
  type NotificationItem,
  type NotificationTone,
} from '../../utils/notifications';

function toneIcon(tone: NotificationTone) {
  if (tone === 'success') {
    return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
  }
  if (tone === 'warning') {
    return <AlertTriangle className="h-4 w-4 text-amber-500" />;
  }
  if (tone === 'danger') {
    return <ShieldAlert className="h-4 w-4 text-rose-500" />;
  }
  return <Info className="h-4 w-4 text-[#F25C19]" />;
}

function toneBadgeClass(tone: NotificationTone) {
  if (tone === 'success') {
    return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
  }
  if (tone === 'warning') {
    return 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300';
  }
  if (tone === 'danger') {
    return 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300';
  }
  return 'bg-[#DCE8F2]/80 text-[#0E2239] dark:bg-slate-800 dark:text-slate-200';
}

function NotificationList({
  items,
  seenIds,
  onSelect,
  onMarkAllRead,
  onClose,
  isAuthenticated,
}: {
  items: NotificationItem[];
  seenIds: string[];
  onSelect: (item: NotificationItem) => void;
  onMarkAllRead: () => void;
  onClose: () => void;
  isAuthenticated: boolean;
}) {
  const navigate = useNavigate();
  const fetchChatPeople = useMileHuntStore((s) => s.fetchChatPeople);
  const showToast = useMileHuntStore((s) => s.showToast);
  const [busyConnectionId, setBusyConnectionId] = useState<string | null>(null);
  const hasUnread = items.some((i) => !seenIds.includes(i.id));

  const respondToConnection = async (item: NotificationItem, action: 'accept' | 'reject') => {
    if (!item.connectionId || busyConnectionId) return;
    setBusyConnectionId(item.connectionId);
    try {
      await api.post(`/api/chat/connections/${encodeURIComponent(item.connectionId)}/respond`, { action });
      showToast(action === 'accept' ? 'Connection request accepted.' : 'Connection request declined.', 'success');
      await fetchChatPeople({ silent: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update connection request.', 'error');
    } finally {
      setBusyConnectionId(null);
    }
  };

  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-3 dark:border-[#262e3d]">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#F25C19]" />
          <h2 className="font-display text-sm font-extrabold text-[#0E2239] dark:text-slate-100">
            Status &amp; Updates
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          {hasUnread && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#F25C19] transition hover:bg-[#F25C19]/10"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark read</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="max-h-[60vh] overflow-y-auto p-2.5 sm:max-h-96">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-8 text-center dark:border-[#262e3d] dark:bg-[#1b2230]">
            <Bell className="mx-auto h-6 w-6 text-slate-400" />
            <p className="mt-2 font-display text-sm font-bold text-[#0E2239] dark:text-slate-100">
              You&apos;re all caught up
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isAuthenticated
                ? 'Application updates, moderation alerts, and platform notices will appear here.'
                : 'Log in to track your application updates and hiring alerts.'}
            </p>
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/login');
                }}
                className="btn-orange font-nav mt-4 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Log in
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            {items.map((item) => {
              const unread = !seenIds.includes(item.id);
                return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-3 transition ${
                    unread
                      ? 'border-[#F25C19]/25 bg-[#F25C19]/[0.05] hover:bg-[#F25C19]/[0.09] dark:border-[#F25C19]/30 dark:bg-[#F25C19]/10'
                      : 'border-transparent bg-transparent hover:bg-[#F8FAFC] dark:hover:bg-[#1b2230]'
                  }`}
                >
                  <button type="button" onClick={() => onSelect(item)} className="flex w-full cursor-pointer items-start gap-3 text-left">
                    <span className="mt-0.5 shrink-0">{toneIcon(item.tone)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="line-clamp-1 text-xs font-bold text-[#0E2239] dark:text-slate-100">{item.title}</span>
                        {unread && <span aria-label="Unread" className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#F25C19]" />}
                      </span>
                      <span className="mt-0.5 block line-clamp-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{item.description}</span>
                      <span className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${toneBadgeClass(item.tone)}`}>{item.meta}</span>
                    </span>
                  </button>
                  {item.connectionId && <div className="mt-2 flex justify-end gap-2 pl-7">
                    <button type="button" disabled={busyConnectionId === item.connectionId} onClick={() => void respondToConnection(item, 'reject')} className="cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 disabled:opacity-50 dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-300">Decline</button>
                    <button type="button" disabled={busyConnectionId === item.connectionId} onClick={() => void respondToConnection(item, 'accept')} className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#F25C19] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"><Check className="h-3 w-3" />Accept</button>
                  </div>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

/** Desktop dropdown popover anchored inside Navbar */
export function NotificationsDropdown() {
  const navigate = useNavigate();
  const panelRef = useRef<HTMLDivElement>(null);
  const isOpen = useMileHuntStore((s) => s.isNotificationsOpen);
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const setOpen = useMileHuntStore((s) => s.setNotificationsOpen);
  const markRead = useMileHuntStore((s) => s.markNotificationRead);
  const markAllRead = useMileHuntStore((s) => s.markAllNotificationsRead);
  const { items, seenNotificationIds } = useNotificationsData();

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        !(e.target as HTMLElement | null)?.closest('[data-notif-trigger="true"]')
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isOpen, setOpen]);

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Notifications"
      className="animate-fade-up absolute top-[calc(100%+10px)] right-0 z-50 hidden w-96 overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl md:block dark:border-[#262e3d] dark:bg-[#161b26]"
    >
      <NotificationList
        items={items}
        seenIds={seenNotificationIds}
        isAuthenticated={isAuthenticated}
        onSelect={(item) => {
          markRead(item.id);
          setOpen(false);
          navigate(item.path);
        }}
        onMarkAllRead={() => markAllRead(items.map((i) => i.id))}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}

/** Phone slide-up bottom sheet anchored directly above MobileBottomNav */
export function NotificationsSheet() {
  const navigate = useNavigate();
  const isOpen = useMileHuntStore((s) => s.isNotificationsOpen);
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const setOpen = useMileHuntStore((s) => s.setNotificationsOpen);
  const markRead = useMileHuntStore((s) => s.markNotificationRead);
  const markAllRead = useMileHuntStore((s) => s.markAllNotificationsRead);
  const { items, seenNotificationIds } = useNotificationsData();

  useEffect(() => {
    if (!isOpen) return;
    const isPhone =
      typeof window !== 'undefined' ? window.innerWidth < 768 : true;
    if (!isPhone) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="md:hidden">
      <div
        onClick={() => setOpen(false)}
        aria-hidden="true"
        className="animate-backdrop-in fixed inset-0 z-[38] bg-[#0E2239]/45 backdrop-blur-xs dark:bg-black/60"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        className="animate-sheet-up fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-[39] overflow-hidden rounded-t-3xl border-t border-x border-[#E2E8F0] bg-white shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26]"
      >
        <div className="flex justify-center pt-2.5">
          <span className="h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
        </div>
        <NotificationList
          items={items}
          seenIds={seenNotificationIds}
          isAuthenticated={isAuthenticated}
          onSelect={(item) => {
            markRead(item.id);
            setOpen(false);
            navigate(item.path);
          }}
          onMarkAllRead={() => markAllRead(items.map((i) => i.id))}
          onClose={() => setOpen(false)}
        />
      </section>
    </div>
  );
}
