import { ExternalLink, Megaphone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolveApiUrl } from '../../lib/api';
import { useMileHuntStore } from '../../store/useMileHuntStore';

export function AdSidebar() {
  const adBanners = useMileHuntStore((s) => s.adBanners);
  const activeAds = adBanners.filter((ad) => ad.active);

  return (
    <aside
      aria-label="Sponsored advertisements"
      className="w-full shrink-0 lg:sticky lg:top-24"
    >
      <div className="space-y-4">
        {activeAds.length === 0 ? (
          <div className="mh-card flex min-h-[250px] flex-col justify-between rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <span className="font-nav text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Sponsored / Ad Space
              </span>
              <Megaphone className="h-3.5 w-3.5 text-slate-300" />
            </div>
            <div className="my-4 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-center">
              <p className="font-display text-sm font-bold text-[#0E2239]">
                Partner With MileHunt
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Reach verified job seekers across India
              </p>
            </div>
            <p className="text-center text-[11px] font-medium text-slate-400">
              MileHunt Verified Network
            </p>
          </div>
        ) : (
          activeAds.map((ad) => {
            const isInternal =
              ad.linkUrl.startsWith('/') && !ad.linkUrl.startsWith('//');
            return (
              <div
                key={ad.id}
                className="mh-card mh-hover flex min-h-[240px] flex-col justify-between rounded-3xl p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-nav text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Sponsored
                  </span>
                  <Megaphone className="h-3.5 w-3.5 text-[#F25C19]" />
                </div>

                <div className="my-3 flex flex-1 flex-col justify-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  {ad.imageUrl && (
                    <img
                      src={resolveApiUrl(ad.imageUrl)}
                      alt={ad.title}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="mb-3 h-28 w-full rounded-xl object-cover"
                    />
                  )}
                  <p className="font-display text-sm font-extrabold text-[#0E2239]">
                    {ad.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {ad.subtitle}
                  </p>
                </div>

                {ad.linkUrl &&
                  (isInternal ? (
                    <Link
                      to={ad.linkUrl}
                      className="font-nav inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0E2239] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#13294B]"
                    >
                      <span>Learn More</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  ) : (
                    <a
                      href={ad.linkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-nav inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0E2239] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#13294B]"
                    >
                      <span>Visit Partner</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
