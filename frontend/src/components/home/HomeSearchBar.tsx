import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin, Search } from 'lucide-react';
import { CITY_SUGGESTIONS, ROLE_SUGGESTIONS } from '../../data/suggestions';
import { useMileHuntStore } from '../../store/useMileHuntStore';

export function HomeSearchBar() {
  const navigate = useNavigate();
  const setKeyword = useMileHuntStore((s) => s.setKeyword);
  const setLocation = useMileHuntStore((s) => s.setLocation);
  const setActiveFilter = useMileHuntStore((s) => s.setActiveFilter);
  const savedOnly = useMileHuntStore((s) => s.savedOnly);
  const toggleSavedOnly = useMileHuntStore((s) => s.toggleSavedOnly);

  const [roleQuery, setRoleQuery] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [showRoleDrop, setShowRoleDrop] = useState(false);
  const [showCityDrop, setShowCityDrop] = useState(false);

  const filteredRoles = ROLE_SUGGESTIONS.filter((item) =>
    item.toLowerCase().includes(roleQuery.trim().toLowerCase())
  );
  const filteredCities = CITY_SUGGESTIONS.filter((item) =>
    item.toLowerCase().includes(cityQuery.trim().toLowerCase())
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setKeyword(roleQuery.trim());
    setLocation(cityQuery.trim());
    setActiveFilter('All');
    if (savedOnly) toggleSavedOnly();
    navigate('/jobs');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mh-card mx-auto mt-8 flex w-full max-w-3xl flex-col gap-2.5 rounded-3xl p-2.5 transition focus-within:border-[#0E2239]/40 focus-within:ring-4 focus-within:ring-[#DCE8F2] md:flex-row md:items-center md:gap-0 md:rounded-full md:p-2"
    >
      {/* Role Input */}
      <div className="relative flex-1">
        <label className="flex min-h-[46px] items-center gap-3 rounded-2xl px-3 md:rounded-none md:pl-5 md:pr-4">
          <Search className="h-5 w-5 shrink-0 text-[#F25C19]" />
          <input
            type="text"
            autoComplete="off"
            value={roleQuery}
            onFocus={() => setShowRoleDrop(true)}
            onBlur={() => setTimeout(() => setShowRoleDrop(false), 160)}
            onChange={(e) => {
              setRoleQuery(e.target.value);
              setShowRoleDrop(true);
            }}
            placeholder="Job title, keywords, or skill"
            className="w-full bg-transparent text-sm font-medium text-[#0E2239] placeholder:font-normal placeholder:text-slate-400 focus:outline-none sm:text-base"
          />
        </label>

        {showRoleDrop && filteredRoles.length > 0 && (
          <div className="absolute right-0 left-0 z-30 mt-2 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white py-1.5 text-left shadow-xl">
            {filteredRoles.map((item) => (
              <button
                key={item}
                type="button"
                onMouseDown={() => {
                  setRoleQuery(item);
                  setShowRoleDrop(false);
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#0E2239] hover:bg-[#F8FAFC] hover:text-[#F25C19]"
              >
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <span>{item}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="h-px w-full bg-[#E2E8F0] md:h-7 md:w-px md:shrink-0" />

      {/* City Input */}
      <div className="relative flex-1">
        <label className="flex min-h-[46px] items-center gap-3 rounded-2xl px-3 md:rounded-none md:px-4">
          <MapPin className="h-5 w-5 shrink-0 text-[#0E2239]" />
          <input
            type="text"
            autoComplete="off"
            value={cityQuery}
            onFocus={() => setShowCityDrop(true)}
            onBlur={() => setTimeout(() => setShowCityDrop(false), 160)}
            onChange={(e) => {
              setCityQuery(e.target.value);
              setShowCityDrop(true);
            }}
            placeholder="City, state, or Remote"
            className="w-full bg-transparent text-sm font-medium text-[#0E2239] placeholder:font-normal placeholder:text-slate-400 focus:outline-none sm:text-base"
          />
        </label>

        {showCityDrop && filteredCities.length > 0 && (
          <div className="absolute right-0 left-0 z-30 mt-2 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white py-1.5 text-left shadow-xl">
            {filteredCities.map((item) => (
              <button
                key={item}
                type="button"
                onMouseDown={() => {
                  setCityQuery(item);
                  setShowCityDrop(false);
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#0E2239] hover:bg-[#F8FAFC] hover:text-[#F25C19]"
              >
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                <span>{item}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="submit"
        className="btn-orange font-nav group flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-2.5 text-sm font-semibold shadow-md shadow-[#F25C19]/25 transition active:scale-[0.98] md:w-auto md:shrink-0 md:rounded-full md:px-7 sm:text-base"
      >
        <span>Search Jobs</span>
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </button>
    </form>
  );
}
