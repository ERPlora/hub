// Types of Redsys's operations for the SDK (`useLive`, `useCommand`), from apps/redsys/schemas/. Written by hand:
// nothing generates them from `/api/openapi.json`. Keep them in step with schemas/ and with
// `frontend/generated/operations.json`.

export type Environment = 'test' | 'live';

/** The settings as their screen reads them. The secret key is never among them: only whether one is saved. */
export interface SettingsOut {
  merchant_code: string;
  terminal: string;
  key_saved: boolean;
  environment: Environment;
  /** The live environment can be chosen here: on the production Hub only. */
  live_allowed: boolean;
  /** A payment made with the test environment charges the check here: never on the production Hub. */
  test_payments_charge: boolean;
  table_payments: boolean;
  /** The merchant code, the terminal and the key are all there to charge with. */
  ready: boolean;
  /** This server can keep secret keys. */
  key_storage_available: boolean;
}

/** Only what is sent changes. */
export interface SettingsIn {
  merchant_code?: string;
  terminal?: string;
  environment?: Environment;
  table_payments?: boolean;
}

export interface KeyIn {
  key: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'redsys.settings.get': { input: Record<string, never>; output: SettingsOut };
    'redsys.settings.update': { input: SettingsIn; output: SettingsOut };
    'redsys.settings.set_key': { input: KeyIn; output: SettingsOut };
  }
}
