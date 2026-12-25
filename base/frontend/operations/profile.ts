// Types of base/schemas/profile.py for the SDK (`useLive`, `useCommand`, `client.api.call`), written by
// hand: keep them in step with it and with `frontend/generated/operations.json`.

type NoInput = Record<string, never>;

export type ProfileLanguage = '' | 'es' | 'en';
export type ProfileThemeMode = '' | 'system' | 'light' | 'dark';

/** `base.ProfileOut`: «My profile». Empty language, mode or palette: the business's. */
export interface Profile {
  first_name: string;
  last_name: string;
  contact_email: string;
  avatar_url: string;
  language: ProfileLanguage;
  theme_mode: ProfileThemeMode;
  palette: string;
  role: string;
  has_pin: boolean;
  /** How many digits their PIN has; null without one. */
  current_pin_length: number | null;
  /** How many digits a new PIN needs: the business's. */
  pin_length: number;
}

/** `base.PreferencesOut`. `PreferencesIn` takes any of them, at least one: what is not sent stays as it is. */
export interface Preferences {
  language: ProfileLanguage;
  theme_mode: ProfileThemeMode;
  palette: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'base.profile.get': { input: NoInput; output: Profile };
    'base.profile.update': { input: { first_name: string; last_name: string; contact_email: string }; output: Profile };
    'base.profile.preferences_set': { input: Partial<Preferences>; output: Preferences };
    'base.profile.avatar_set': {
      input: { content_type: 'image/jpeg' | 'image/png' | 'image/webp'; data_base64: string };
      output: { avatar_url: string };
    };
    'base.profile.avatar_remove': { input: NoInput; output: { avatar_url: string } };
  }
}
