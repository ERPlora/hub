// The addresses of erplora.com's public web as a run reads them: an address without a language goes, with a 302, to the
// same page in the visitor's (`/es/…` or `/en/…`), with what follows the `?` kept.

const LANGUAGE_PREFIX = /^\/[a-z]{2}(?=\/)/;

/** `url`'s path without the language erplora.com puts before it: the same for a page and that page in any language. */
export function pathWithoutLanguage(url: URL): string {
  return url.pathname.replace(LANGUAGE_PREFIX, '');
}
