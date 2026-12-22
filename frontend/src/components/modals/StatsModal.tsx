import { useNavigate } from 'react-router-dom';
import { MessageCircle, X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';

export function StatsModal() {
  const navigate = useNavigate();
  const statsModalKey = useMileHuntStore((s) => s.statsModalKey);
  const closeStatsModal = useMileHuntStore((s) => s.closeStatsModal);
  const liveStats = useMileHuntStore((s) => s.liveStats);
  const liveStatsLoading = useMileHuntStore((s) => s.liveStatsLoading);
  const liveStatsError = useMileHuntStore((s) => s.liveStatsError);
  const fetchLiveStats = useMileHuntStore((s) => s.fetchLiveStats);
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const user = useMileHuntStore((s) => s.user);
  const showToast = useMileHuntStore((s) => s.showToast);

  if (!statsModalKey) return null;
  const data = liveStats?.popups[statsModalKey];
  const isLiveProfilesModal = statsModalKey === 'live-profiles';

  const handleOpenChat = (peerUserId?: string) => {
    closeStatsModal();
    if (!isAuthenticated || !user) {
      showToast('Please log in to access Chat', 'error');
      navigate('/login');
      return;
    }
    if (peerUserId && peerUserId !== user.id) {
      navigate(`/messages?peer=${encodeURIComponent(peerUserId)}`);
      return;
    }
    navigate('/messages');
  };

  return (
    <div
      onClick={closeStatsModal}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E2239]/45 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mh-card flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl animate-fade-up"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
              {data?.title ?? 'Platform Stats'}
            </h2>
            <p className="text-xs text-slate-500">
              {data?.subtitle ?? 'Live platform data'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeStatsModal}
            aria-label="Close stats modal"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
          {liveStatsLoading ? (
            <p className="py-6 text-center text-xs font-medium text-slate-500">
              Loading live records...
            </p>
          ) : liveStatsError ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
              <p className="text-xs font-semibold text-rose-700">
                {liveStatsError}
              </p>
              <button
                type="button"
                onClick={() => void fetchLiveStats()}
                className="mt-3 cursor-pointer rounded-xl border border-rose-200 bg-white px-4 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                Retry
              </button>
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
              <p className="font-display text-sm font-bold text-[#0E2239]">
                No entries yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Real records will appear here automatically as activity happens.
              </p>
            </div>
          ) : (
            data.items.map((item, idx) => {
              const isSelf = Boolean(
                isLiveProfilesModal && item.userId && user?.id === item.userId
              );
              return (
                <div
                  key={`${item.userId ?? item.primary}-${item.secondary}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#0E2239]">
                      {item.primary}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {item.secondary}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-[#DCE8F2]/80 px-2.5 py-1 text-xs font-semibold text-[#0E2239]">
                      {item.badge}
                    </span>
                    {isLiveProfilesModal &&
                      (isSelf ? (
                        <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:border-[#262e3d] dark:bg-slate-800 dark:text-slate-300">
                          You
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenChat(item.userId)}
                          className="btn-orange font-nav inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold shadow-xs transition active:scale-[0.97]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Chat</span>
                        </button>
                      ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {isLiveProfilesModal && !liveStatsLoading && !liveStatsError && (
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 dark:border-[#262e3d] dark:bg-[#161b26]">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {liveStats?.counts.liveProfiles ?? 0} live members
            </span>
            <button
              type="button"
              onClick={() => handleOpenChat()}
              className="btn-orange font-nav inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold shadow-xs transition active:scale-[0.97]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Open Live Chat</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
