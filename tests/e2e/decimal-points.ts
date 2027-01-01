// The numbers a person reading in Spanish finds with a decimal point («6.5» for «6,5»), in what a page shows and says:
// its texts, the values and hints of its fields, its titles and its labels. A point between groups of three digits is
// the thousands' («1.234»), so a figure under a whole («0.750») is the one that tells the two apart.
import type { Frame, Page } from '@playwright/test';

/** Each text on view of `page`, its frames' too (the A4 of an invoice), or of what `within` matches, that holds a number
 *  with a decimal point; once each. */
export async function pointedDecimals(page: Page, within?: string): Promise<string[]> {
  const frames = within ? [page.mainFrame()] : page.frames();
  const found = await Promise.all(frames.map((frame) => pointedIn(frame, within ?? 'body')));
  return [...new Set(found.flat())];
}

function pointedIn(frame: Frame, within: string): Promise<string[]> {
  return frame.evaluate((selector) => {
    const POINTED = /(?<![\w.,])\d+\.\d+(?!\.?\d)/g;
    const ADDRESS = /\bhttps?:\/\/\S+/g;
    const THOUSANDS = /^[1-9]\d{0,2}\.\d{3}$/;
    const VERSION = /^\d+\.\d+$/;
    const SPOKEN = ['title', 'aria-label', 'aria-valuetext', 'placeholder', 'alt'];
    // A `pre` shows a document as it was sent, such as the XML of the tax agency: its schema writes the point.
    const SILENT = 'script, style, template, noscript, pre';
    const found = new Set<string>();

    const read = (text: string | null): void => {
      const said = (text ?? '').replace(/\s+/g, ' ').trim();
      if ((said.replace(ADDRESS, '').match(POINTED) ?? []).some((number) => !THOUSANDS.test(number))) found.add(said.slice(0, 160));
    };
    // A version keeps its point in every language: a bare «2.0» described by a term (`dt`) that starts by calling it a
    // version, such as the `Version` every record declares to the tax agency.
    const version = (text: Text): boolean => {
      const term = text.parentElement?.previousElementSibling;
      return VERSION.test(text.data.trim()) && term?.localName === 'dt' && /^versi[oó]n\b/i.test(term.textContent?.trim() ?? '');
    };
    const field = (el: Element): void => {
      if (el instanceof HTMLTextAreaElement) read(el.value);
      // A number field draws its value in the browser's language: its `value` always holds a point.
      if (el instanceof HTMLInputElement && !['number', 'hidden', 'password'].includes(el.type)) read(el.value);
    };
    const walk = (node: Node): void => {
      if (node instanceof Text) {
        if (!version(node)) read(node.data);
        return;
      }
      if (node instanceof Element) {
        if (node.matches(SILENT) || !node.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: false })) {
          // What draws no box of its own (`display: contents`) still shows what it holds.
          if (node.matches(SILENT) || getComputedStyle(node).display !== 'contents') return;
        }
        for (const name of SPOKEN) read(node.getAttribute(name));
        field(node);
        node.shadowRoot?.childNodes.forEach(walk);
      }
      node.childNodes.forEach(walk);
    };
    document.querySelectorAll(selector).forEach(walk);
    return [...found];
  }, within);
}
