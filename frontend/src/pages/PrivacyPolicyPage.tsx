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
            This policy explains how MileHunt collects and uses information when
            you visit{' '}
            <a
              href="https://milehunt.in"
              className="font-semibold text-[#F25C19] hover:underline"
            >
              milehunt.in
            </a>{' '}
            or use our job portal.
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            1. Information We Collect
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
            <li>
              Account details such as your name and email address. If you sign
              in with Google or LinkedIn, we also receive the profile photo and
              provider account ID that the service shares with us.
            </li>
            <li>
              Job seeker profile details you provide, such as your location,
              contact details, skills, work experience, education, and job
              preferences.
            </li>
            <li>
              Job activity, including applications, saved jobs, recruiter
              connections, and messages sent through MileHunt.
            </li>
            <li>
              Files and content you submit, including resumes, recruiter or
              company logos, job listings, support requests, and bug reports.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            2. How We Use Your Information
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            We use this information to create and secure accounts, provide
            sign-in, publish and manage job listings, process applications,
            support recruiter connections, operate platform features, and
            respond to support requests or bug reports. When you apply to a job
            or choose profile visibility features, relevant profile and
            application details may be shown to that recruiter.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            3. Sharing and Sale of Data
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            We do not sell your personal data to third parties. We share
            information only as needed to provide the service, such as showing
            relevant profile and application details to a recruiter you choose,
            using service providers that help operate MileHunt, or responding
            to valid legal requirements.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            4. Cookies and Browser Storage
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            MileHunt uses an HttpOnly session cookie to keep you signed in. The
            authentication token is not stored in localStorage or
            sessionStorage. We may use browser localStorage for non-authentication
            items such as display preferences, notification state, a visitor
            identifier for aggregate site statistics, and a cached profile
            photo.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            5. Data Retention and Deletion
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            You can request deletion of your account and personal data by
            emailing{' '}
            <a
              href="mailto:milehunt.india@gmail.com"
              className="font-semibold text-[#F25C19] hover:underline"
            >
              milehunt.india@gmail.com
            </a>{' '}
            from your registered email address. Some payment, security, or
            audit records may be retained when needed, with account identifiers
            removed where appropriate.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            6. Contact Us
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            For privacy questions or requests, contact{' '}
            <a
              href="mailto:milehunt.india@gmail.com"
              className="font-semibold text-[#F25C19] hover:underline"
            >
              milehunt.india@gmail.com
            </a>
            .
          </p>
        </section>
      </article>
    </main>
  );
}
