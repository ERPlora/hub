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
  message: string;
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
  id: string;
  name: string;
  kitchen_name: string;
  price: number;
  supply_kind: 'service' | 'goods';
  tax_category_key: string | null;
  tax_category_name: string | null;
  sort_order: number;
  is_active: boolean;
  /** Shown on the menus' public page while the till offers it. */
  is_published: boolean;
  group_count: number;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  created_at: string;
  updated_at: string;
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
  id: string;
  name: string;
  kitchen_name: string;
  price: number;
  supply_kind: 'service' | 'goods';
  tax_category_key: string | null;
  tax_category_name: string | null;
  sort_order: number;
  is_active: boolean;
  /** Shown on the menus' public page while the till offers it. */
  is_published: boolean;
  group_count: number;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  created_at: string;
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
  id: string;
  name: string;
  /** On sale. */
  is_active: boolean;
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
  id: string;
  name: string;
  kitchen_name: string;
  price: number;
  supply_kind: 'service' | 'goods';
  tax_category_key: string | null;
  tax_category_name: string | null;
  sort_order: number;
  is_active: boolean;
  /** Shown on the menus' public page while the till offers it. */
  is_published: boolean;
  group_count: number;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  created_at: string;
  updated_at: string;
  groups: GroupOut[];
  /** Whether the till offers it now. */
  sellable: boolean;
  /** Why the till does not offer it. */
  blockers: BlockerOut[];
  /** The address of the menus' public page, where every published menu the till offers shows: the same for every menu of the business. */
  page_url: string;
}

export interface ComponentOut {
  option_id: string;
  group_id: string;
  group_name: string;
  product_id: string;
  product_name: string;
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
  id: string;
  name: string;
  /** Its choices the till offers now: available, and their product on sale. */
  choices_on_offer: number;
}

export interface DeletedOut {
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
  option_id: string;
  name: string;
  kitchen_name: string;
  /** Its price in cents, per pick of the dish. */
  price_delta: number;
  /** Its own tax category, as Modifiers gave it. */
  tax_category_key: string | null;
  own_line: boolean;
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
  id: string;
  combo_id: string;
  name: string;
  min_choices: number;
  max_choices: number;
  allow_repeat: boolean;
  sort_order: number;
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
  id: string;
  combo_id: string;
  name: string;
  min_choices: number;
  max_choices: number;
  allow_repeat: boolean;
  sort_order: number;
  options: OptionOut[];
  menu_left: MenuLeftOut;
}

/** The menu a course or a choice was written in, as that write leaves it. */
export interface MenuLeftOut {
  id: string;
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
  id: string;
  group_id: string;
  product_id: string;
  product_name: string;
  sku: string;
  /** The product's catalogue price, in cents. */
  catalog_price: number;
  price_delta: number;
  is_available: boolean;
  always_on_menu: boolean;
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
  id: string;
  group_id: string;
  product_id: string;
  product_name: string;
  sku: string;
  /** The product's catalogue price, in cents. */
  catalog_price: number;
  price_delta: number;
  is_available: boolean;
  always_on_menu: boolean;
  sort_order: number;
  /** offered; sold_out (marked here); product_inactive, product_sold_out, product_deleted or not_by_unit (in Inventory); untaxed (no rate to bill it at in a menu to take away). */
  status: 'offered' | 'sold_out' | 'product_inactive' | 'product_sold_out' | 'product_deleted' | 'not_by_unit' | 'untaxed';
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
  id: string;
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
  choices?: ({ option_id?: string | null; product?: string | null; group?: string | null; quantity?: number; options?: DishOptionIn[] })[];
  /** The amount ordered on an open check, in cents: it is split instead of today's price, and the dishes are not asked to be on offer again. */
  amount?: number | null;
  /** How this line is sold (Ventas' order channel): dine_in is billed as eaten in, takeaway and delivery as to take away; empty follows the menu's own setting. */
  channel?: 'dine_in' | 'takeaway' | 'delivery' | null;
}

