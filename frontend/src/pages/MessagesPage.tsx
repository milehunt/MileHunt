import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Clock,
  Loader2,
  Lock,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { MemberProfileModal } from '../components/modals/MemberProfileModal';
import { api, ApiError, resolveApiUrl } from '../lib/api';
import { canUseChat, useMileHuntStore } from '../store/useMileHuntStore';
import {
  getContactWarningMessage,
  stripContactInfo,
} from '../utils/contactFilter';
import type {
  ChatConversationResponse,
  ChatMessage,
  ChatPerson,
  ConnectionRelationStatus,
  UserRole,
} from '../types';

const POLL_INTERVAL_MS = 5000;
const MAX_MESSAGE_LENGTH = 1000;

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function getRoleLabel(role: UserRole) {
  if (role === 'admin') return 'Admin';
  if (role === 'recruiter') return 'Recruiter';
  return 'Seeker';
}

function getRoleBadgeClasses(role: UserRole) {
  if (role === 'admin') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30';
  }
  if (role === 'recruiter') {
    return 'bg-[#F25C19]/10 text-[#F25C19] border-[#F25C19]/25 dark:bg-[#F25C19]/15 dark:text-[#FF8A50] dark:border-[#F25C19]/30';
  }
  return 'bg-[#DCE8F2]/60 text-[#0E2239] border-[#CBD5E1] dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';
}

function formatMessageTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatLastSeenTime(iso: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return formatMessageTime(iso);
  }
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

interface PersonAvatarProps {
  person: {
    name: string;
    photoUrl: string;
    isOnline: boolean;
  };
  size?: 'sm' | 'md';
}

function PersonAvatar({ person, size = 'md' }: PersonAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const resolved = person.photoUrl ? resolveApiUrl(person.photoUrl) : '';
  const showPhoto = Boolean(resolved && failedUrl !== resolved);
  const dim = size === 'sm' ? 'h-9 w-9 text-xs' : 'h-11 w-11 text-sm';

  return (
    <div className="relative shrink-0">
      {showPhoto ? (
        <img
          src={resolved}
          alt={person.name}
          onError={() => setFailedUrl(resolved)}
          className={`${dim} rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700`}
        />
      ) : (
        <div
          className={`${dim} flex items-center justify-center rounded-full bg-[#0E2239] font-display font-extrabold text-white dark:bg-[#F25C19]`}
        >
          {getInitials(person.name)}
        </div>
      )}
      <span
        title={person.isOnline ? 'Online recently' : 'Active profile'}
        className={`absolute right-0 bottom-0 block h-3 w-3 rounded-full ring-2 ring-white dark:ring-[#161b26] ${
          person.isOnline
            ? 'bg-emerald-500'
            : 'bg-slate-300 dark:bg-slate-600'
        }`}
      />
    </div>
  );
}

