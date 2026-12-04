/**
 * Google Analytics 4 for the public website. Off unless `analytics.googleAnalyticsId` is set in
 * site.config.ts, and only in production builds.
 *
 * What gets measured:
 *  - page views on public pages (portal pages: /admin, /technician, /driver, /dashboard are skipped)
 *  - `generate_lead` when a booking or contact enquiry is submitted
 *  - `click_call`, `click_whatsapp`, `click_directions` when a visitor taps those links (one
 *    document-level listener, so every tel:/wa.me/maps link on the site counts automatically)
 *
 * No names, phone numbers, emails or booking IDs are ever sent to Google.
 */
import { SITE_CONFIG } from '../../site.config';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const MEASUREMENT_ID = SITE_CONFIG.analytics.googleAnalyticsId.trim();
const PORTAL_PATH = /^\/(admin|technician|driver|dashboard)(\/|$)/;

let started = false;

const isPortal = () => PORTAL_PATH.test(window.location.pathname);

function send(...args: unknown[]) {
  if (started && window.gtag) window.gtag(...args);
}

function linkEvent(href: string): string | null {
  if (href.startsWith('tel:')) return 'click_call';
  if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) return 'click_whatsapp';
  if (/^https:\/\/(www\.)?google\.[a-z.]+\/maps|^https:\/\/maps\.google\./.test(href)) return 'click_directions';
  return null;
}

function onDocumentClick(e: MouseEvent) {
  const link = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!link || isPortal()) return;
  const name = linkEvent(link.href);
  if (name) send('event', name, { page_path: window.location.pathname });
}

export class Analytics {
  /** Starts GA once (call from a useEffect). The tag script loads when the browser is idle, so it never slows the first paint. */
  static init(): void {
    if (started || !MEASUREMENT_ID || !import.meta.env.PROD || typeof window === 'undefined') return;
    started = true;

    window.dataLayer = window.dataLayer || [];
    // gtag.js reads the `arguments` object itself, so this must be a plain function, not an arrow/rest-args one.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
    window.gtag('js', new Date());
    // Page views are sent by pageView() on route changes (single-page app).
    window.gtag('config', MEASUREMENT_ID, { send_page_view: false });

    const load = () => {
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(MEASUREMENT_ID)}`;
      document.head.appendChild(s);
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 4000 });
    else setTimeout(load, 2000);

    document.addEventListener('click', onDocumentClick, true);
  }

  /** Call after the route (and document.title) changed. */
  static pageView(): void {
    if (!started || isPortal()) return;
    send('event', 'page_view', {
      page_location: window.location.href,
      page_path: window.location.pathname,
      page_title: document.title,
    });
  }

  /** A booking or enquiry was submitted. `form` says which one; never pass personal details. */
  static lead(form: 'booking_quick' | 'booking_wizard' | 'contact', details: Record<string, string> = {}): void {
    if (isPortal()) return;
    send('event', 'generate_lead', { form, ...details });
  }
}
