// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BaseCatalogImageOut {
  /** What a product or a service keeps to show it: catalog:<folder>/<name>. */
  reference: string;
  /** Its folder of the library. */
  folder: string;
  /** Its file's name in the folder, without the extension. */
  name: string;
  /** What it shows, in the reader's language. */
  title: string;
  /** Where the Hub serves it. */
  url: string;
}

export interface BaseQrFileIn {
  /** png (to print) or svg (to scale). */
  format?: 'png' | 'svg';
}

export interface BaseQrOut {
  format: 'png' | 'svg';
  /** The address the QR opens. */
  url: string;
  content_type: string;
  filename: string;
  content_base64: string;
}

export interface BlockerOut {
  /** combo.not_on_sale, combo.tax_category_inactive, combo.no_choices, combo.group_short or combo.no_catalog_price. */
  code: string;
  /** Why, in a sentence in the caller's language. */
  message: string;
  /** The course it is about, for combo.group_short; null otherwise. */
  group_id: string | null;
}

export interface ComboCreateIn {
  /** The menu's name on the till («Menu of the day»). */
  name: string;
  /** Name on the kitchen ticket; empty uses the name. */
  kitchen_name?: string;
  /** The closed price in cents: what the customer pays for the whole menu, whatever they pick. */
  price: number;
  /** How the menu is sold and billed: `service` = eaten in, one line at the menu's own tax category, drinks included (art. 91.Uno.2.2 LIVA); `goods` = to take away, split in one line per dish when the dishes do not share a tax category (art. 79.Dos LIVA). */
  supply_kind?: 'service' | 'goods';
  /** Key of the tax category of the whole menu (Taxes app, e.g. `restaurant.food`); required when eaten in. */
  tax_category_key?: string | null;
  /** Position on the list of menus and on the till. */
  sort_order?: number;
  /** On sale: false keeps it on the list but off the till. */
  is_active?: boolean;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
}

export interface ComboDetailOut {
  /** The menu's id. */
  id: string;
  /** The menu's name on the till. */
  name: string;
  /** Its name on the kitchen ticket; empty: the kitchen reads its name. */
  kitchen_name: string;
  /** The closed price, before the supplements of the picks. In cents of the business's currency, with or without VAT as the business sets its prices in Sales. */
  price: number;
  /** How the menu is sold and billed: `service` = eaten in, one line at the menu's own tax category, drinks included (art. 91.Uno.2.2 LIVA); `goods` = to take away, split in one line per dish when the dishes do not share a tax category (art. 79.Dos LIVA). */
  supply_kind: 'service' | 'goods';
  /** Key of the tax category of the whole menu (e.g. `restaurant.food`); null when it has none. */
  tax_category_key: string | null;
  /** That tax category's name, as Taxes shows it; null without one. */
  tax_category_name: string | null;
  /** Its position on the list of menus and on the till. */
  sort_order: number;
  /** On sale: false keeps it on the list but off the till. */
  is_active: boolean;
  /** Shown on the menus' public page while the till offers it. */
  is_published: boolean;
  /** How many courses it has. */
  group_count: number;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created (ISO 8601, with its offset from UTC). */
  created_at: string;
  /** When it last changed (ISO 8601, with its offset from UTC). */
  updated_at: string;
  /** Its courses, in the order the till asks them, each with its choices. */
  groups: GroupOut[];
  /** Whether the till offers it now. */
  sellable: boolean;
  /** Why the till does not offer it. */
  blockers: BlockerOut[];
}

export interface ComboImageIn {
  /** The menu's id. Give it, or its name in `combo`. */
  id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** The image the menu shows: an image of the shared library by its reference, catalog:<folder>/<name> (base.catalog_image.search, combo.combo.suggest_image), or empty for none. */
  image: string;
}

export interface ComboImageSuggestIn {
  /** The menu's id. Give it, or its name in `combo`. */
  id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** How many images to propose (1 to 20). */
  limit?: number;
}

export interface ComboImageSuggestOut {
  /** The menu the images are proposed for. */
  combo_id: string;
  /** What was looked for in the library: the menu's name. */
  query: string;
  /** The library's images that match its name, the best first; none is set until one is chosen. */
  rows: BaseCatalogImageOut[];
}

export interface ComboImageUploadIn {
  /** The menu's id. Give it, or its name in `combo`. */
  id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** The photo, a JPG, PNG or WebP of 2 MB at most, in base64; it is kept as a 512 × 512 WebP. */
  data_base64: string;
}

