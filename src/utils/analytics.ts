/**
 * Optional Google Analytics 4 (GA4) & Google Search Console verification loader.
 * Configured strictly via environment variables (VITE_GA4_MEASUREMENT_ID & VITE_GSC_VERIFICATION).
 * No fake IDs or placeholder scripts are ever injected.
 */

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let gaInitialized = false;

export function getConfiguredGaId(): string {
  return (import.meta.env.VITE_GA4_MEASUREMENT_ID || '').trim();
}

export function getConfiguredGscToken(): string {
  return (import.meta.env.VITE_GSC_VERIFICATION || '').trim();
}

export function initAnalyticsAndVerification() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  // Google Search Console verification meta tag (only if real token configured)
  const gscToken = getConfiguredGscToken();
  if (gscToken && !gscToken.startsWith('YOUR_')) {
    let meta = document.head.querySelector(
      'meta[name="google-site-verification"]'
    ) as HTMLMetaElement | null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'google-site-verification';
      document.head.appendChild(meta);
    }
    meta.content = gscToken;
  }

  // Google Analytics 4 (only if real G-XXXXXXXXXX ID configured)
  const gaId = getConfiguredGaId();
  if (gaInitialized || !gaId || !/^G-[A-Z0-9]+$/i.test(gaId)) return;

  gaInitialized = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function (...args: unknown[]) {
    window.dataLayer!.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', gaId, { send_page_view: false });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
  document.head.appendChild(script);
}

export function trackPageView(pagePath: string, pageTitle: string) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', 'page_view', {
    page_path: pagePath,
    page_title: pageTitle,
    page_location: window.location.href,
  });
}

export function trackEvent(eventName: string, params: Record<string, unknown> = {}) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', eventName, params);
}
