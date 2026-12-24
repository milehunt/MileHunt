export function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 pb-16 sm:px-8 animate-fade-up">
      <article className="mh-card space-y-6 rounded-3xl p-6 sm:p-10">
        <div>
          <span className="rounded-full bg-[#DCE8F2] px-3 py-1 text-xs font-semibold text-[#0E2239]">
            Effective: December 2026
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold text-[#0E2239]">
            Terms of Service
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            These terms apply when you visit{' '}
            <a
              href="https://milehunt.in"
              className="font-semibold text-[#F25C19] hover:underline"
            >
              milehunt.in
            </a>{' '}
            or use MileHunt to find work, recruit, or browse job listings.
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            1. Accurate Account Information
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Keep your account details current and provide accurate information.
            Job seekers must not misrepresent their identity, skills,
            qualifications, or work history. Recruiters must provide truthful
            company and contact details.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            2. Acceptable Use
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Use MileHunt lawfully and respectfully. Do not harass or deceive
            people, attempt unauthorized access, distribute harmful content, or
            use automated tools to spam users or applications. Do not misuse
            another person’s account or personal information.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            3. Genuine Listings and Applications
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Recruiters may post only genuine, current job opportunities and
            must describe the role and any compensation accurately. Fake,
            misleading, duplicate, or spam listings are not allowed. Job
            seekers must submit applications for legitimate purposes and must
            not use the platform to send spam.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            4. Accounts and Termination
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            You are responsible for activity under your account and for keeping
            your sign-in details secure. MileHunt may remove content, suspend,
            or terminate an account that violates these terms, harms users or
            the service, or creates legal or security risks. You may stop using
            MileHunt and request account deletion by contacting us.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            5. Platform Role
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            MileHunt provides tools to connect job seekers and recruiters. We
            do not guarantee an interview, job offer, or hiring outcome, and
            users remain responsible for reviewing opportunities and
            interactions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            6. Contact Us
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Questions about these terms? Email{' '}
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
