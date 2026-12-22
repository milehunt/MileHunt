import { Link, useNavigate } from 'react-router-dom';
import { Globe, Mail, MessageSquare, Share2 } from 'lucide-react';
import { Logo } from '../common/Logo';
import { useMileHuntStore } from '../../store/useMileHuntStore';

export function Footer() {
  const navigate = useNavigate();
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const user = useMileHuntStore((s) => s.user);
  const setPlansModalOpen = useMileHuntStore((s) => s.setPlansModalOpen);
  const setPostJobModalOpen = useMileHuntStore((s) => s.setPostJobModalOpen);
  const showToast = useMileHuntStore((s) => s.showToast);

  const handleProtectedLink = (path: string, message: string) => {
    if (!isAuthenticated) {
      showToast(message, 'error');
      navigate('/login');
      return;
    }
    navigate(path);
  };

  const handleRecruiterAction = (openPostModal: boolean) => {
    if (!isAuthenticated || user?.role !== 'recruiter') {
      showToast('Please log in as a Recruiter to access recruiter tools', 'error');
      navigate('/login');
      return;
    }
    navigate('/recruiter');
    if (openPostModal) {
      setPostJobModalOpen(true);
    }
  };

  return (
    <footer className="mt-auto w-full border-t border-[#E2E8F0] bg-white">
      <div className="mx-auto max-w-[1380px] px-4 py-12 sm:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <Link to="/" className="inline-flex items-center transition hover:opacity-90">
              <Logo />
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-600">
              A new chapter in career hunting. Direct access to verified hiring
              groups and curated tech roles across India.
            </p>

            <div className="mt-4 flex items-center gap-2 text-xs font-medium text-[#0E2239]">
              <Mail className="h-4 w-4 text-[#F25C19]" />
              <a
                href="mailto:support@milehunt.in"
                className="hover:text-[#F25C19] hover:underline"
              >
                support@milehunt.in
              </a>
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              <a
                href="#linkedin"
                onClick={(e) => {
                  e.preventDefault();
                  showToast('MileHunt LinkedIn (Demo link)');
                }}
                aria-label="MileHunt on LinkedIn"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#0E2239] transition hover:border-[#F25C19] hover:text-[#F25C19]"
              >
                <Share2 className="h-4 w-4" />
              </a>
              <a
                href="#twitter"
                onClick={(e) => {
                  e.preventDefault();
                  showToast('MileHunt X / Twitter (Demo link)');
                }}
                aria-label="MileHunt on Twitter"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#0E2239] transition hover:border-[#F25C19] hover:text-[#F25C19]"
              >
                <MessageSquare className="h-4 w-4" />
              </a>
              <Link
                to="/about"
                aria-label="About MileHunt"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#0E2239] transition hover:border-[#F25C19] hover:text-[#F25C19]"
              >
                <Globe className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* For Candidates */}
          <div className="lg:col-span-2">
            <h3 className="font-nav text-xs font-bold tracking-wider text-[#0E2239] uppercase">
              For Candidates
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/jobs" className="transition hover:text-[#F25C19]">
                  Browse Jobs
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    handleProtectedLink(
                      '/saved',
                      'Please log in to view your saved jobs'
                    )
                  }
                  className="cursor-pointer transition hover:text-[#F25C19]"
                >
                  Saved Jobs
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    handleProtectedLink(
                      '/applications',
                      'Please log in to view your applications'
                    )
                  }
                  className="cursor-pointer transition hover:text-[#F25C19]"
                >
                  Applications
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    handleProtectedLink(
                      '/profile',
                      'Please log in to edit your profile'
                    )
                  }
                  className="cursor-pointer transition hover:text-[#F25C19]"
                >
                  Profile
                </button>
              </li>
            </ul>
          </div>

          {/* For Recruiters */}
          <div className="lg:col-span-3">
            <h3 className="font-nav text-xs font-bold tracking-wider text-[#0E2239] uppercase">
              For Recruiters
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={() => handleRecruiterAction(false)}
                  className="cursor-pointer transition hover:text-[#F25C19]"
                >
                  Recruiter Dashboard
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleRecruiterAction(true)}
                  className="cursor-pointer transition hover:text-[#F25C19]"
                >
                  Post a Job
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setPlansModalOpen(true)}
                  className="cursor-pointer transition hover:text-[#F25C19]"
                >
                  Pricing Plans
                </button>
              </li>
            </ul>
          </div>

          {/* Company & Legal */}
          <div className="lg:col-span-3">
            <h3 className="font-nav text-xs font-bold tracking-wider text-[#0E2239] uppercase">
              Company &amp; Legal
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/about" className="transition hover:text-[#F25C19]">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition hover:text-[#F25C19]">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="transition hover:text-[#F25C19]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="transition hover:text-[#F25C19]">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/refund" className="transition hover:text-[#F25C19]">
                  Refund Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© 2026 MileHunt. All rights reserved.</p>
          <p className="font-nav">
            Built for India&apos;s verified hiring communities
          </p>
        </div>
      </div>
    </footer>
  );
}
