// Types of apps/kitchen/schemas/stations.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, Destination, PageIn, PrinterUsage, StationRefIn } from './fields';

export interface StationListIn extends PageIn {
  search?: string;
  is_active?: boolean;
  sort?: string;
}

export interface StationOut {
  id: string;
  name: string;
  color: string;
  destination: Destination;
  printer_usage: PrinterUsage;
  printer_name: string;
  sort_order: number;
  is_active: boolean;
  in_progress: number;
  routes: number;
  /** The categories that go to it, by their name, A to Z. */
  category_names: string[];
  /** How many products go to it whatever their category. */
  product_count: number;
}

export interface StationIn {
  name: string;
  color?: string;
  destination?: Destination;
  printer_usage?: PrinterUsage;
  printer_name?: string;
  sort_order?: number;
  is_active?: boolean;
}

export interface StationPatchIn extends StationRefIn {
  name?: string;
  color?: string;
  destination?: Destination;
  printer_usage?: PrinterUsage;
  printer_name?: string;
  sort_order?: number;
  is_active?: boolean;
}

/** The printers a station may name: the active ones of Printing that print receipt paper, A to Z. */
export interface StationPrintersIn {
  printer_name?: string | null;
}

export interface StationPrintersOut {
  names: string[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'kitchen.station.list': { input: StationListIn; output: Page<StationOut> };
    'kitchen.station.get': { input: { station_id: string }; output: StationOut };
    'kitchen.station.printers': { input: StationPrintersIn; output: StationPrintersOut };
    'kitchen.station.create': { input: StationIn; output: StationOut };
    'kitchen.station.update': { input: StationPatchIn; output: StationOut };
    'kitchen.station.delete': { input: StationRefIn; output: DeletedOut };
  }
}
