// Types of the writes of a course's choices (COMBO-F06, F12, F19), beside `operations.ts`: from
// apps/combo/schemas/choices.py and schemas/references.py, written by hand as that file. A choice is named by its id, or
// by its product within its course and menu.
import type { ComboOfIn } from './operations';

interface GroupOfIn extends ComboOfIn {
  group_id?: string | null;
  group?: string | null;
}

export interface OptionRefIn extends GroupOfIn {
  id?: string | null;
  product?: string | null;
}

export interface OptionIn extends GroupOfIn {
  product_id?: string | null;
  product?: string | null;
  price_delta?: number;
  is_available?: boolean;
}

export interface OptionBulkIn extends GroupOfIn {
  product_ids: string[];
}

export interface OptionPatchIn extends OptionRefIn {
  new_product_id?: string | null;
  new_product?: string | null;
  price_delta?: number;
  is_available?: boolean;
  always_on_menu?: boolean;
}

export interface OptionReorderIn extends GroupOfIn {
  option_ids: string[];
}
