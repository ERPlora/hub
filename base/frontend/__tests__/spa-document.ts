// A page of the SPA as Django serves it, for a request to one of its doors: its `spa-config` block (where the CSRF
// token's cookie is named) and that cookie.

/** A page with the SPA's config in `lang` and the CSRF token's cookie. */
export function spaDocument(lang: 'en' | 'es' = 'en'): Document {
  const doc = document.implementation.createHTMLDocument('hub');
  const config = doc.createElement('script');
  config.id = 'spa-config';
  config.type = 'application/json';
  config.textContent = JSON.stringify({ csrfCookieName: 'csrftoken', liveUrl: '/api/live', apiBase: '/api', lang });
  doc.body.append(config);
  Object.defineProperty(doc, 'cookie', { value: 'csrftoken=tok123' });
  return doc;
}
