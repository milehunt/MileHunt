export function PrivacyPolicyPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 pb-16 sm:px-8 animate-fade-up">
      <article className="mh-card space-y-6 rounded-3xl p-6 sm:p-10">
        <div>
          <span className="rounded-full bg-[#DCE8F2] px-3 py-1 text-xs font-semibold text-[#0E2239]">
            Last updated: December 2026
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold text-[#0E2239]">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            MileHunt respects your privacy and is committed to protecting the
            personal information you share when searching for jobs or hiring
            talent on our platform.
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            1. Information We Collect
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            We collect information you provide directly, including your name,
            email address, phone number, city, resume/CV, skills, work
            experience, education history, and job preferences. For
            recruiters, we also collect company details and job postings.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            2. How We Use Your Data
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Your data is used to calculate role match scores, display your
            profile to verified hiring groups when you apply or enable Open to
            Work, send application status updates, and improve search relevance.
            We never sell your personal contact details to third-party data
            brokers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            3. Essential Session Cookies
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            MileHunt uses essential httpOnly session cookies to keep you signed
            in securely. Your saved jobs, applications, and profile preferences
            are stored securely in our database rather than browser storage.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            4. Data Deletion &amp; Contact
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            You may request a copy or deletion of your account data at any time
            by emailing{' '}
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
