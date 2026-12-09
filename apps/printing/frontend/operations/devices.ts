// Types of apps/printing/schemas/devices.py for the SDK, the devices that print (PRINTING-F18); what they follow, in
// ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { SignedOut } from '../signed-out';
import type { EmptyIn, PageIn, Usage } from './fields';

export interface DevicePrinterOut {
  id: string;
  name: string;
  usage: Usage;
  is_active: boolean;
}

/** Who prints a function: the Home's «Set up your printer» (`configured`, receipts) and the bell's «Nothing is printing». */
export interface CoverageOut {
  usage: Usage;
  /** A device set up here reaches an active printer of the function on receipt paper, on or not. */
  configured: boolean;
  /** Its jobs that have waited a minute or more with no device on (seen in the last 90 s) to print them. */
  count: number;
}

/** A device set up to print. Its own id (X-Device-Id) is never sent back: it proves the device. */
export interface DeviceOut extends SignedOut {
  /** The registration's id: what «Edit» and «Retire» name. */
  id: string;
  name: string;
  printers: DevicePrinterOut[];
  registered_at: string;
  registered_by: string;
  /** When it last gave news: set up from it, connected to print (each beat) or asked for a job; null = never yet. */
  last_seen_at: string | null;
  /** It is the device the page runs on. */
  this_device: boolean;
}

export interface DeviceRegisterIn {
  name: string;
  printers: string[];
}

export interface DeviceRefIn {
  device_id: string;
}

export interface DeviceUpdateIn extends DeviceRefIn {
  name?: string;
  printers?: string[];
}

/** Whether the device asking may print the bill and the receipt (PRINTING-F26). */
export interface ReceiptsHereOut {
  allowed: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'printing.device.list': { input: PageIn; output: Page<DeviceOut> };
    'printing.device.detail': { input: DeviceRefIn; output: DeviceOut };
    'printing.device.register': { input: DeviceRegisterIn; output: DeviceOut };
    'printing.device.update': { input: DeviceUpdateIn; output: DeviceOut };
    'printing.device.retire': { input: DeviceRefIn; output: DeviceOut };
    'printing.device.coverage': { input: { usage: Usage }; output: CoverageOut };
    'printing.device.can_print_receipts': { input: EmptyIn; output: ReceiptsHereOut };
  }
}
