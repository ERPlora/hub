import { applyUserThemePreferences, resetUserThemePreferences, type ThemeMode, type ThemePalette } from '@erplora/ui/shell';

import type { Preferences } from '../operations/profile';

export type Appearance = Pick<Preferences, 'theme_mode' | 'palette'>;

/** Paints the person's own appearance on the open app; an empty mode and palette are the business's. */
export function paintAppearance({ theme_mode, palette }: Appearance): void {
  if (!theme_mode && !palette) {
    resetUserThemePreferences();
    return;
  }
  applyUserThemePreferences((theme_mode || null) as ThemeMode | null, (palette || null) as ThemePalette | null);
}