export interface ComboListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the name or the kitchen name. */
  search?: string | null;
  /** Keep the menus whose name contains this. */
  name?: string | null;
  /** Keep the menus sold this way: service (eaten in) or goods. */
  supply_kind?: 'service' | 'goods' | null;
  /** true: only the menus on sale; false: only the withdrawn ones. */
  is_active?: boolean | null;
  /** Column to sort by; the name and the id break ties. */
  sort?: 'sort_order' | 'name' | 'price' | 'supply_kind' | 'is_active' | 'id';
  /** asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface ComboOnSaleIn {
  /** The menu's id. Give it, or its name in `combo`. */
  id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** On sale (true) or off the till (false); it stays on the list of menus. */
  is_active: boolean;
}

export interface ComboOut {
  /** The menu's id. */
  id: string;
  /** The menu's name on the till. */
  name: string;
  /** Its name on the kitchen ticket; empty: the kitchen reads its name. */
  kitchen_name: string;
  /** The closed price, before the supplements of the picks. In cents of the business's currency, with or without VAT as the business sets its prices in Sales. */
  price: number;
  /** How the menu is sold and billed: `service` = eaten in, one line at the menu's own tax category, drinks included (art. 91.Uno.2.2 LIVA); `goods` = to take away, split in one line per dish when the dishes do not share a tax category (art. 79.Dos LIVA). */
  supply_kind: 'service' | 'goods';
  /** Key of the tax category of the whole menu (e.g. `restaurant.food`); null when it has none. */
  tax_category_key: string | null;
  /** That tax category's name, as Taxes shows it; null without one. */
  tax_category_name: string | null;
  /** Its position on the list of menus and on the till. */
  sort_order: number;
  /** On sale: false keeps it on the list but off the till. */
  is_active: boolean;
  /** Shown on the menus' public page while the till offers it. */
  is_published: boolean;
  /** How many courses it has. */
  group_count: number;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created (ISO 8601, with its offset from UTC). */
  created_at: string;
  /** When it last changed (ISO 8601, with its offset from UTC). */
  updated_at: string;
}

/** Only the fields sent change. */
export interface ComboPatchIn {
  /** The menu's id. Give it, or its name in `combo`. */
  id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** New name. */
  name?: string | null;
  /** New kitchen name; empty uses the name. */
  kitchen_name?: string | null;
  /** New closed price, in cents. */
  price?: number | null;
  /** How the menu is sold and billed: `service` = eaten in, one line at the menu's own tax category, drinks included (art. 91.Uno.2.2 LIVA); `goods` = to take away, split in one line per dish when the dishes do not share a tax category (art. 79.Dos LIVA). */
  supply_kind?: 'service' | 'goods' | null;
  /** Key of the tax category of the whole menu (Taxes app, e.g. `restaurant.food`); required when eaten in. Empty clears it (only to take away). */
  tax_category_key?: string | null;
  /** New position on the list. */
  sort_order?: number | null;
  /** Put on sale (true) or withdraw from the till (false). */
  is_active?: boolean | null;
  /** Show it on the menus' public page (true) or take it off (false). */
  is_published?: boolean | null;
}

/** How the menu is left: whether it shows (published, on sale and on the till) and where. Its courses are the builder's to read. */
export interface ComboPublishedOut {
  /** The menu's id. */
  id: string;
  /** The menu's name. */
  name: string;
  /** On sale. */
  is_active: boolean;
  /** Published: shown on the menus' public page while the till offers it. */
  is_published: boolean;
  /** Whether the till offers it now: a published menu shows on the page only then. */
  sellable: boolean;
  /** The address of the menus' public page. */
  page_url: string;
}

export interface ComboRefIn {
  /** The menu's id. Give it, or its name in `combo`. */
  id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
}

