import { Bug } from 'lucide-react';
import { useLocation } from 'react-router-dom';

interface ReportBugFabProps {
  isOpen: boolean;
  isAuthenticated: boolean;
  onOpen: () => void;
}

export function ReportBugFab({
  isOpen,
  isAuthenticated,
  onOpen,
}: ReportBugFabProps) {
  const { pathname } = useLocation();
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  if (!isAuthenticated || isOpen || isAdminRoute) return null;

  return (
    <button
      type="button"
      aria-label="Report a bug"
      title="Report a bug"
      onClick={onOpen}
      className="fixed right-4 bottom-20 z-40 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[#F25C19] text-white shadow-lg shadow-[#0E2239]/20 transition hover:scale-105 hover:bg-[#df4d12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F25C19] md:hidden"
    >
      <Bug className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
