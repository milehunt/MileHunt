import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { Logo } from '../common/Logo';

interface AuthLayoutProps {
  children: ReactNode;
  badgeText?: string;
  panelTitle?: string;
  panelSubtitle?: string;
  compact?: boolean;
}

export function AuthLayout({
  children,
  badgeText = 'Verified India Hiring',
  panelTitle = 'Your direct pass to verified hiring groups.',
  panelSubtitle = 'Skip the black hole of job boards. Connect directly with hiring managers across Mumbai, Bengaluru, Pune, Hyderabad, and Remote India.',
  compact = false,
}: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F8FAFC]">
      {/* Minimal Auth Header */}
      <header className="w-full border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between px-4 py-3.5 sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center transition hover:opacity-90 focus:outline-none"
          >
            <Logo />
          </Link>

          <Link
            to="/"
            className="font-nav inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-medium text-[#0E2239] transition hover:border-[#0E2239]/30 hover:bg-white sm:text-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#F25C19]" />
            <span>Back to Home</span>
          </Link>
        </div>
      </header>

      {/* Split-Screen Content */}
      <main
        className={`mx-auto grid w-full max-w-[1200px] flex-1 grid-cols-1 items-center px-4 sm:px-8 lg:grid-cols-12 ${
          compact
            ? 'gap-5 py-5 lg:gap-8 lg:py-7'
            : 'gap-8 py-8 lg:gap-12 lg:py-12'
        }`}
      >
        {/* Left Branded Visual Panel (Desktop) */}
        <section
          className={`relative hidden overflow-hidden rounded-3xl bg-[#0E2239] text-white shadow-xl lg:col-span-6 lg:flex lg:flex-col lg:justify-between ${
            compact ? 'p-8 lg:min-h-[520px]' : 'p-10 lg:min-h-[600px]'
          }`}
        >
          {/* Subtle Geometric Corner Accents */}
          <svg
            className="pointer-events-none absolute -top-8 -right-8 h-64 w-64 opacity-20"
            viewBox="0 0 260 260"
            fill="none"
            aria-hidden="true"
          >
            <polygon points="80,0 260,0 260,180" fill="#DCE8F2" />
            <polygon points="150,0 260,0 260,110" fill="#F25C19" />
          </svg>

          <div className="relative z-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F25C19]/20 px-3 py-1 text-xs font-semibold text-[#FF6B1A]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{badgeText}</span>
            </div>

            <h2 className="mt-4 font-display text-3xl leading-tight font-extrabold tracking-tight text-white">
              {panelTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#DCE8F2]/85">
              {panelSubtitle}
            </p>
          </div>

          {/* Highlights List */}
          <div className="relative z-10 mt-8 space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#13294B]/70 p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#F25C19]" />
              <div>
                <p className="font-display text-sm font-bold text-white">
                  100% Verified Hiring Groups
                </p>
                <p className="mt-0.5 text-xs text-[#DCE8F2]/75">
                  Every company and recruiter post is screened before going live.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#13294B]/70 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="font-display text-sm font-bold text-white">
                  Real-Time Match &amp; Salary Insights
                </p>
                <p className="mt-0.5 text-xs text-[#DCE8F2]/75">
                  Review role details and estimated monthly in-hand pay before you apply.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Form Card */}
        <section
          className={`mx-auto w-full max-w-md animate-fade-up lg:col-span-6 ${
            compact ? 'lg:max-w-md' : 'lg:max-w-lg'
          }`}
        >
          {children}
        </section>
      </main>
    </div>
  );
}
