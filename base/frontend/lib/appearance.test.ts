// The person's own appearance painted on the open app, as «My profile» and the follower beside the pane paint it:
// the mode and the palette they chose; empty, the business's. The interface size is the device's: it never changes.
// The mode chosen in the user menu is kept in their profile, as «My profile» keeps it.
import {
  chooseThemeMode,
  hasLocalPalette,
  setThemePersister,
  setThemeScale,
  themeMode,
  themePalette,
  themeScale,
  toastError,
} from '@erplora/ui/shell';
import type { LiveClient } from '@erplora/ui/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { withColourScheme } from '../__tests__/colour-scheme';
import { keepThemeInProfile, paintAppearance } from './appearance';

const html = document.documentElement;
const { prefersDark } = withColourScheme();

const BUSINESS = { theme_mode: '', palette: '' } as const;

describe('paintAppearance', () => {
  it('dark, light and system each paint at once', () => {
    paintAppearance({ ...BUSINESS, theme_mode: 'dark' });
    expect(themeMode.value).toBe('dark');
    expect(html.classList.contains('ion-palette-dark')).toBe(true);

    paintAppearance({ ...BUSINESS, theme_mode: 'light' });
    expect(themeMode.value).toBe('light');
    expect(html.classList.contains('ion-palette-dark')).toBe(false);

    prefersDark(true);
    paintAppearance({ ...BUSINESS, theme_mode: 'system' });
    expect(themeMode.value).toBe('system');
    expect(html.classList.contains('ion-palette-dark')).toBe(true);
  });

  it('a palette of their own is painted with the mode, and the device keeps its size', () => {
    setThemeScale(80);
    paintAppearance({ theme_mode: 'dark', palette: 'forest' });
    expect(themePalette.value).toBe('forest');
    expect(hasLocalPalette.value).toBe(true);
    expect(themeScale.value).toBe(80);
    expect(html.classList.contains('ion-palette-dark')).toBe(true);
  });

  it('a palette alone of their own is theirs, not the business’s', () => {
    paintAppearance({ ...BUSINESS, palette: 'forest' });
    expect(themePalette.value).toBe('forest');
    expect(hasLocalPalette.value).toBe(true);
  });

  it('nothing of their own goes back to the business’s appearance', () => {
    setThemeScale(120);
    paintAppearance({ theme_mode: 'dark', palette: 'forest' });
    paintAppearance(BUSINESS);
    expect(themeMode.value).toBe('system');
    expect(hasLocalPalette.value).toBe(false);
    expect(themeScale.value).toBe(120);
    expect(html.classList.contains('ion-palette-dark')).toBe(false);
  });
});

describe('keepThemeInProfile', () => {
  const clientWith = (call: ReturnType<typeof vi.fn>) => ({ api: { call } }) as unknown as Pick<LiveClient, 'api'>;

  const consoleError = vi.spyOn(console, 'error');

  afterEach(() => {
    setThemePersister(undefined);
    consoleError.mockReset();
  });

  it('a mode chosen in the user menu is saved in their profile, by the operation «My profile» saves it with', () => {
    const call = vi.fn().mockResolvedValue({ language: '', theme_mode: 'dark', palette: '' });
    keepThemeInProfile(clientWith(call), (key) => key);

    chooseThemeMode('dark');

    expect(call).toHaveBeenCalledExactlyOnceWith('base.profile.preferences_set', { theme_mode: 'dark' });
    expect(themeMode.value).toBe('dark');
  });

  it('a save that fails says so, and the mode chosen stays on view', async () => {
    consoleError.mockImplementation(() => undefined);
    keepThemeInProfile(clientWith(vi.fn().mockRejectedValue(new Error('offline'))), (key) => `«${key}»`);

    chooseThemeMode('light');

    await vi.waitFor(() => expect(toastError).toHaveBeenCalledExactlyOnceWith('«base.profile.prefs.failed»'));
    expect(consoleError).toHaveBeenCalled();
    expect(themeMode.value).toBe('light');
    expect(html.classList.contains('ion-palette-dark')).toBe(false);
  });
});
