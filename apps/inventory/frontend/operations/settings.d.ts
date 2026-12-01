// Types of apps/inventory/schemas/settings.py for the SDK; what they follow, in ./fields.d.ts.
import type { NoInput } from './fields';

export interface ConfigPatchIn {
  allow_sell_without_stock?: boolean;
  low_stock_threshold?: number;
  track_stock?: boolean;
}

export interface ConfigOut {
  allow_sell_without_stock: boolean;
  low_stock_threshold: number;
  track_stock: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'inventory.config.get': { input: NoInput; output: ConfigOut };
    'inventory.config.update': { input: ConfigPatchIn; output: ConfigOut };
  }
}
