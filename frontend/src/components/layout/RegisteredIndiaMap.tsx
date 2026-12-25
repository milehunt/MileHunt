import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import { INDIA_STATE_PATHS, INDIA_VIEWBOX } from './indiaStatePaths';

interface StateMemberCount { state: string; members: number }

export function RegisteredIndiaMap() {
  const user = useMileHuntStore((s) => s.user);
  const isAdmin = user?.role === 'admin';
  const [stateCounts, setStateCounts] = useState<StateMemberCount[]>([]);

  useEffect(() => {
    let active = true;
    void api.get<{ items: StateMemberCount[] }>('/api/stats/community-map')
      .then(({ items }) => { if (active) setStateCounts(items); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const countByState = useMemo(() => new Map(stateCounts.map((item) => [item.state, item.members])), [stateCounts]);
  const representedStates = stateCounts.filter((item) => item.members > 0).length;
  const registeredMembers = stateCounts.reduce((sum, item) => sum + item.members, 0);
  const representedNames = stateCounts.filter((item) => item.members > 0).sort((a, b) => a.state.localeCompare(b.state));

  return (
    <section className="mb-12 w-full overflow-hidden rounded-3xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 sm:p-7 lg:p-9" aria-labelledby="community-map-heading">
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(240px,0.85fr)] md:gap-10">
        <div className="min-w-0">
          <p className="text-[11px] font-bold tracking-[0.18em] text-[#F25C19] uppercase">Our community</p>
          <h2 id="community-map-heading" className="mt-2 font-display text-xl font-extrabold text-[#0F172A] sm:text-2xl">MileHunt across India</h2>
          <p className="mt-1 text-sm text-slate-500">Registered candidates and recruiters by state or union territory.</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-slate-600">
            <span><strong className="text-[#0F172A]">{representedStates}</strong> states / UTs represented</span>
            <span><strong className="text-[#0F172A]">{registeredMembers.toLocaleString('en-IN')}</strong> members</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />Members registered</span>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[620px] md:justify-self-end">
          <svg viewBox={INDIA_VIEWBOX} role="img" aria-label={`India map. ${representedStates} states and union territories have registered members.`} className="h-auto max-h-[390px] w-full drop-shadow-sm">
            {INDIA_STATE_PATHS.map(({ name, path }) => {
              const members = countByState.get(name) ?? 0;
              return <path key={name} d={path} fill={members ? '#2563EB' : '#CBD5E1'} stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" fillRule="evenodd" vectorEffect="non-scaling-stroke" className="transition-colors duration-300">
                <title>{`${name}: ${members} registered ${members === 1 ? 'member' : 'members'}`}</title>
              </path>;
            })}
          </svg>
          <p className="mt-1 text-center text-[10px] text-slate-400">State boundaries: <a href="https://www.geoboundaries.org/" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-slate-600">geoBoundaries</a> · DataMeet India (CC BY 2.5 IN)</p>
        </div>
      </div>
      {isAdmin && representedNames.length > 0 && <div className="mt-5 border-t border-[#E2E8F0] pt-4">
        <h3 className="text-xs font-bold text-[#0F172A]">States represented in the MileHunt community</h3>
        <ul className="mt-2 grid grid-cols-2 gap-x-5 gap-y-1.5 text-xs text-slate-600 sm:grid-cols-3 lg:grid-cols-4">
          {representedNames.map((item) => <li key={item.state} className="flex min-w-0 items-center justify-between gap-2"><span className="truncate">{item.state}</span><span className="shrink-0 font-semibold text-blue-700">{item.members}</span></li>)}
        </ul>
      </div>}
    </section>
  );
}
