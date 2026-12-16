// The look of the business's published website (`website.public.look`), which base's public door hands a public page
// with its HTML, worn by that page: the site's colours of the mode it shows in and its letters, as the variables Ionic,
// the theme and the page's own pieces read. They go on the page's element through Vue's style binding (the CSSOM),
// which the CSP allows where it forbids a <style>. A site in «auto» follows the visitor's device; one in light or dark
// stays so whatever the device says. The page and its cards are on the site's page colour, as the website's own cards;
// its bands (the footer), on the site's surface.
import { computed, type ComputedRef, type MaybeRefOrGetter, toValue } from 'vue';

import { type MatchMedia, useMediaQuery } from './media-query';

/** One colour mode of the site, each a `#rrggbb`. */
export interface LookColours {
  primary: string;
  on_primary: string;
  accent: string;
  on_accent: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  link: string;
}

export type LookMode = 'light' | 'dark' | 'auto';

export interface PublicLook {
  template: string;
  mode: LookMode;
  light: LookColours;
  dark: LookColours;
  /** The font families of the headings and of the text, as CSS writes them. */
  letters: { display: string; text: string };
  name: string;
  /** Empty: the site's bar shows no logo. */
  logo_url: string;
  footer_text: string;
  /** The business's other pages the site's bar links to, each label in the visitor's language. */
  links: { href: string; label: string }[];
}

const DARK = '(prefers-color-scheme: dark)';
/** Ionic's surface steps, as the theme's palettes derive them: the text this much over the page. */
const STEPS = [50, 100, 150, 200, 250, 300, 500, 700, 850];

function rgb(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return `${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}`;
}

export function lookIsDark(mode: LookMode, deviceIsDark: boolean): boolean {
  return mode === 'auto' ? deviceIsDark : mode === 'dark';
}

/** The variables a page wears for `look` in the dark or in the light. */
export function lookStyle(look: PublicLook, dark: boolean): Record<string, string> {
  const colours = dark ? look.dark : look.light;
  const { bg, text, primary, surface, muted, border } = colours;
  return {
    'color-scheme': dark ? 'dark' : 'light',
    '--ion-background-color': bg,
    '--ion-background-color-rgb': rgb(bg),
    '--ion-text-color': text,
    '--ion-text-color-rgb': rgb(text),
    '--ion-color-primary': primary,
    '--ion-color-primary-rgb': rgb(primary),
    '--ion-color-primary-contrast': colours.on_primary,
    '--ion-color-primary-contrast-rgb': rgb(colours.on_primary),
    '--ion-color-primary-shade': `color-mix(in srgb, ${primary} 88%, #000000)`,
    '--ion-color-primary-tint': `color-mix(in srgb, ${primary} 88%, #ffffff)`,
    '--ion-color-medium': muted,
    '--ion-color-medium-rgb': rgb(muted),
    '--ion-card-background': bg,
    '--ion-item-background': bg,
    '--ion-border-color': border,
    '--ep-border': border,
    '--ep-text-muted': muted,
    '--ep-surface-muted': surface,
    '--ep-primary-tint': `color-mix(in srgb, ${primary} 12%, ${surface})`,
    '--ep-primary-text': colours.link,
    '--ion-font-family': look.letters.text,
    '--site-display-font': look.letters.display,
    ...Object.fromEntries(STEPS.map((step) => [`--ion-color-step-${step}`, `color-mix(in srgb, ${text} ${step / 10}%, ${bg})`])),
  };
}

/** The variables of `look` in the mode the page shows in, followed while the caller lives; none without a look. */
export function usePublicLook(
  look: MaybeRefOrGetter<PublicLook | null | undefined>,
  matchMedia?: MatchMedia,
): ComputedRef<Record<string, string>> {
  const deviceIsDark = useMediaQuery(DARK, matchMedia);
  return computed(() => {
    const worn = toValue(look);
    return worn ? lookStyle(worn, lookIsDark(worn.mode, deviceIsDark.value)) : {};
  });
}
