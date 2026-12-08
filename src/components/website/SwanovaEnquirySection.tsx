import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Instagram,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import {
  ENQUIRY_CATEGORIES,
  EnquiryCategory,
  SiteContentConfig,
} from '../../types/swanova';

interface SwanovaEnquirySectionProps {
  siteConfig: SiteContentConfig;
  initialCategory?: EnquiryCategory;
  onTrackEvent?: (eventType: string, page: string) => void;
}

export const SwanovaEnquirySection: React.FC<SwanovaEnquirySectionProps> = ({
  siteConfig,
  initialCategory = 'Product Demo',
  onTrackEvent,
}) => {
  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [country, setCountry] = useState('');
  const [category, setCategory] = useState<EnquiryCategory>(initialCategory);
  const [message, setMessage] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [websiteUrl, setWebsiteUrl] = useState(''); // honeypot
  const [spamChallengeSeed] = useState(() => ({
    a: Math.floor(Math.random() * 6) + 3,
    b: Math.floor(Math.random() * 5) + 2,
  }));
  const [spamAnswer, setSpamAnswer] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    id: string;
    createdAt: string;
    category: string;
    notificationNote: string;
  } | null>(null);

  React.useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const cleanWhatsappDigits = useMemo(
    () => siteConfig.whatsappNumber.replace(/[^\d]/g, '') || '918289900297',
    [siteConfig.whatsappNumber],
  );

  function validateClient(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (fullName.trim().length < 2) errs.fullName = 'Please enter your full name.';
    if (organization.trim().length < 2) errs.organization = 'Please enter your business or organisation.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (!/^[+\d\s\-()]{7,25}$/.test(whatsappNumber.trim())) {
      errs.whatsappNumber = 'Please enter a valid WhatsApp number with country code.';
    }
    if (country.trim().length < 2) errs.country = 'Please specify your country.';
    if (message.trim().length < 10) {
      errs.message = 'Please include at least 10 characters describing your enquiry.';
    }
    if (Number(spamAnswer.trim()) !== spamChallengeSeed.a + spamChallengeSeed.b) {
      errs.spamAnswer = 'Verification sum did not match.';
    }
    if (!consentAccepted) {
      errs.consentAccepted = 'Consent is required before submitting your enquiry.';
    }
    return errs;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    setReceipt(null);

    const clientErrs = validateClient();
    setFieldErrors(clientErrs);
    if (Object.keys(clientErrs).length > 0) return;

    setSubmitting(true);
    try {
      const response = await fetch('/api/v1/swanova/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          organization: organization.trim(),
          email: email.trim(),
          whatsappNumber: whatsappNumber.trim(),
          country: country.trim(),
          category,
          message: message.trim(),
          consentAccepted,
          websiteUrl,
          spamAnswer: spamAnswer.trim(),
          spamExpected: spamChallengeSeed.a + spamChallengeSeed.b,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data?.success || !data?.enquiry?.id) {
        if (data?.fields && typeof data.fields === 'object') {
          setFieldErrors(data.fields);
        }
        setServerError(
          data?.error || 'Unable to confirm submission. Please verify your entries and try again.',
        );
        return;
      }

      setReceipt(data.enquiry);
      onTrackEvent?.('enquiry_submitted', 'contact');
      setFullName('');
      setOrganization('');
      setEmail('');
      setWhatsappNumber('');
      setCountry('');
      setMessage('');
      setSpamAnswer('');
      setConsentAccepted(false);
      setFieldErrors({});
    } catch {
      setServerError(
        'Network error reaching the SWANOVA enquiry service. You may also contact Swanaya Media Enterprises via WhatsApp or email.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="contact" className="py-20 bg-[#F5F8FA] border-t border-[#E5EAF0]">
      <div className="max-w-6xl mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Direct Company Channels */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wider text-[#E53945] uppercase">
                Contact Swanaya Media Enterprises
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-[#20242B] text-balance">
                Start a conversation with our fashion technology team
              </h2>
              <p className="text-sm text-[#5A6270] leading-relaxed">
                Reach out for guided SWANOVA product demonstrations, multi-device licensing, institutional deployments, or custom database integrations.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-5">
              <div>
                <div className="text-xs font-medium text-[#5A6270]">Parent Company</div>
                <div className="text-sm font-bold text-[#20242B] mt-0.5">
                  {siteConfig.parentCompany}
                </div>
              </div>

              <div className="border-t border-[#F1F5F9] pt-4 space-y-3 text-sm">
                <a
                  href={`mailto:${siteConfig.contactEmail}`}
                  className="flex items-start gap-3 text-[#20242B] hover:text-[#E53945] transition-colors"
                >
                  <Mail className="w-4 h-4 mt-0.5 text-[#E53945] shrink-0" />
                  <span className="break-all">{siteConfig.contactEmail}</span>
                </a>
                <a
                  href={`https://wa.me/${cleanWhatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 text-[#20242B] hover:text-[#E53945] transition-colors tabular-nums"
                >
                  <MessageCircle className="w-4 h-4 text-[#63C98B] shrink-0" />
                  <span>{siteConfig.whatsappNumber}</span>
                </a>
                <a
                  href={`https://instagram.com/${siteConfig.instagramHandle.replace(/^@/, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 text-[#20242B] hover:text-[#E53945] transition-colors"
                >
                  <Instagram className="w-4 h-4 text-[#8CCFF5] shrink-0" />
                  <span>{siteConfig.instagramHandle}</span>
                </a>
              </div>

              {/* Working Action Buttons */}
              <div className="border-t border-[#F1F5F9] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={`https://wa.me/${cleanWhatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#20242B] text-white hover:bg-[#323843] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#63C98B]" />
                  Contact via WhatsApp
                </a>
                <a
                  href={`mailto:${siteConfig.contactEmail}?subject=SWANOVA%20Enquiry`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] hover:bg-[#F5F8FA] transition-colors whitespace-nowrap"
                >
                  <Mail className="w-3.5 h-3.5 text-[#E53945]" />
                  Send Email
                </a>
                <button
                  type="button"
                  onClick={() => setCategory('Product Demo')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#E53945] text-white hover:bg-[#CC2B36] transition-colors whitespace-nowrap"
                >
                  Request a Demo
                </button>
                <button
                  type="button"
                  onClick={() => setCategory('Enterprise Deployment')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-[#8CCFF5] bg-[#8CCFF5]/15 text-[#20242B] hover:bg-[#8CCFF5]/25 transition-colors whitespace-nowrap"
                >
                  Business Enquiry
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Validated Functional Enquiry Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="bg-white rounded-xl border border-[#E2E8F0] p-6 sm:p-8 space-y-5 shadow-[0_18px_42px_-26px_rgba(32,36,43,0.14)]"
            >
              <div className="flex items-center justify-between gap-4 border-b border-[#F1F5F9] pb-4">
                <div>
                  <h3 className="text-lg font-bold text-[#20242B]">
                    SWANOVA Direct Enquiry Form
                  </h3>
                  <p className="text-xs text-[#5A6270] mt-0.5">
                    Server-validated persistence with automated CRM routing
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-[#63C98B] shrink-0" />
              </div>

              {/* Hidden Honeypot Anti-Spam Input */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="swanova-hp-field">Website URL</label>
                <input
                  id="swanova-hp-field"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                />
              </div>

              {serverError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg border border-[#E53945]/40 bg-[#E53945]/5 text-xs text-[#B71C27] flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{serverError}</span>
                </div>
              )}

              {receipt && (
                <div
                  role="status"
                  className="p-4 rounded-lg border border-[#63C98B]/50 bg-[#63C98B]/10 text-xs text-[#1D5E3A] space-y-1"
                >
                  <div className="font-bold flex items-center gap-2 text-sm">
                    <CheckCircle2 className="w-4 h-4 text-[#2E8F56]" />
                    Enquiry confirmed and recorded ({receipt.id})
                  </div>
                  <p>
                    Category: <span className="font-semibold">{receipt.category}</span> ·{' '}
                    {receipt.notificationNote}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="enq-fullname" className="block text-xs font-semibold text-[#20242B] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    id="enq-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ananya Sharma"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] focus:outline-none focus:border-[#E53945]"
                  />
                  {fieldErrors.fullName && (
                    <p className="text-[11px] text-[#E53945] mt-1">{fieldErrors.fullName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="enq-org" className="block text-xs font-semibold text-[#20242B] mb-1.5">
                    Business / Organisation *
                  </label>
                  <input
                    id="enq-org"
                    type="text"
                    required
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Atelier / Fashion House / Institute"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] focus:outline-none focus:border-[#E53945]"
                  />
                  {fieldErrors.organization && (
                    <p className="text-[11px] text-[#E53945] mt-1">{fieldErrors.organization}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="enq-email" className="block text-xs font-semibold text-[#20242B] mb-1.5">
                    Email *
                  </label>
                  <input
                    id="enq-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] focus:outline-none focus:border-[#E53945]"
                  />
                  {fieldErrors.email && (
                    <p className="text-[11px] text-[#E53945] mt-1">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="enq-whatsapp" className="block text-xs font-semibold text-[#20242B] mb-1.5">
                    WhatsApp Number *
                  </label>
                  <input
                    id="enq-whatsapp"
                    type="tel"
                    required
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] focus:outline-none focus:border-[#E53945]"
                  />
                  {fieldErrors.whatsappNumber && (
                    <p className="text-[11px] text-[#E53945] mt-1">{fieldErrors.whatsappNumber}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="enq-country" className="block text-xs font-semibold text-[#20242B] mb-1.5">
                    Country *
                  </label>
                  <input
                    id="enq-country"
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="India / United Kingdom / Italy..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] focus:outline-none focus:border-[#E53945]"
                  />
                  {fieldErrors.country && (
                    <p className="text-[11px] text-[#E53945] mt-1">{fieldErrors.country}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="enq-category" className="block text-xs font-semibold text-[#20242B] mb-1.5">
                    Enquiry Category *
                  </label>
                  <select
                    id="enq-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as EnquiryCategory)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] focus:outline-none focus:border-[#E53945]"
                  >
                    {ENQUIRY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category && (
                    <p className="text-[11px] text-[#E53945] mt-1">{fieldErrors.category}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="enq-message" className="block text-xs font-semibold text-[#20242B] mb-1.5">
                  Message *
                </label>
                <textarea
                  id="enq-message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share team size, preferred database deployment (Swanaya Cloud, Customer Hosted, or Offline Desktop), or demo goals..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] focus:outline-none focus:border-[#E53945]"
                />
                {fieldErrors.message && (
                  <p className="text-[11px] text-[#E53945] mt-1">{fieldErrors.message}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center pt-1">
                <div>
                  <label htmlFor="enq-spam" className="block text-xs font-semibold text-[#20242B] mb-1">
                    Spam Protection: What is {spamChallengeSeed.a} + {spamChallengeSeed.b}? *
                  </label>
                  <input
                    id="enq-spam"
                    type="text"
                    inputMode="numeric"
                    required
                    value={spamAnswer}
                    onChange={(e) => setSpamAnswer(e.target.value)}
                    placeholder="Enter sum"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] focus:outline-none focus:border-[#E53945] tabular-nums"
                  />
                  {fieldErrors.spamAnswer && (
                    <p className="text-[11px] text-[#E53945] mt-1">{fieldErrors.spamAnswer}</p>
                  )}
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#5A6270] cursor-pointer pt-3 sm:pt-5">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-[#D8E1EB] accent-[#E53945]"
                  />
                  <span>
                    I consent to Swanaya Media Enterprises processing this enquiry to respond regarding SWANOVA.
                  </span>
                </label>
              </div>
              {fieldErrors.consentAccepted && (
                <p className="text-[11px] text-[#E53945]">{fieldErrors.consentAccepted}</p>
              )}

              <div className="pt-2 flex items-center justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[#E53945] text-white hover:bg-[#CC2B36] disabled:opacity-50 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Submitting Enquiry...' : 'Submit Enquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