export interface ComboViewOut {
  /** The menu's id. */
  id: string;
  /** The menu's name on the till. */
  name: string;
  /** Its name on the kitchen ticket; empty: the kitchen reads its name. */
  kitchen_name: string;
  /** The closed price, before the supplements of the picks. In cents of the business's currency, with or without VAT as the business sets its prices in Sales. */
  price: number;
  /** How the menu is sold and billed: `service` = eaten in, one line at the menu's own tax category, drinks included (art. 91.Uno.2.2 LIVA); `goods` = to take away, split in one line per dish when the dishes do not share a tax category (art. 79.Dos LIVA). */
  supply_kind: 'service' | 'goods';
  /** Key of the tax category of the whole menu (e.g. `restaurant.food`); null when it has none. */
  tax_category_key: string | null;
  /** That tax category's name, as Taxes shows it; null without one. */
  tax_category_name: string | null;
  /** Its position on the list of menus and on the till. */
  sort_order: number;
  /** On sale: false keeps it on the list but off the till. */
  is_active: boolean;
  /** Shown on the menus' public page while the till offers it. */
  is_published: boolean;
  /** How many courses it has. */
  group_count: number;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created (ISO 8601, with its offset from UTC). */
  created_at: string;
  /** When it last changed (ISO 8601, with its offset from UTC). */
  updated_at: string;
  /** Its courses, in the order the till asks them, each with its choices. */
  groups: GroupOut[];
  /** Whether the till offers it now. */
  sellable: boolean;
  /** Why the till does not offer it. */
  blockers: BlockerOut[];
  /** The address of the menus' public page, where every published menu the till offers shows: the same for every menu of the business. */
  page_url: string;
}

export interface ComponentOut {
  /** The id of the choice picked. */
  option_id: string;
  /** The id of the course it was picked in. */
  group_id: string;
  /** That course's name. */
  group_name: string;
  /** Id of its product (Inventory app). */
  product_id: string;
  /** Its product's name. */
  product_name: string;
  /** Its product's SKU; empty when it has none. */
  sku: string;
  /** The product's first category. */
  category_id: string | null;
  /** A service product never moves stock. */
  is_service: boolean;
  /** Picks of it in one menu. */
  quantity: number;
  /** Supplement of one pick, in cents. */
  price_delta: number;
  /** The product's catalogue price, in cents: the weight of the split. */
  catalog_price: number;
  /** The tax category of this dish in this line: its product's own, or its takeaway counterpart when the line is billed to take away. */
  tax_category_key: string | null;
  /** Its part of the menu's amount, in cents, when the menu is split. */
  amount: number | null;
  /** The options of Modifiers chosen for it, in the order chosen. */
  options: DishOptionOut[];
}

export interface CourseDishesIn {
  /** The course as the menu calls it («Starters», «Mains»), never translated. */
  group: string;
  /** Each dish this course lists, in its order: the product's SKU or name as written, never translated nor made up. */
  products: string[];
}

/** A course of that menu, and how many of its choices the till offers now. */
export interface CourseLeftOut {
  /** The course's id. */
  id: string;
  /** The course's name. */
  name: string;
  /** Its choices the till offers now: available, and their product on sale. */
  choices_on_offer: number;
}

export interface DeletedOut {
  /** The id of what was deleted. */
  id: string;
}

/** An option of a dish as ``modifier.selection.resolve`` valued it for the dish's product: Menus adds its price and splits it, and does not ask Modifiers again. */
export interface DishOptionIn {
  /** The option of Modifiers. */
  option_id: string;
  /** Its name, as the ticket prints it. */
  name: string;
  /** Its name for the kitchen. */
  kitchen_name: string;
  /** Its price in cents, per pick of the dish. */
  price_delta: number;
  /** Its own tax category, if it has one. */
  tax_category_key?: string | null;
  /** True: it taxes apart from its dish (another tax category). */
  own_line?: boolean;
  /** The allergens it adds to the dish. */
  allergens?: string[];
}

export interface DishOptionOut {
  /** The option of Modifiers. */
  option_id: string;
  /** Its name, as the ticket prints it. */
  name: string;
  /** Its name for the kitchen. */
  kitchen_name: string;
  /** Its price in cents, per pick of the dish. */
  price_delta: number;
  /** Its own tax category, as Modifiers gave it. */
  tax_category_key: string | null;
  /** True: it taxes apart from its dish (another tax category). */
  own_line: boolean;
  /** The allergens it adds to the dish. */
  allergens: string[];
  /** The tax category of its own line when the menu is split; null when it goes inside its dish. */
  line_tax_category_key: string | null;
  /** Its part of one menu's amount, in cents, when it has a line of its own. */
  amount: number | null;
}

export interface ForSaleIn {
  /** How many menus to return (1 to 50). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the menu's name. */
  search?: string | null;
}