export interface ResolvedOut {
  combo_id: string;
  name: string;
  kitchen_name: string;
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
  components: ComponentOut[];
}

export interface SaleComboOut {
  id: string;
  name: string;
  kitchen_name: string;
  price: number;
  supply_kind: 'service' | 'goods';
  /** The tax category its single line is billed at, a menu eaten in; empty when it is split among its dishes, each at its own. */
  tax_category_key: string | null;
  sort_order: number;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  groups: SaleGroupOut[];
}

export interface SaleGroupOut {
  id: string;
  name: string;
  min_choices: number;
  max_choices: number;
  allow_repeat: boolean;
  options: SaleOptionOut[];
}

export interface SaleOptionOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  id: string;
  product_id: string;
  product_name: string;
  sku: string;
  price_delta: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'combo.combo.create': { input: ComboCreateIn; output: ComboDetailOut };
    /** COMBO-F04: its photo of its own goes with it (COMBO-F14), once this is saved. */
    'combo.combo.delete': { input: ComboRefIn; output: DeletedOut };
    'combo.combo.for_sale': { input: ForSaleIn; output: Page_SaleComboOut_ };
    'combo.combo.get': { input: ComboRefIn; output: ComboViewOut };
    'combo.combo.list': { input: ComboListIn; output: Page_ComboOut_ };
    'combo.combo.publish': { input: ComboRefIn; output: ComboPublishedOut };
    /** Changes the dishes of a menu to those of today's menu, course by course, with the products of each. In those courses the choices always on the menu stay, the others not given go and the new products enter. Courses not given do not change. A dish Inventory lacks is created there; when its name is like that of a product on sale, or the caller may not add products, the whole change is refused with the most alike name. */
    'combo.combo.renew': { input: MenuRenewIn; output: ComboDetailOut };
    'combo.combo.resolve': { input: ResolveIn; output: ResolvedOut };
    'combo.combo.set_active': { input: ComboOnSaleIn; output: ComboDetailOut };
    /** COMBO-F14: an image of the library or none; anything else (a photo of its own too, which only its upload writes) is refused before anything changes. The photo of its own it let go is deleted once this is saved. */
    'combo.combo.set_image': { input: ComboImageIn; output: ComboDetailOut };
    /** Proposes images of ERPlora's shared image library for a menu's photo, named by its id or its name: the best matches for its name first, each with its title and its reference (catalog:<folder>/<name>). It sets none: combo.combo.set_image does, with the reference chosen. */
    'combo.combo.suggest_image': { input: ComboImageSuggestIn; output: ComboImageSuggestOut };
    'combo.combo.unpublish': { input: ComboRefIn; output: ComboPublishedOut };
    /** Only the fields sent change. */
    'combo.combo.update': { input: ComboPatchIn; output: ComboDetailOut };
    /** Keeps a photo of the menu, a JPG, PNG or WebP of 2 MB at most, as its image. */
    'combo.combo.upload_image': { input: ComboImageUploadIn; output: ComboDetailOut };
    'combo.group.create': { input: GroupIn; output: GroupSavedOut };
    'combo.group.delete': { input: GroupRefIn; output: PartDeletedOut };
    'combo.group.reorder': { input: GroupReorderIn; output: ComboDetailOut };
    /** Only the fields sent change; the ceiling is checked against what the course keeps. */
    'combo.group.update': { input: GroupPatchIn; output: GroupSavedOut };
    'combo.option.bulk_create': { input: OptionBulkIn; output: GroupSavedOut };
    'combo.option.create': { input: OptionIn; output: OptionSavedOut };
    'combo.option.delete': { input: OptionRefIn; output: PartDeletedOut };
    'combo.option.reorder': { input: OptionReorderIn; output: GroupOut };
    /** Only the fields sent change; the choice keeps its position. */
    'combo.option.update': { input: OptionPatchIn; output: OptionSavedOut };
    /** Nothing to send. */
    'combo.public.menu': { input: Record<string, never>; output: PublicPageOut };
    'combo.qr.get': { input: BaseQrFileIn; output: BaseQrOut };
  }
}
