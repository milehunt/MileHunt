export function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 pb-16 sm:px-8 animate-fade-up">
      <article className="mh-card space-y-6 rounded-3xl p-6 sm:p-10">
        <div>
          <span className="rounded-full bg-[#DCE8F2] px-3 py-1 text-xs font-semibold text-[#0E2239]">
            Effective: December 2026
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold text-[#0E2239]">
            Terms &amp; Conditions
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            By accessing or using MileHunt, you agree to comply with these Terms
            of Service as a candidate, recruiter, or visitor.
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            1. For Job Seekers
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Candidates must provide accurate, truthful information in their
            profile and resume. You may not misrepresent your identity, skills,
            or work history, or use automated scripts to spam applications.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            2. For Recruiters &amp; Employers
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Recruiters must post genuine, active job openings with honest
            compensation ranges and work-mode details. Charging candidates fees
            for interviews or job offers is strictly prohibited and results in
            immediate account suspension.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            3. Platform Usage &amp; Intellectual Property
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            The MileHunt brand, logo, UI components, and curated job feed are
            protected under applicable intellectual property laws. Scraping or
            republishing job listings without written permission is prohibited.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            4. Contact
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            For questions regarding these terms, reach us at{' '}
            <a
              href="mailto:support@milehunt.in"
              className="font-semibold text-[#F25C19] hover:underline"
            >
              support@milehunt.in
            </a>
            .
          </p>
        </section>
      </article>
    </main>
  );
}