export interface GroupIn {
  /** The menu's id. Give it, or its name in `combo`. */
  combo_id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** The course's name («Starters», «Mains», «Drink»). */
  name: string;
  /** Minimum picks: 1 or more makes the course compulsory, 0 optional. */
  min_choices?: number;
  /** Maximum picks; 0 means no limit. Never below the minimum. */
  max_choices?: number;
  /** Whether the same choice may be picked more than once (two coffees). */
  allow_repeat?: boolean;
}

export interface GroupOut {
  /** The course's id. */
  id: string;
  /** The id of the menu it is in. */
  combo_id: string;
  /** The course's name («Starters»). */
  name: string;
  /** Minimum picks: 1 or more makes the course compulsory, 0 optional. */
  min_choices: number;
  /** Maximum picks; 0 means no limit. */
  max_choices: number;
  /** Whether the same choice may be picked more than once (two coffees). */
  allow_repeat: boolean;
  /** Its position in the menu, the order the till asks the courses in. */
  sort_order: number;
  /** Its choices, in the order the till shows them. */
  options: OptionOut[];
}

/** Only the fields sent change; the ceiling is checked against what the course keeps. */
export interface GroupPatchIn {
  /** The menu's id. Give it, or its name in `combo`. */
  combo_id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** The course's id. Give it, or its name in `group` with its menu. */
  id?: string | null;
  /** The course's name inside the menu («Starters», «Drink»), when its id is not known. */
  group?: string | null;
  /** New name. */
  name?: string | null;
  /** Minimum picks: 1 or more makes the course compulsory, 0 optional. */
  min_choices?: number | null;
  /** Maximum picks; 0 means no limit. Never below the minimum. */
  max_choices?: number | null;
  /** Whether the same choice may be picked more than once (two coffees). */
  allow_repeat?: boolean | null;
}

export interface GroupRefIn {
  /** The menu's id. Give it, or its name in `combo`. */
  combo_id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** The course's id. Give it, or its name in `group` with its menu. */
  id?: string | null;
  /** The course's name inside the menu («Starters», «Drink»), when its id is not known. */
  group?: string | null;
}

export interface GroupReorderIn {
  /** The menu's id. Give it, or its name in `combo`. */
  id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** Every course of the menu, by id, in the new order. */
  group_ids: string[];
}

/** A course just added or changed, or its new choices, and how its menu is left. */
export interface GroupSavedOut {
  /** The course's id. */
  id: string;
  /** The id of the menu it is in. */
  combo_id: string;
  /** The course's name («Starters»). */
  name: string;
  /** Minimum picks: 1 or more makes the course compulsory, 0 optional. */
  min_choices: number;
  /** Maximum picks; 0 means no limit. */
  max_choices: number;
  /** Whether the same choice may be picked more than once (two coffees). */
  allow_repeat: boolean;
  /** Its position in the menu, the order the till asks the courses in. */
  sort_order: number;
  /** Its choices, in the order the till shows them. */
  options: OptionOut[];
  /** Its menu as the write leaves it, and whether the till offers it now. */
  menu_left: MenuLeftOut;
}

/** The menu a course or a choice was written in, as that write leaves it. */
export interface MenuLeftOut {
  /** The menu's id. */
  id: string;
  /** The menu's name. */
  name: string;
  /** Its courses, in their order. */
  groups: CourseLeftOut[];
  /** Whether the till offers it now. */
  sellable: boolean;
  /** Why the till does not offer it. */
  blockers: BlockerOut[];
}

export interface MenuRenewIn {
  /** The menu's id. Give it, or its name in `combo`. */
  combo_id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** Only the courses the photo lists; the others stay as they are. */
  courses: CourseDishesIn[];
  /** In cents, only when the photo shows a price other than the menu's. */
  price?: number | null;
}

export interface OptionBulkIn {
  /** The menu's id. Give it, or its name in `combo`. */
  combo_id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** The course's id. Give it, or its name in `group` with its menu. */
  group_id?: string | null;
  /** The course's name inside the menu («Starters», «Drink»), when its id is not known. */
  group?: string | null;
  /** The products to add, by id, in the order they go in (no supplement). */
  product_ids: string[];
}

