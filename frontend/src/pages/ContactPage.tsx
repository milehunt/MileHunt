import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Clock, Loader2, Mail, MapPin, Send } from 'lucide-react';
import { useMileHuntStore } from '../store/useMileHuntStore';

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name'),
  email: z.string().trim().email('Please enter a valid email address'),
  subject: z.string().trim().min(3, 'Subject is required'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export function ContactPage() {
  const submitContactMessage = useMileHuntStore((s) => s.submitContactMessage);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async (values: ContactFormValues) => {
    setSubmitError(null);
    try {
      await submitContactMessage(values);
      reset();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Failed to send message. Please try again.'
      );
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 pb-16 sm:px-8 animate-fade-up">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-extrabold text-[#0E2239]">
          Contact MileHunt
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Questions about verified hiring groups, recruiter plans, or your
          account? Reach out anytime.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Contact Info Card */}
        <aside className="mh-card space-y-5 rounded-3xl p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
            Get in Touch
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Our support team responds within 1 business day for candidate and
            recruiter inquiries.
          </p>

          <div className="space-y-4 pt-2">
            <div className="flex items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#F25C19]" />
              <div>
                <p className="text-xs font-bold text-[#0E2239]">Email</p>
                <a
                  href="mailto:milehunt.india@gmail.com"
                  className="text-xs font-medium text-slate-600 hover:text-[#F25C19]"
                >
                  milehunt.india@gmail.com
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0E2239]" />
              <div>
                <p className="text-xs font-bold text-[#0E2239]">Office</p>
                <p className="text-xs text-slate-600">
                  Lower Parel, Mumbai, Maharashtra 400013, India
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#F25C19]" />
              <div>
                <p className="text-xs font-bold text-[#0E2239]">Support Hours</p>
                <p className="text-xs text-slate-600">
                  Mon – Sat · 9:30 AM – 6:30 PM IST
                </p>
              </div>
            </div>
          </div>
        </aside>

        {/* Contact Form */}
        <section className="mh-card rounded-3xl p-6 sm:p-8 lg:col-span-7">
          <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
            Send us a Message
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Messages are saved and delivered directly to our support team.
          </p>

          {submitError && (
            <div
              role="alert"
              className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
            >
              {submitError}
            </div>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="mt-5 space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-name"
                  className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
                >
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  placeholder="Aarav Sharma"
                  {...register('name')}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
                >
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  placeholder="you@example.com"
                  {...register('email')}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.email.message}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-subject"
                className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
              >
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                placeholder="How can we help?"
                {...register('subject')}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
              />
              {errors.subject && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.subject.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="mb-1.5 block text-xs font-semibold text-[#0E2239]"
              >
                Message
              </label>
              <textarea
                id="contact-message"
                rows={4}
                placeholder="Tell us more about your query..."
                {...register('message')}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
              />
              {errors.message && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.message.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-orange font-nav inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold shadow-md shadow-[#F25C19]/20 disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Send Message</span>
                </>
              )}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
