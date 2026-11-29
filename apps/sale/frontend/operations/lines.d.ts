// Types of apps/sale/schemas/lines.py for the SDK; what they follow, in ./fields.d.ts.

interface LineFields {
  /** In the product's unit («0.532»); 1 by default. */
  quantity?: string | number;
  notes?: string;
  staff_id?: string | null;
  is_gift?: boolean;
  gift_reason?: string;
}

/** A catalog line: its id, or its SKU or name. */
export interface ProductLineIn extends LineFields {
  product_id?: string;
  product?: string;
  /** SALE-F11: the options of Modifiers chosen, in the order chosen (one chosen twice, twice). */
  option_ids?: string[];
}

/** An open-price line: the amount typed and a department (or a tax category without departments). */
export interface OpenLineIn extends LineFields {
  unit_price: number;
  department_id?: string;
  department?: string;
  tax_category_key?: string;
  name?: string;
}

/**
 * A service of the Services app: its id or its name; `unit_price` only when it has no fixed price. A fixed
 * price is the professional's own (`staff_id`) or the service's. `booked_price`: what the check's
 * appointment booked, checked against it (lower only with the open-price right).
 */
export interface ServiceLineIn extends LineFields {
  service_id?: string;
  service?: string;
  unit_price?: number;
  booked_price?: number;
}

/** SALE-F12: a dish picked in a menu of Menus, by the choice's id (or its product and course). */
export interface ComboChoiceIn {
  option_id?: string;
  product?: string;
  group?: string;
  /** Picks of it in one menu. */
  quantity?: number;
}

/** SALE-F12: a menu of Menus with its dishes; Menus checks and prices it on the server. */
export interface ComboLineIn extends LineFields {
  combo_id?: string;
  combo?: string;
  choices: ComboChoiceIn[];
}