export interface OptionIn {
  /** The menu's id. Give it, or its name in `combo`. */
  combo_id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** The course's id. Give it, or its name in `group` with its menu. */
  group_id?: string | null;
  /** The course's name inside the menu («Starters», «Drink»), when its id is not known. */
  group?: string | null;
  /** Id of the product (Inventory app). */
  product_id?: string | null;
  /** The product's SKU or name («Lentils»), without its id: in the person's own words, never translated. */
  product?: string | null;
  /** Supplement in cents added to the closed price when this choice is picked; negative makes it cheaper. */
  price_delta?: number;
  /** false: sold out today, kept but not offered. */
  is_available?: boolean;
  /** true: always on the menu, a dish that does not change from one day to the next; false: it changes with the day. */
  always_on_menu?: boolean;
}

export interface OptionOut {
  /** The choice's id. */
  id: string;
  /** The id of the course it is in. */
  group_id: string;
  /** Id of its product (Inventory app). */
  product_id: string;
  /** Its product's name. */
  product_name: string;
  /** Its product's SKU; empty when it has none. */
  sku: string;
  /** The product's catalogue price, in cents. */
  catalog_price: number;
  /** Supplement added to the closed price when it is picked; negative makes it cheaper. In cents of the business's currency, with or without VAT as the business sets its prices in Sales. */
  price_delta: number;
  /** false: marked sold out today in this menu, kept but not offered. */
  is_available: boolean;
  /** true: always on the menu, a dish that does not change from one day to the next; false: it changes with the day. */
  always_on_menu: boolean;
  /** Its position in the course, the order the till shows the choices in. */
  sort_order: number;
  /** offered; sold_out (marked here); product_inactive, product_sold_out, product_deleted or not_by_unit (in Inventory); untaxed (no rate to bill it at in a menu to take away). */
  status: 'offered' | 'sold_out' | 'product_inactive' | 'product_sold_out' | 'product_deleted' | 'not_by_unit' | 'untaxed';
}

/** Only the fields sent change; the choice keeps its position. */
export interface OptionPatchIn {
  /** The menu's id. Give it, or its name in `combo`. */
  combo_id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** The choice's id. Give it, or its product with its menu. */
  id?: string | null;
  /** The course of the choice, when the product is in several. */
  group_id?: string | null;
  /** The course's name inside the menu («Starters», «Drink»), when its id is not known. */
  group?: string | null;
  /** The choice's product SKU or name, without its id: in the person's own words, never translated. */
  product?: string | null;
  /** Id of the product that replaces the current one. */
  new_product_id?: string | null;
  /** SKU or name of the product that replaces the current one. */
  new_product?: string | null;
  /** Supplement in cents added to the closed price when this choice is picked; negative makes it cheaper. */
  price_delta?: number | null;
  /** false: sold out today (not offered); true: back on offer. */
  is_available?: boolean | null;
  /** true: always on the menu, a dish that does not change from one day to the next; false: it changes with the day. */
  always_on_menu?: boolean | null;
}

export interface OptionRefIn {
  /** The menu's id. Give it, or its name in `combo`. */
  combo_id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** The choice's id. Give it, or its product with its menu. */
  id?: string | null;
  /** The course of the choice, when the product is in several. */
  group_id?: string | null;
  /** The course's name inside the menu («Starters», «Drink»), when its id is not known. */
  group?: string | null;
  /** The choice's product SKU or name, without its id: in the person's own words, never translated. */
  product?: string | null;
}

export interface OptionReorderIn {
  /** The menu's id. Give it, or its name in `combo`. */
  combo_id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** The course's id. Give it, or its name in `group` with its menu. */
  group_id?: string | null;
  /** The course's name inside the menu («Starters», «Drink»), when its id is not known. */
  group?: string | null;
  /** Every choice of the course, by id, in the new order. */
  option_ids: string[];
}

/** A choice just added or changed, and how its menu is left. */
export interface OptionSavedOut {
  /** The choice's id. */
  id: string;
  /** The id of the course it is in. */
  group_id: string;
  /** Id of its product (Inventory app). */
  product_id: string;
  /** Its product's name. */
  product_name: string;
  /** Its product's SKU; empty when it has none. */
  sku: string;
  /** The product's catalogue price, in cents. */
  catalog_price: number;
  /** Supplement added to the closed price when it is picked; negative makes it cheaper. In cents of the business's currency, with or without VAT as the business sets its prices in Sales. */
  price_delta: number;
  /** false: marked sold out today in this menu, kept but not offered. */
  is_available: boolean;
  /** true: always on the menu, a dish that does not change from one day to the next; false: it changes with the day. */
  always_on_menu: boolean;
  /** Its position in the course, the order the till shows the choices in. */
  sort_order: number;
  /** offered; sold_out (marked here); product_inactive, product_sold_out, product_deleted or not_by_unit (in Inventory); untaxed (no rate to bill it at in a menu to take away). */
  status: 'offered' | 'sold_out' | 'product_inactive' | 'product_sold_out' | 'product_deleted' | 'not_by_unit' | 'untaxed';
  /** Its menu as the write leaves it, and whether the till offers it now. */
  menu_left: MenuLeftOut;
}

