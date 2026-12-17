// The look of the business's published website on one of its public pages: the site's colours of the mode it shows in,
// its letters, as the CSS variables Ionic and the theme read, set on the page itself (CSSOM: the CSP allows no <style>).
// The page and its cards are on the site's page colour, as the website's own cards; its bands, on the site's surface.
// A site in «auto» follows the visitor's device; one in light or dark stays in it, whatever the device says.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';

import { LOOK } from '../__tests__/public-look';
import { lookIsDark, lookPartStyle, lookStyle, THEME_TONES, usePublicLook } from './public-look';

/** The Hub's theme, whose colours of a notice's tone a page in a look wears in the mode the website shows. */
const THEME = readFileSync(join(import.meta.dirname, '../../../packages/ui/src/shell/theme/variables.css'), 'utf8');

/** The variables the theme's block `selector` sets, by name. */
function themeBlock(selector: string): Record<string, string> {
  const start = THEME.indexOf(`${selector} {`);
  const body = THEME.slice(THEME.indexOf('{', start) + 1, THEME.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]));
}

/** A device whose colour scheme the test switches, as `matchMedia` reports it. */
function device(dark: boolean) {
  const listeners: ((event: { matches: boolean }) => void)[] = [];
  const media = {
    matches: dark,
    addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => listeners.push(listener),
    removeEventListener: () => undefined,
  };
  return {
    matchMedia: (query: string) => (query === '(prefers-color-scheme: dark)' ? media : { ...media, matches: false }),
    switchTo: (value: boolean) => {
      media.matches = value;
      for (const listener of listeners) listener({ matches: value });
    },
  };
}

describe('the look of the website on a public page', () => {
  it('paints the site’s light colours and letters as the page’s variables', () => {
    const style = lookStyle(LOOK, false);
    expect(style).toMatchObject({
      'color-scheme': 'light',
      '--ion-background-color': '#fffaf5',
      '--ion-background-color-rgb': '255, 250, 245',
      '--ion-text-color': '#2a1d15',
      '--ion-text-color-rgb': '42, 29, 21',
      '--ion-color-primary': '#b4441c',
      '--ion-color-primary-rgb': '180, 68, 28',
      '--ion-color-primary-contrast': '#ffffff',
      '--ion-color-primary-contrast-rgb': '255, 255, 255',
      '--ion-color-medium': '#6b5547',
      '--ion-card-background': '#fffaf5',
      '--ion-item-background': '#fffaf5',
      '--ion-border-color': '#e8d6c6',
      '--ep-border': '#e8d6c6',
      '--ep-text-muted': '#6b5547',
      '--ep-surface-muted': '#f6ece2',
      '--ep-primary-text': '#9c3812',
      '--ion-font-family': 'Avenir Next, Arial, sans-serif',
      '--site-display-font': 'Iowan Old Style, Georgia, serif',
    });
    expect(style['--ion-color-step-50']).toBe('color-mix(in srgb, #2a1d15 5%, #fffaf5)');
    expect(style['--ion-color-step-850']).toBe('color-mix(in srgb, #2a1d15 85%, #fffaf5)');
  });

  it('paints the site’s dark colours in the dark', () => {
    const style = lookStyle(LOOK, true);
    expect(style).toMatchObject({
      'color-scheme': 'dark',
      '--ion-background-color': '#1a120d',
      '--ion-text-color': '#f5ebe2',
      '--ion-color-primary': '#f08a5d',
      '--ion-color-primary-contrast': '#000000',
      '--ion-card-background': '#1a120d',
      '--ep-primary-text': '#f4a27d',
    });
  });

  it('the fields Ionic paints on its light colour (the box to write a message in) take the site’s surface, in each mode', () => {
    expect(lookStyle(LOOK, false)).toMatchObject({
      '--ion-color-light': '#f6ece2',
      '--ion-color-light-rgb': '246, 236, 226',
      '--ion-color-light-contrast': '#2a1d15',
      '--ion-color-light-contrast-rgb': '42, 29, 21',
    });
    expect(lookStyle(LOOK, true)).toMatchObject({ '--ion-color-light': '#241912', '--ion-color-light-contrast': '#f5ebe2' });
  });

  it('a notice wears the theme’s colours of its tone in the mode the website shows, not in the device’s', () => {
    const light = lookStyle(LOOK, false);
    const dark = lookStyle(LOOK, true);
    expect(light).toMatchObject({ '--ep-success-tint': '#e5f2ea', '--ep-danger-text': '#b42f3f', '--ion-color-danger': '#d6404f' });
    expect(dark).toMatchObject({ '--ep-success-tint': '#1c2f27', '--ep-danger-text': '#f0707c', '--ion-color-danger': '#d6404f' });
  });

  it('those colours are the theme’s own, light and dark, also once the theme changes them', () => {
    const root = themeBlock(':root');
    const darkRoot = { ...root, ...themeBlock(':root.ion-palette-dark') };
    for (const [mode, theme] of [['light', root], ['dark', darkRoot]] as const) {
      for (const [name, value] of Object.entries(THEME_TONES[mode])) expect(value, `${mode} ${name}`).toBe(theme[name]);
    }
  });

  it('Bold paints its bar and its footer with the site’s dark colours, whatever the page’s mode; the others, none', () => {
    const bold = { ...LOOK, template: 'bold' };
    expect(lookPartStyle(bold, 'bar')).toEqual(lookStyle(bold, true));
    expect(lookPartStyle(bold, 'footer')).toEqual(lookStyle(bold, true));
    for (const template of ['classic', 'modern', 'minimal']) {
      expect([lookPartStyle({ ...LOOK, template }, 'bar'), lookPartStyle({ ...LOOK, template }, 'footer')]).toEqual([{}, {}]);
    }
  });

  it('a site in light or dark stays so; one in auto follows the device', () => {
    expect([lookIsDark('light', true), lookIsDark('dark', false), lookIsDark('auto', true), lookIsDark('auto', false)]).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });

  it('follows the device while the page is open, and paints nothing without a look', async () => {
    const screen = device(false);
    const look = ref<typeof LOOK | null>(LOOK);
    const scope = effectScope();
    const style = scope.run(() => usePublicLook(look, screen.matchMedia))!;
    expect(style.value['--ion-background-color']).toBe('#fffaf5');
    screen.switchTo(true);
    await nextTick();
    expect(style.value['--ion-background-color']).toBe('#1a120d');
    look.value = { ...LOOK, mode: 'light' };
    await nextTick();
    expect(style.value['--ion-background-color']).toBe('#fffaf5');
    look.value = null;
    await nextTick();
    expect(style.value).toEqual({});
    scope.stop();
  });
});
