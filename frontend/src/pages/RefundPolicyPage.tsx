export function RefundPolicyPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 pb-16 sm:px-8 animate-fade-up">
      <article className="mh-card space-y-6 rounded-3xl p-6 sm:p-10">
        <div>
          <span className="rounded-full bg-[#DCE8F2] px-3 py-1 text-xs font-semibold text-[#0E2239]">
            Billing &amp; Subscriptions
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold text-[#0E2239]">
            Cancellation &amp; Refund Policy
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            This policy outlines cancellations and refunds for MileHunt paid
            plans, including Seeker Pass (₹199/mo) and Recruiter Pass (₹499/mo).
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            1. Plan Cancellation
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            You can cancel your monthly subscription at any time prior to the
            next billing cycle. Once cancelled, you will retain access to paid
            features until the end of your current billing period, and no
            further renewal charges will apply.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            2. 7-Day Refund Eligibility
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            First-time subscribers to Seeker Pass or Recruiter Pass may request
            a full refund within 7 calendar days of purchase if they have not
            experienced a technical issue resolved by support or if the service
            did not function as described.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            3. Duplicate or Failed Transactions
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Any duplicate charge or debited amount for a failed payment will be
            refunded automatically to the original payment method within 5–7
            business days.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0E2239]">
            4. How to Request a Refund
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Email your registered email address and transaction reference to{' '}
            <a
              href="mailto:support@milehunt.in"
              className="font-semibold text-[#F25C19] hover:underline"
            >
              support@milehunt.in
            </a>
            . Approved refunds are processed within 5–7 business days.
          </p>
        </section>
      </article>
    </main>
  );
}