export interface Page_ComboOut_ {
  /** The rows of this page. */
  rows: ComboOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_SaleComboOut_ {
  /** The rows of this page. */
  rows: SaleComboOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

/** A course or a choice removed, and how its menu is left. */
export interface PartDeletedOut {
  /** The id of what was deleted. */
  id: string;
  /** Its menu as the removal leaves it, and whether the till still offers it. */
  menu_left: MenuLeftOut;
}

export interface PublicChoiceOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  id: string;
  /** The dish, as the business named its product. */
  product_name: string;
  /** What it adds to the closed price, in cents; 0: nothing. */
  price_delta: number;
}

export interface PublicComboOut {
  id: string;
  name: string;
  /** The closed price, in cents. */
  price: number;
  /** Where the Hub serves its photo; empty: none. */
  image_url: string;
  /** Its courses with something to pick, in the order they are asked. */
  groups: PublicCourseOut[];
}

export interface PublicCourseOut {
  id: string;
  /** The course («Starters»). */
  name: string;
  /** What can be picked in it today, in its order. */
  options: PublicChoiceOut[];
}

export interface PublicPageOut {
  /** The business's name, as erplora.com registered it; empty in a demo. */
  business_name: string;
  /** Where the business's own address serves its logo; empty = none. */
  logo_url: string;
  /** The published menus the till offers now, in the menus' order. */
  menus: PublicComboOut[];
}

export interface ResolveIn {
  /** The menu's id. Give it, or its name in `combo`. */
  id?: string | null;
  /** The menu's name («menu of the day»), when its id is not known. */
  combo?: string | null;
  /** What the customer picked. */
  choices?: { option_id?: string | null; product?: string | null; group?: string | null; quantity?: number; options?: DishOptionIn[] }[];
  /** The amount ordered on an open check, in cents: it is split instead of today's price, and the dishes are not asked to be on offer again. */
  amount?: number | null;
  /** How this line is sold (Ventas' order channel): dine_in is billed as eaten in, takeaway and delivery as to take away; empty follows the menu's own setting. */
  channel?: 'dine_in' | 'takeaway' | 'delivery' | null;
}

export interface ResolvedOut {
  /** The menu's id. */
  combo_id: string;
  /** The menu's name. */
  name: string;
  /** Its name on the kitchen ticket; empty: the kitchen reads its name. */
  kitchen_name: string;
  /** How this line is billed, after its channel: service (eaten in) or goods (to take away). */
  supply_kind: 'service' | 'goods';
  /** Today's closed price, in cents. */
  price: number;
  /** The supplements of the picks, in cents. */
  supplements: number;
  /** What the menu charges: the amount ordered, or price plus supplements plus the dishes' options. */
  amount: number;
  /** true: one sale line per component, each at its own tax category and amount. */
  split: boolean;
  /** The tax category of the single line; null when split. */
  tax_category_key: string | null;
  /** Each dish picked, in the order of the courses. */
  components: ComponentOut[];
}

export interface SaleComboOut {
  /** The menu's id. */
  id: string;
  /** The menu's name on the till. */
  name: string;
  /** Its name on the kitchen ticket; empty: the kitchen reads its name. */
  kitchen_name: string;
  /** The closed price, before the supplements of the picks. In cents of the business's currency, with or without VAT as the business sets its prices in Sales. */
  price: number;
  /** How it is sold: service (eaten in) or goods (to take away). */
  supply_kind: 'service' | 'goods';
  /** The tax category its single line is billed at, a menu eaten in; empty when it is split among its dishes, each at its own. */
  tax_category_key: string | null;
  /** Its position on the till. */
  sort_order: number;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** Its courses, in the order the till asks them. */
  groups: SaleGroupOut[];
}

export interface SaleGroupOut {
  /** The course's id. */
  id: string;
  /** The course's name («Starters»). */
  name: string;
  /** Minimum picks: 1 or more makes it compulsory, 0 optional. */
  min_choices: number;
  /** Maximum picks; 0 means no limit. */
  max_choices: number;
  /** Whether the same choice may be picked more than once. */
  allow_repeat: boolean;
  /** Its choices on offer now, in their order. */
  options: SaleOptionOut[];
}

export interface SaleOptionOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The choice's id. */
  id: string;
  /** Id of its product (Inventory app). */
  product_id: string;
  /** Its product's name. */
  product_name: string;
  /** Its product's SKU; empty when it has none. */
  sku: string;
  /** Supplement added to the closed price when it is picked; negative makes it cheaper. In cents of the business's currency, with or without VAT as the business sets its prices in Sales. */
  price_delta: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Creates a menu or combo at a closed price, on sale by default; its courses and their choices are added afterwards. Eaten in (service) it needs the tax category its single line is billed at; to take away (goods) each dish is billed at its own. Sent again with the same attempt_key, it answers the menu the first try made and creates nothing else. */
    'combo.combo.create': { input: ComboCreateIn; output: ComboDetailOut };
    /** Deletes a menu for good, with its courses and choices; tickets already issued keep their copy of it. A photo of its own is deleted with it once this is saved. To stop selling it for a while instead, combo.combo.set_active. */
    'combo.combo.delete': { input: ComboRefIn; output: DeletedOut };
    /** Lists the menus the till can sell now, in the till's order, with their courses and only the choices on offer in each. A menu off sale, or one that cannot be completed (a compulsory course without enough choices on offer, no active tax category to bill it at), is left out. Every menu, whatever its state, is read with combo.combo.list. */
    'combo.combo.for_sale': { input: ForSaleIn; output: Page_SaleComboOut_ };
    /** Reads one menu, named by its id or its name, with its courses and the choices of each, and whether the till offers it now and why not. Each choice brings its product, its supplement and whether it is on offer. The answer also says whether the menu is published and the address of the menus' public page. */
    'combo.combo.get': { input: ComboRefIn; output: ComboViewOut };
    /** Lists the business's menus and combos, a page at a time, with their closed price, how each is sold and whether it is on sale. Filters by a text in the name or the kitchen name, by name, by how it is sold and by whether it is on sale. Its rows bring no courses: combo.combo.get reads one menu with its courses and choices, and combo.combo.for_sale only what the till can sell now. */
    'combo.combo.list': { input: ComboListIn; output: Page_ComboOut_ };
    /** Shows a menu on the business's public page of menus, named by its id or its name; nothing else of the menu changes. Anyone opens that page without signing in and sees the published menus the till offers, as they are now. The answer says whether the menu shows there and the page's address. To take it off, combo.combo.unpublish. */
    'combo.combo.publish': { input: ComboRefIn; output: ComboPublishedOut };
    /** Changes the dishes of a menu to those of today's menu (a blackboard, a sheet) in one write, course by course, instead of one write per choice. In the courses given, the choices always on the menu stay, the others go and the products given come in, last and in the order given. Courses not given do not change, and the closed price changes only when a new one is sent. A dish Inventory lacks is created there, sold inside the menu. One whose name is like that of a product on sale, or every one when the caller may not add products or the menu has no tax category, refuses the whole change (combo.dishes_not_found), naming the product most like each, and it can be sent again with that name. */
    'combo.combo.renew': { input: MenuRenewIn; output: ComboDetailOut };
    /** Prices one menu line with what the customer picked: checks the picks of each course, adds the supplements and the dishes' options. The answer says how its VAT is billed: one line at the menu's tax category, or one line per dish with the amount split among them. It saves nothing; the till charges the line it answers. A menu that no longer exists answers 409 combo.combo_missing. */
    'combo.combo.resolve': { input: ResolveIn; output: ResolvedOut };
    /** Puts a menu on sale or takes it off the till, named by its id or its name; it stays on the list of menus and nothing else of it changes. Together with other changes of the menu, combo.combo.update. */
    'combo.combo.set_active': { input: ComboOnSaleIn; output: ComboDetailOut };
    /** Sets the image a menu shows on the till: an image of the shared library by its reference (catalog:<folder>/<name>), or empty for none. Anything else is refused before anything changes: a photo of its own only comes in with combo.combo.upload_image. A photo of its own the menu had is deleted once this is saved. Library images are proposed by combo.combo.suggest_image. */
    'combo.combo.set_image': { input: ComboImageIn; output: ComboDetailOut };
    /** Proposes images of ERPlora's shared image library for a menu's photo, the best matches for its name first, each with its title and its reference. The menu is named by its id or its name, and the library is searched by that name in either of its languages. It sets none: combo.combo.set_image does, with the reference chosen (catalog:<folder>/<name>). */
    'combo.combo.suggest_image': { input: ComboImageSuggestIn; output: ComboImageSuggestOut };
    /** Takes a menu off the business's public page of menus, named by its id or its name; it stays on the list of menus and on sale. With no menu published, the page does not exist. The answer says how the menu is left and the page's address. To show it again, combo.combo.publish. */
    'combo.combo.unpublish': { input: ComboRefIn; output: ComboPublishedOut };
    /** Changes a menu's name, kitchen name, closed price, way of selling, tax category, position, sale or publication; only the fields sent change. Changing how it is sold or its tax category changes how it is billed. To only put it on sale or take it off the till, combo.combo.set_active; to only show it on the public page or take it off, combo.combo.publish and combo.combo.unpublish. */
    'combo.combo.update': { input: ComboPatchIn; output: ComboDetailOut };
    /** Keeps a photo of the menu, a JPG, PNG or WebP of 2 MB at most, as its image. It is stored as a 512 × 512 WebP within the plan's storage and replaces the menu's image; a photo of its own it had is deleted once this is saved. */
    'combo.combo.upload_image': { input: ComboImageUploadIn; output: ComboDetailOut };
    /** Adds a course to a menu, last in its order, with how many choices a customer picks in it (one by default). A minimum of 1 or more makes it compulsory; a maximum of 0 means no limit. A menu holds up to 20 courses, each with a name of its own. The answer says how the menu is left for the till. */
    'combo.group.create': { input: GroupIn; output: GroupSavedOut };
    /** Removes a course from its menu, with its choices, named by its id or by its name and its menu. The answer says how the menu is left for the till. */
    'combo.group.delete': { input: GroupRefIn; output: PartDeletedOut };
    /** Puts the courses of a menu in a new order, the order the till asks them in; every course of the menu goes in the list, by id. Answers the menu with its courses in the new order. */
    'combo.group.reorder': { input: GroupReorderIn; output: ComboDetailOut };
    /** Changes a course's name, minimum and maximum picks, or whether a choice may repeat; only the fields sent change and it keeps its place. The maximum is checked against the minimum the course keeps. The answer says how the menu is left for the till. */
    'combo.group.update': { input: GroupPatchIn; output: GroupSavedOut };
    /** Offers several products at once as choices of one course, without supplement and in the order given; all of them go in or none does. One already in the course refuses the whole list. The answer says how the menu is left for the till. */
    'combo.option.bulk_create': { input: OptionBulkIn; output: GroupSavedOut };
    /** Offers a product of the catalogue as a choice of a course, last in its order, with an optional supplement on the menu's closed price. Only an active product sold by the unit may be a choice, once per course, and a course holds up to 40 choices. The answer says how the menu is left for the till. */
    'combo.option.create': { input: OptionIn; output: OptionSavedOut };
    /** Removes a choice from its course, named by its id or by its product and its menu. The answer says how the menu is left for the till. */
    'combo.option.delete': { input: OptionRefIn; output: PartDeletedOut };
    /** Puts the choices of a course in a new order, the order the till shows them in; every choice of the course goes in the list, by id. Answers the course with its choices in the new order. */
    'combo.option.reorder': { input: OptionReorderIn; output: GroupOut };
    /** Changes a choice: its supplement, whether it is sold out today, whether it is always on the menu, or its product; it keeps its place. Only the fields sent change. A choice is named by its id, or by its product and its menu, with its course when the product is in several. */
    'combo.option.update': { input: OptionPatchIn; output: OptionSavedOut };
    /** Nothing to send. */
    'combo.public.menu': { input: Record<string, never>; output: PublicPageOut };
    /** Downloads the QR code of the business's public page of menus, as a PNG to print or an SVG to scale. The file comes in base64, with its name, its type and the address the QR opens. */
    'combo.qr.get': { input: BaseQrFileIn; output: BaseQrOut };
  }
}
