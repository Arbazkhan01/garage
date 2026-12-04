import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { BRAND_INFO } from '../data/automotiveData';
import { whatsappLinkFor } from '../config/brand';
import { ContactService } from '../services/contactService';
import { Analytics } from '../services/analytics';
import { ApiError, errorMessage } from '../services/apiClient';

type Field = 'name' | 'phone' | 'email' | 'message';
const EMPTY: Record<Field, string> = { name: '', phone: '', email: '', message: '' };

function validate(v: Record<Field, string>): Partial<Record<Field, string>> {
  const errs: Partial<Record<Field, string>> = {};
  if (v.name.trim().length < 2) errs.name = 'Please enter your name.';
  const digits = v.phone.replace(/\D/g, '').length;
  if (digits < 10 || digits > 15) errs.phone = 'Please enter a valid phone number.';
  if (v.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim())) errs.email = 'Please check the email address, or leave it empty.';
  if (v.message.trim().length < 5) errs.message = 'Please tell us a little about your car or the problem.';
  return errs;
}

/** Short reason shown to visitors (no developer wording like "is the backend running?"). */
function friendlyError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 0) return 'we could not reach our server';
    if (err.status === 429) return 'too many messages from your connection, please wait a while';
    if (err.status >= 500) return 'our server had a problem';
  }
  return errorMessage(err);
}

const inputCls = (bad: boolean) =>
  `w-full bg-transparent border rounded-xl px-4 py-3.5 text-sm text-white focus:outline-none ${
    bad ? 'border-red-500/60 focus:border-red-400' : 'border-white/15 focus:border-white/50'
  }`;

/** Contact page form: sends the message to the workshop (POST /api/contact, read by admins). */
export const ContactForm: React.FC = () => {
  const [values, setValues] = useState(EMPTY);
  const [website, setWebsite] = useState(''); // honeypot
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const set = (field: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate(values);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSending(true);
    setSendError(null);
    try {
      await ContactService.send({ ...values, website });
      setSent(true);
      Analytics.lead('contact');
      setValues(EMPTY);
    } catch (err) {
      setSendError(friendlyError(err));
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div role="status" className="p-6 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-center space-y-2">
        <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
        <h4 className="font-bold text-white text-base">Message sent</h4>
        <p className="text-xs">Thank you! We will call you back during opening hours.</p>
        <button onClick={() => setSent(false)} className="text-xs text-white underline underline-offset-4 pt-2">
          Send another message
        </button>
      </div>
    );
  }

  const fallback = whatsappLinkFor(
    `Hello ${BRAND_INFO.name}, I'm ${values.name || '...'}${values.phone ? ` (${values.phone})` : ''}. ${values.message}`,
  );

  const field = (id: Field, label: string, input: React.ReactNode) => (
    <div>
      <label htmlFor={`contact-${id}`} className="block text-neutral-400 mb-2">{label}</label>
      {input}
      {errors[id] && <p id={`contact-${id}-error`} className="mt-1.5 text-xs text-red-400">{errors[id]}</p>}
    </div>
  );
  const a11y = (id: Field) => ({
    id: `contact-${id}`,
    'aria-invalid': !!errors[id],
    'aria-describedby': errors[id] ? `contact-${id}-error` : undefined,
  });

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5 text-sm">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {field('name', 'Your name', (
          <input {...a11y('name')} type="text" autoComplete="name" maxLength={120} value={values.name} onChange={set('name')}
            placeholder="e.g. Vikram Malhotra" className={inputCls(!!errors.name)} />
        ))}
        {field('phone', 'Phone number', (
          <input {...a11y('phone')} type="tel" autoComplete="tel" maxLength={32} value={values.phone} onChange={set('phone')}
            placeholder="+91 98221 44556" className={`${inputCls(!!errors.phone)} font-mono`} />
        ))}
      </div>

      {field('email', 'Email (optional)', (
        <input {...a11y('email')} type="email" autoComplete="email" maxLength={190} value={values.email} onChange={set('email')}
          placeholder="you@example.com" className={inputCls(!!errors.email)} />
      ))}

      {field('message', 'Message / car model / issue', (
        <textarea {...a11y('message')} rows={4} maxLength={2000} value={values.message} onChange={set('message')}
          placeholder="Describe your car, the problem, or the service you need..." className={inputCls(!!errors.message)} />
      ))}

      {/* Honeypot: hidden from people and screen readers; bots that fill it in are ignored by the server. */}
      <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      {sendError && (
        <div role="alert" className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Your message could not be sent ({sendError}). Please try again, or{' '}
            <a href={fallback} target="_blank" rel="noopener noreferrer" className="text-white underline">send it on WhatsApp</a>{' '}
            or call <a href={`tel:${BRAND_INFO.phoneRaw}`} className="text-white underline">{BRAND_INFO.phoneDisplay}</a>.
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={sending}
        className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] disabled:opacity-60 text-white font-semibold text-sm transition-colors"
      >
        {sending && <Loader2 className="w-4 h-4 animate-spin" />}
        {sending ? 'Sending...' : 'Send message'}
      </button>
    </form>
  );
};
