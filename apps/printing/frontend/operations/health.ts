// What `printing.device.health` answers (schemas/health.py): whether the station of a function answers now. System's
// «Your printer» reads it; the Home's health row reads the same answer through base.
import type { Usage } from './fields';

export type StationState = 'ok' | 'no_signal' | 'not_configured';

export interface DeviceHealthOut {
  usage: Usage;
  state: StationState;
  /** With `no_signal` while the device is on: why its printer does not answer, in the reader's words; null otherwise. */
  printer_error: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'printing.device.health': { input: { usage: Usage }; output: DeviceHealthOut };
  }
}
