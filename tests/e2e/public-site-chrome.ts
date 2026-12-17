// The bar and the footer of the business's website as a page paints them, measured the same way on the website itself
// and on a public page that wears its look (PublicSitePage), so that a spec can say the two are the same: where each
// starts and ends across the window, the colour it shows, the letters of the business's name and the links it carries.
import type { Page } from '@playwright/test';

/** Where a page keeps each part of the website's bar and footer. */
export interface ChromeParts {
  bar: string;
  footer: string;
  brand: string;
  links: string;
  toggle: string;
  login: string;
  footerName: string;
  footerLinks: string;
}

/** The website's own page (apps/website/templates/website/_topbar.html and _footer.html). */
export const WEBSITE_CHROME: ChromeParts = {
  bar: 'header[data-ep-section=topbar]',
  footer: 'footer[data-ep-section=footer]',
  brand: 'header[data-ep-section=topbar] .navbar-brand',
  links: '#ws-nav .nav-link',
  toggle: 'header[data-ep-section=topbar] .navbar-toggler',
  login: 'header[data-ep-section=topbar] [data-ep-login]',
  footerName: 'footer[data-ep-section=footer] a',
  footerLinks: 'footer[data-ep-section=footer] ul a',
};

/** A public page wearing the website's look, by its page's test id (`combo-door`). */
export function pageChrome(testid: string): ChromeParts {
  return {
    bar: `[data-testid=${testid}-site-bar]`,
    footer: `[data-testid=${testid}-site-footer]`,
    brand: `[data-testid=${testid}-site-home]`,
    links: `[data-testid=${testid}-site-links] a`,
    toggle: `[data-testid=${testid}-site-menu]`,
    login: `[data-testid=${testid}-site-login]`,
    footerName: `[data-testid=${testid}-site-footer] a`,
    footerLinks: `[data-testid=${testid}-site-footer] ul a`,
  };
}

export interface Chrome {
  bar: { left: number; right: number; colour: string };
  footer: { left: number; right: number; colour: string };
  name: Record<string, string>;
  footerName: Record<string, string>;
  links: string[];
  /** Where each link of the bar starts; all 0 while they are folded behind «Menu». */
  linkStarts: number[];
  footerLinks: string[];
  login: string;
  toggle: boolean;
}

/** The bar and the footer of `page`, found by `parts`. */
export function chromeOf(page: Page, parts: ChromeParts): Promise<Chrome> {
  return page.evaluate((p) => {
    const one = (selector: string) => document.querySelector(selector) as HTMLElement;
    const texts = (selector: string) => [...document.querySelectorAll(selector)].map((el) => el.textContent?.trim() ?? '');
    // A part's colour is its own, or that of its first child when it has none (the website's Bold paints its nav).
    const colour = (el: HTMLElement) => {
      const own = getComputedStyle(el).backgroundColor;
      const child = el.firstElementChild;
      return own === 'rgba(0, 0, 0, 0)' && child ? getComputedStyle(child).backgroundColor : own;
    };
    const box = (el: HTMLElement) => {
      const rect = el.getBoundingClientRect();
      return { left: Math.round(rect.left), right: Math.round(rect.right), colour: colour(el) };
    };
    const letters = (el: HTMLElement) => {
      const style = getComputedStyle(el);
      const { fontFamily, fontSize, fontWeight, letterSpacing, textTransform } = style;
      return { fontFamily, fontSize, fontWeight, letterSpacing, textTransform };
    };
    const toggle = document.querySelector(p.toggle) as HTMLElement | null;
    return {
      bar: box(one(p.bar)),
      footer: box(one(p.footer)),
      name: letters(one(p.brand)),
      footerName: letters(one(p.footerName)),
      links: texts(p.links),
      linkStarts: [...document.querySelectorAll(p.links)].map((el) => Math.round(el.getBoundingClientRect().left)),
      footerLinks: texts(p.footerLinks),
      login: one(p.login).textContent?.trim() ?? '',
      toggle: toggle !== null && toggle.getBoundingClientRect().width > 0,
    };
  }, parts);
}