export function MessagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useMileHuntStore((s) => s.user);
  const selectedPlan = useMileHuntStore((s) => s.selectedPlan);
  const currentPlan = useMileHuntStore((s) => s.currentPlan);
  const openChatPaywall = useMileHuntStore((s) => s.openChatPaywall);
  const canChat = canUseChat(user, selectedPlan, currentPlan);
  const showToast = useMileHuntStore((s) => s.showToast);
  const chatPeople = useMileHuntStore((s) => s.chatPeople);
  const chatLiveCount = useMileHuntStore((s) => s.chatLiveCount);
  const chatUnreadCount = useMileHuntStore((s) => s.chatUnreadCount);
  const chatPeopleLoading = useMileHuntStore((s) => s.chatPeopleLoading);
  const chatPeopleError = useMileHuntStore((s) => s.chatPeopleError);
  const fetchChatPeople = useMileHuntStore((s) => s.fetchChatPeople);

  const initialPeerParam = searchParams.get('peer');
  const initialPeerId =
    initialPeerParam && initialPeerParam !== user?.id ? initialPeerParam : null;
  const initialPeerRef = useRef<string | null>(initialPeerId);

  const [query, setQuery] = useState('');
  const [listTab, setListTab] = useState<'all' | 'requests'>('all');
  const [profileModalMemberId, setProfileModalMemberId] = useState<string | null>(
    null
  );
  const [connBusyId, setConnBusyId] = useState<string | null>(null);
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(
    initialPeerId
  );
  const [peerInfo, setPeerInfo] = useState<ChatConversationResponse['peer'] | null>(
    null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [convLoading, setConvLoading] = useState(Boolean(initialPeerId));
  const [convError, setConvError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [contactWarning, setContactWarning] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef(0);
  const convReqSeqRef = useRef(0);
  const warningTimerRef = useRef<number | null>(null);

  const triggerContactWarning = useCallback(
    (
      removedPhone: boolean,
      removedEmail: boolean,
      removedNumberWord = false,
      removedRestrictedWord = false
    ) => {
      setContactWarning(
        getContactWarningMessage(
          removedPhone,
          removedEmail,
          removedNumberWord,
          removedRestrictedWord
        )
      );
      if (warningTimerRef.current !== null) {
        window.clearTimeout(warningTimerRef.current);
      }
      warningTimerRef.current = window.setTimeout(() => {
        setContactWarning(null);
        warningTimerRef.current = null;
      }, 5000);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (warningTimerRef.current !== null) {
        window.clearTimeout(warningTimerRef.current);
      }
    };
  }, []);

  const liveCountDisplay = chatLiveCount ?? chatPeople.filter((p) => p.isLiveProfile).length;

  const pendingIncomingCount = useMemo(
    () => chatPeople.filter((p) => p.connectionStatus === 'pending_received').length,
    [chatPeople]
  );

  const filteredPeople = useMemo(() => {
    const base =
      listTab === 'requests'
        ? chatPeople.filter((p) => p.connectionStatus === 'pending_received')
        : chatPeople;
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return base;
    return base.filter((p) => {
      return (
        p.name.toLowerCase().includes(trimmed) ||
        p.city.toLowerCase().includes(trimmed) ||
        p.headline.toLowerCase().includes(trimmed) ||
        getRoleLabel(p.role).toLowerCase().includes(trimmed)
      );
    });
  }, [chatPeople, listTab, query]);

  const loadConversation = useCallback(
    async (peerId: string, silent = false) => {
      const reqId = ++convReqSeqRef.current;
      try {
        const data = await api.get<ChatConversationResponse>(
          `/api/chat/conversations/${encodeURIComponent(peerId)}`
        );
        if (reqId !== convReqSeqRef.current) return;
        setPeerInfo(data.peer);
        setMessages(data.messages);
        setConvError(null);
        setConvLoading(false);
        void fetchChatPeople({ silent: true });
      } catch (err) {
        if (reqId !== convReqSeqRef.current) return;
        if (!silent) {
          setConvLoading(false);
          setConvError(
            err instanceof ApiError
              ? err.message
              : 'Could not load this conversation.'
          );
        }
      }
    },
    [fetchChatPeople]
  );

  const openAndFetchConversation = useCallback(
    (peerId: string) => {
      setConvLoading(true);
      setConvError(null);
      void loadConversation(peerId);
    },
    [loadConversation]
  );

  // Initial load of live people (+ deep-linked ?peer= thread if opened from Active Profiles modal)
  useEffect(() => {
    void fetchChatPeople();
    if (initialPeerRef.current) {
      const peerId = initialPeerRef.current;
      initialPeerRef.current = null;
      void loadConversation(peerId);
    }
  }, [fetchChatPeople, loadConversation]);

  // Gentle auto-refresh for live list & active thread while tab is visible
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void fetchChatPeople({ silent: true });
      if (selectedPeerId) {
        void loadConversation(selectedPeerId, true);
      }
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [fetchChatPeople, loadConversation, selectedPeerId]);

  // Auto-scroll when new messages arrive
  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length]);

  const handleOpenChat = (person: ChatPerson) => {
    if (person.isSelf) return;
    setSelectedPeerId(person.id);
    setSearchParams({ peer: person.id }, { replace: true });
    setPeerInfo(null);
    setMessages([]);
    setConvLoading(true);
    setConvError(null);
    prevMsgCountRef.current = 0;
    setDraft('');
    void loadConversation(person.id);
  };

  const handleCloseChat = () => {
    convReqSeqRef.current += 1;
    setSelectedPeerId(null);
    setSearchParams({}, { replace: true });
    setPeerInfo(null);
    setMessages([]);
    setConvLoading(false);
    setConvError(null);
    prevMsgCountRef.current = 0;
  };

  const handleSendConnectionRequest = async (peerId: string, name: string) => {
    if (connBusyId) return;
    setConnBusyId(peerId);
    try {
      const res = await api.post<{
        connectionId: string;
        connectionStatus: ConnectionRelationStatus;
      }>(`/api/chat/connections/${encodeURIComponent(peerId)}/request`);
      if (selectedPeerId === peerId) {
        setPeerInfo((prev) =>
          prev
            ? {
                ...prev,
                connectionStatus: res.connectionStatus,
                connectionId: res.connectionId,
              }
            : prev
        );
      }
      showToast(
        res.connectionStatus === 'accepted'
          ? `Connected with ${name}!`
          : `Connection request sent to ${name}`,
        'success'
      );
      void fetchChatPeople({ silent: true });
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : 'Could not send connection request.',
        'error'
      );
    } finally {
      setConnBusyId(null);
    }
  };

  const handleRespondConnection = async (
    connectionId: string,
    peerId: string,
    name: string,
    action: 'accept' | 'reject'
  ) => {
    if (connBusyId) return;
    setConnBusyId(peerId);
    try {
      const res = await api.post<{
        connectionId: string;
        connectionStatus: ConnectionRelationStatus;
      }>(
        `/api/chat/connections/${encodeURIComponent(connectionId)}/respond`,
        { action }
      );
      if (selectedPeerId === peerId) {
        setPeerInfo((prev) =>
          prev
            ? {
                ...prev,
                connectionStatus: res.connectionStatus,
                connectionId: res.connectionId,
              }
            : prev
        );
      }
      showToast(
        action === 'accept'
          ? `Connected with ${name}! You can now chat.`
          : 'Connection request declined',
        'success'
      );
      void fetchChatPeople({ silent: true });
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Could not update request.',
        'error'
      );
    } finally {
      setConnBusyId(null);
    }
  };

  const handleDraftChange = (raw: string) => {
    const filtered = stripContactInfo(raw);
    if (filtered.changed) {
      setDraft(filtered.sanitized);
      triggerContactWarning(
        filtered.removedPhone,
        filtered.removedEmail,
        filtered.removedNumberWord,
        filtered.removedRestrictedWord
      );
      return;
    }
    setDraft(raw);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canChat) {
      openChatPaywall();
      return;
    }
    if (!selectedPeerId || sending) return;
    const filtered = stripContactInfo(draft);
    if (filtered.changed) {
      triggerContactWarning(
        filtered.removedPhone,
        filtered.removedEmail,
        filtered.removedNumberWord,
        filtered.removedRestrictedWord
      );
    }
    const text = filtered.sanitized.trim();
    if (!text) {
      if (filtered.changed) setDraft('');
      return;
    }

    setSending(true);
    try {
      const res = await api.post<{
        message: ChatMessage;
        redacted?: boolean;
        removedPhone?: boolean;
        removedEmail?: boolean;
        removedNumberWord?: boolean;
        removedRestrictedWord?: boolean;
      }>(
        `/api/chat/conversations/${encodeURIComponent(selectedPeerId)}/messages`,
        { body: text }
      );
      setMessages((prev) => [...prev, res.message]);
      setDraft('');
      if (res.redacted) {
        triggerContactWarning(
          Boolean(res.removedPhone),
          Boolean(res.removedEmail),
          Boolean(res.removedNumberWord),
          Boolean(res.removedRestrictedWord)
        );
      }
      void fetchChatPeople({ silent: true });
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : 'Could not send message. Please try again.',
        'error'
      );
    } finally {
      setSending(false);
    }
  };

  const activePersonSummary = chatPeople.find((p) => p.id === selectedPeerId);
  const displayPeer = peerInfo ?? (activePersonSummary
    ? {
        id: activePersonSummary.id,
        name: activePersonSummary.name,
        role: activePersonSummary.role,
        city: activePersonSummary.city,
        headline: activePersonSummary.headline,
        photoUrl: activePersonSummary.photoUrl,
        verified: activePersonSummary.verified,
        isOnline: activePersonSummary.isOnline,
        connectionStatus: activePersonSummary.connectionStatus ?? 'none',
        connectionId: activePersonSummary.connectionId ?? null,
        connectionsCount: activePersonSummary.connectionsCount ?? 0,
      }
    : null);
  const peerConnectionStatus: ConnectionRelationStatus =
    peerInfo?.connectionStatus ??
    activePersonSummary?.connectionStatus ??
    'none';
  const peerConnectionId =
    peerInfo?.connectionId ?? activePersonSummary?.connectionId ?? null;
  const isConnectedToPeer = peerConnectionStatus === 'accepted';

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-4 pb-6 sm:px-6 md:min-h-0 md:overflow-hidden md:py-5 animate-fade-up">
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-2xl font-extrabold text-[#0E2239] sm:text-3xl">
                Chat
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                {liveCountDisplay} live
              </span>
              {chatUnreadCount > 0 && (
                <span className="rounded-full bg-[#F25C19] px-2 py-0.5 text-[11px] font-bold text-white">
                  {chatUnreadCount} unread
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              Connect directly with live members on MileHunt
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            void fetchChatPeople();
            if (selectedPeerId) openAndFetchConversation(selectedPeerId);
          }}
          disabled={chatPeopleLoading}
          className="font-nav inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0E2239] transition hover:border-[#F25C19] disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${chatPeopleLoading ? 'animate-spin' : ''}`}
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Split Layout: Live People List (left) + Active Conversation (right) */}
      <div className="mt-4 grid gap-4 md:mt-5 md:min-h-0 md:flex-1 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        {/* People List Panel */}
        <section
          aria-label="Live people"
          className={`mh-card h-[calc(100dvh-250px)] min-h-[340px] max-h-[620px] flex-col overflow-hidden rounded-3xl md:h-full md:min-h-0 md:max-h-none ${
            selectedPeerId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="shrink-0 space-y-2.5 border-b border-[#E2E8F0] bg-white p-3.5 dark:border-[#262e3d] dark:bg-[#161b26]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search live people..."
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3 pl-9 text-sm text-[#0E2239] placeholder:text-slate-400 focus:border-[#F25C19] focus:bg-white focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
              />
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setListTab('all')}
                className={`flex-1 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                  listTab === 'all'
                    ? 'bg-[#0E2239] text-white dark:bg-[#F25C19]'
                    : 'bg-[#F8FAFC] text-slate-600 hover:bg-[#E2E8F0]/60 dark:bg-[#0f141c] dark:text-slate-300'
                }`}
              >
                All ({chatPeople.length})
              </button>
              <button
                type="button"
                onClick={() => setListTab('requests')}
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  listTab === 'requests'
                    ? 'bg-[#0E2239] text-white dark:bg-[#F25C19]'
                    : 'bg-[#F8FAFC] text-slate-600 hover:bg-[#E2E8F0]/60 dark:bg-[#0f141c] dark:text-slate-300'
                }`}
              >
                <span>Requests</span>
                {pendingIncomingCount > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F25C19] px-1 text-[10px] font-bold text-white">
                    {pendingIncomingCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
            {chatPeopleLoading && chatPeople.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-[#F25C19]" />
                <p className="text-xs font-medium text-slate-500">
                  Loading live people...
                </p>
              </div>
            ) : chatPeopleError && chatPeople.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {chatPeopleError}
                </p>
                <button
                  type="button"
                  onClick={() => void fetchChatPeople()}
                  className="cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-semibold text-[#0E2239]"
                >
                  Try again
                </button>
              </div>
            ) : filteredPeople.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
                <Users className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                <p className="text-sm font-bold text-[#0E2239]">
                  {query.trim() ? 'No matches found' : 'No live people yet'}
                </p>
                <p className="text-xs text-slate-500">
                  {query.trim()
                    ? 'Try a different name, city, or role.'
                    : 'Verified members who join MileHunt will appear here.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-1.5">
                {filteredPeople.map((person) => {
                  const isSelected = selectedPeerId === person.id;
                  const relStatus = person.connectionStatus ?? 'none';
                  const isBusy = connBusyId === person.id;
                  return (
                    <li
                      key={person.id}
                      className={`flex items-center justify-between gap-2.5 rounded-2xl border p-3 transition ${
                        isSelected
                          ? 'border-[#F25C19]/40 bg-[#F25C19]/5 dark:border-[#F25C19]/40 dark:bg-[#F25C19]/10'
                          : 'border-transparent hover:border-[#E2E8F0] hover:bg-[#F8FAFC] dark:hover:border-[#262e3d] dark:hover:bg-[#1b2230]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setProfileModalMemberId(person.id)}
                        aria-label={`View ${person.name}'s profile`}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                      >
                        <PersonAvatar person={person} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-[#0E2239] hover:text-[#F25C19] dark:text-slate-100">
                              {person.name}
                            </p>
                            {person.verified && (
                              <BadgeCheck
                                className="h-3.5 w-3.5 shrink-0 text-emerald-500"
                                aria-label="Verified"
                              />
                            )}
                            {person.unreadCount > 0 && (
                              <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#F25C19] px-1 text-[10px] font-bold text-white">
                                {person.unreadCount}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getRoleBadgeClasses(
                                person.role
                              )}`}
                            >
                              {getRoleLabel(person.role)}
                            </span>
                            <span className="truncate text-[11px] text-slate-500">
                              {person.city || 'India'}
                            </span>
                          </div>
                          {person.lastMessage ? (
                            <p className="mt-1 truncate text-[11px] text-slate-500">
                              {person.lastMessageFromMe ? 'You: ' : ''}
                              {person.lastMessage}
                              {person.lastMessageAt
                                ? ` · ${formatLastSeenTime(person.lastMessageAt)}`
                                : ''}
                            </p>
                          ) : (
                            <p className="mt-1 truncate text-[11px] text-slate-500">
                              {person.connectionsCount ?? 0}{' '}
                              {(person.connectionsCount ?? 0) === 1
                                ? 'connection'
                                : 'connections'}
                              {person.headline ? ` · ${person.headline}` : ''}
                            </p>
                          )}
                        </div>
                      </button>

                      {person.isSelf ? (
                        <span className="shrink-0 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:border-[#262e3d] dark:bg-slate-800 dark:text-slate-300">
                          You
                        </span>
                      ) : relStatus === 'accepted' ? (
                        <button
                          type="button"
                          onClick={() => handleOpenChat(person)}
                          className="btn-orange font-nav inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-xs transition active:scale-[0.97]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Chat</span>
                        </button>
                      ) : relStatus === 'pending_received' && person.connectionId ? (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleRespondConnection(
                                person.connectionId!,
                                person.id,
                                person.name,
                                'accept'
                              )
                            }
                            aria-label={`Accept ${person.name}`}
                            className="btn-orange inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full shadow-xs disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleRespondConnection(
                                person.connectionId!,
                                person.id,
                                person.name,
                                'reject'
                              )
                            }
                            aria-label={`Decline ${person.name}`}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-slate-500 hover:border-rose-300 hover:text-rose-600 disabled:opacity-60 dark:border-[#262e3d] dark:bg-[#0f141c]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : relStatus === 'pending_sent' ? (
                        <button
                          type="button"
                          onClick={() => setProfileModalMemberId(person.id)}
                          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                        >
                          <Clock className="h-3 w-3" />
                          <span>Pending</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleSendConnectionRequest(person.id, person.name)
                          }
                          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#F25C19] bg-[#F25C19]/10 px-3 py-1.5 text-xs font-semibold text-[#F25C19] transition hover:bg-[#F25C19] hover:text-white disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <UserPlus className="h-3.5 w-3.5" />
                          )}
                          <span>Connect</span>
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Conversation Panel */}
        <section
          aria-label="Conversation"
          className={`mh-card h-[calc(100dvh-250px)] min-h-[380px] max-h-[640px] flex-col overflow-hidden rounded-3xl md:h-full md:min-h-0 md:max-h-none ${
            selectedPeerId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!selectedPeerId || !displayPeer ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#DCE8F2]/60 text-[#0E2239] dark:bg-slate-800 dark:text-[#F25C19]">
                <MessageCircle className="h-8 w-8" />
              </div>
              <h2 className="mt-4 font-display text-lg font-extrabold text-[#0E2239]">
                Select someone to chat
              </h2>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500 sm:text-sm">
                Tap the <strong>Chat</strong> button next to any live member to
                start a real-time direct conversation.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex shrink-0 items-center gap-3 border-b border-[#E2E8F0] px-4 py-3 dark:border-[#262e3d]">
                <button
                  type="button"
                  onClick={handleCloseChat}
                  aria-label="Back to people list"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#0E2239] md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setProfileModalMemberId(displayPeer.id)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                >
                  <PersonAvatar person={displayPeer} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h2 className="truncate font-display text-sm font-extrabold text-[#0E2239] hover:text-[#F25C19] sm:text-base dark:text-slate-100">
                        {displayPeer.name}
                      </h2>
                      {displayPeer.verified && (
                        <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-500" />
                      )}
                    </div>
                    <p className="truncate text-[11px] text-slate-500">
                      {displayPeer.isOnline ? (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          Online
                        </span>
                      ) : (
                        'Active profile'
                      )}
                      {' · '}
                      {getRoleLabel(displayPeer.role)}
                      {displayPeer.city ? ` · ${displayPeer.city}` : ''}
                    </p>
                  </div>
                </button>
              </div>

              {/* Read-only banner for unpaid accounts */}
              {!canChat && (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    Read-only mode — Upgrade your plan to send messages.
                  </span>
                  <button
                    type="button"
                    onClick={openChatPaywall}
                    className="cursor-pointer rounded-full bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 px-3 py-1 text-[11px] font-bold text-slate-950 shadow-xs transition hover:brightness-105"
                  >
                    Subscribe Now
                  </button>
                </div>
              )}

              {/* Messages List */}
              <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain bg-[#F8FAFC]/60 px-4 py-4 dark:bg-[#0f141c]/60">
                {convLoading ? (
                  <div className="flex h-full items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-[#F25C19]" />
                  </div>
                ) : convError ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3 py-12 text-center">
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      {convError}
                    </p>
                    <button
                      type="button"
                      onClick={() => openAndFetchConversation(selectedPeerId)}
                      className="cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-semibold text-[#0E2239]"
                    >
                      Retry
                    </button>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 py-12 text-center">
                    <MessageCircle className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                    <p className="text-sm font-bold text-[#0E2239]">
                      Say hello to {displayPeer.name}
                    </p>
                    <p className="max-w-xs text-xs text-slate-500">
                      Your messages are private and stored securely.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === user?.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-xs sm:max-w-[75%] ${
                            isMine
                              ? 'rounded-br-md bg-[#0E2239] text-white dark:bg-[#F25C19]'
                              : 'rounded-bl-md border border-[#E2E8F0] bg-white text-[#0E2239] dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-100'
                          }`}
                        >
                          <p className="break-words whitespace-pre-wrap">
                            {msg.body}
                          </p>
                          <p
                            className={`mt-1 text-right text-[10px] ${
                              isMine
                                ? 'text-white/70'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {formatMessageTime(msg.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              {/* Composer / Connection Gate */}
              <div className="shrink-0 border-t border-[#E2E8F0] bg-white p-3 dark:border-[#262e3d] dark:bg-[#161b26]">
                {!isConnectedToPeer ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 dark:border-[#262e3d] dark:bg-[#0f141c]">
                    {peerConnectionStatus === 'pending_received' && peerConnectionId ? (
                      <>
                        <p className="text-xs font-medium text-[#0E2239] dark:text-slate-200">
                          {displayPeer.name} sent you a connection request. Accept
                          to start chatting.
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={connBusyId === displayPeer.id}
                            onClick={() =>
                              void handleRespondConnection(
                                peerConnectionId,
                                displayPeer.id,
                                displayPeer.name,
                                'accept'
                              )
                            }
                            className="btn-orange inline-flex cursor-pointer items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Accept
                          </button>
                          <button
                            type="button"
                            disabled={connBusyId === displayPeer.id}
                            onClick={() =>
                              void handleRespondConnection(
                                peerConnectionId,
                                displayPeer.id,
                                displayPeer.name,
                                'reject'
                              )
                            }
                            className="cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-300"
                          >
                            Decline
                          </button>
                        </div>
                      </>
                    ) : peerConnectionStatus === 'pending_sent' ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          Connection request sent — you can chat once they accept.
                        </span>
                        <button
                          type="button"
                          onClick={() => setProfileModalMemberId(displayPeer.id)}
                          className="cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-semibold text-[#0E2239] dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-200"
                        >
                          View Profile
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          Send a connection request first to chat with{' '}
                          <strong className="text-[#0E2239] dark:text-slate-100">
                            {displayPeer.name}
                          </strong>
                          .
                        </span>
                        <button
                          type="button"
                          disabled={connBusyId === displayPeer.id}
                          onClick={() =>
                            void handleSendConnectionRequest(
                              displayPeer.id,
                              displayPeer.name
                            )
                          }
                          className="btn-orange inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold disabled:opacity-60"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Send Request
                        </button>
                      </>
                    )}
                  </div>
                ) : !canChat ? (
                  <button
                    type="button"
                    onClick={openChatPaywall}
                    aria-label="Subscribe to send a message"
                    className="flex w-full cursor-pointer items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-left transition hover:border-amber-400 dark:border-amber-500/30 dark:bg-[#0f141c]"
                  >
                    <Lock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span className="flex-1 truncate text-sm text-slate-500 dark:text-slate-400">
                      Subscribe to send a message...
                    </span>
                    <span className="inline-flex h-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 px-3 text-xs font-bold text-slate-950">
                      Subscribe
                    </span>
                  </button>
                ) : (
                  <>
                    {contactWarning && (
                      <div
                        role="alert"
                        className="mb-2 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                      >
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                        <span>{contactWarning}</span>
                      </div>
                    )}
                    <form
                      onSubmit={(e) => void handleSend(e)}
                      className="flex items-end gap-2"
                    >
                      <textarea
                        rows={1}
                        value={draft}
                        maxLength={MAX_MESSAGE_LENGTH}
                        onChange={(e) => handleDraftChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void handleSend();
                          }
                        }}
                        placeholder={`Message ${displayPeer.name}...`}
                        className="max-h-28 flex-1 resize-none rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0E2239] placeholder:text-slate-400 focus:border-[#F25C19] focus:bg-white focus:outline-none dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-100"
                      />
                      <button
                        type="submit"
                        disabled={!draft.trim() || sending}
                        aria-label="Send message"
                        className="btn-orange inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-xs transition active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {sending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                      </button>
                    </form>
                    <p className="mt-1.5 px-1 text-[10px] text-slate-400 dark:text-slate-500">
                      Mobile numbers, emails, number words, social apps, and
                      restricted words are automatically removed.
                    </p>
                  </>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      <MemberProfileModal
        memberId={profileModalMemberId}
        onClose={() => setProfileModalMemberId(null)}
        onSelectMember={(id) => setProfileModalMemberId(id)}
        onStartChat={(id) => {
          const person = chatPeople.find((p) => p.id === id);
          if (person) {
            handleOpenChat(person);
          } else {
            setSelectedPeerId(id);
            setSearchParams({ peer: id }, { replace: true });
            openAndFetchConversation(id);
          }
        }}
        onConnectionChanged={() => {
          void fetchChatPeople({ silent: true });
          if (selectedPeerId) void loadConversation(selectedPeerId, true);
        }}
      />
    </main>
  );
}
