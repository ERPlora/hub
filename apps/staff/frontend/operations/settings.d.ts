// Types of apps/staff/schemas/settings.py for the SDK; what they follow, in ./fields.d.ts.
import type { NoInput } from './fields';

/** The default working day that a new schedule proposes (STAFF-F22); any other field is refused. */
export interface SettingsIn {
  default_work_start?: string;
  default_work_end?: string;
  default_break_duration?: number;
}

export interface SettingsOut {
  default_work_start: string;
  default_work_end: string;
  default_break_duration: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'staff.settings.get': { input: NoInput; output: SettingsOut };
    'staff.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
