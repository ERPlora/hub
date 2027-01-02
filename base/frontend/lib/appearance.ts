import {
  applyUserThemePreferences,
  resetUserThemePreferences,
  type SessionMe,
  setThemePersister,
  type ThemeMode,
  type ThemePalette,
  toastError,
} from '@erplora/ui/shell';
import type { LiveClient } from '@erplora/ui/sdk';
import type { Ref } from 'vue';

import type { PreferencesOut } from '../../../frontend/generated/operation-types/base';

export type Appearance = Pick<PreferencesOut, 'theme_mode' | 'palette'>;

/** Paints the person's own appearance on the open app; an empty mode and palette are the business's. */
export function paintAppearance({ theme_mode, palette }: Appearance): void {
  if (!theme_mode && !palette) {
    resetUserThemePreferences();
    return;
  }
  applyUserThemePreferences((theme_mode || null) as ThemeMode | null, (palette || null) as ThemePalette | null);
}

/** The user menu's theme is the person's, as «My profile»'s: the shell paints it at once and this keeps it in their
 *  profile. A save that fails leaves the mode painted and says so. With nobody signed in (the moon of the way in) there
 *  is no profile to keep it in. */
export function keepThemeInProfile(
  client: Pick<LiveClient, 'api'>,
  session: Readonly<Ref<SessionMe | undefined>>,
  translate: (key: string) => string,
): void {
  setThemePersister((mode) => {
    if (!session.value?.user) return;
    client.api.call('base.profile.preferences_set', { theme_mode: mode }).catch((error: unknown) => {
      console.error('hub: base.profile.preferences_set failed', error);
      toastError(translate('base.profile.prefs.failed'));
    });
  });
}
