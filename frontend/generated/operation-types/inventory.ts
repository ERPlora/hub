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

export interface BaseCustomFieldValueIn {
  /** The field's id. */
  field_id: string;
  /** The value as text: a number, a date YYYY-MM-DD, true/false, one of a select's options, or empty to clear it. */
  value: string;
}

export interface BaseCustomFieldValueOut {
  /** The field's id. */
  field_id: string;
  /** The field's name. */
  name: string;
  /** The field's type. */
  field_type: 'text' | 'number' | 'date' | 'boolean' | 'select' | 'textarea';
  /** The choices of a select field. */
  options: string[];
  /** Whether the field is required. */
  is_required: boolean;
  /** The field's place on the record. */
  sort_order: number;
  /** The record's value; empty when unset. */
  value: string;
}

export interface CategoryCreateIn {
  /** The category's name. Before creating one, look at the ones there are (inventory.category.list): they may be written in another language («Desserts» for «postres»); if one is the same, ask. */
  name: string;
  /** Lowercase with dashes; empty = made from the name. */
  slug?: string;
  /** Free description. */
  description?: string;
  /** Iconify icon (e.g. ion:wine-outline) for the till's strip. */
  icon?: string;
  /** Colour #rrggbb for the till's strip. */
  color?: string;
  /** Position on the till's strip: lower first, ties by name; empty = after the last one. */
  order?: number | null;
  /** Key of a tax category (Taxes app), optional. */
  tax_category_key?: string | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
}

export interface CategoryFiltersIn {
  /** Part of the name or the slug. */
  search?: string | null;
  /** Part of the name. */
  name?: string | null;
  /** Part of the slug. */
  slug?: string | null;
  /** This exact icon. */
  icon?: string | null;
  /** This exact colour (#rrggbb). */
  color?: string | null;
  /** At least this many active products, sold out included. */
  product_count_min?: number | null;
  /** At most this many active products, sold out included. */
  product_count_max?: number | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'name' | '-name' | 'slug' | '-slug' | 'icon' | '-icon' | 'color' | '-color' | 'product_count' | '-product_count' | 'order' | '-order';
}

export interface CategoryImportIn {
  /** The rows, at most 100 per call. */
  rows: CategoryImportRowIn[];
}

export interface CategoryImportRowIn {
  /** Line of the file, for the report. */
  line: number;
  /** Name cell. */
  name?: string;
  /** Slug cell; empty = made from the name. */
  slug?: string;
  /** Fiscal text of the file: a tax category's key, name or learned alias. */
  tax_category_key?: string;
}

export interface CategoryListIn {
  /** Part of the name or the slug. */
  search?: string | null;
  /** Part of the name. */
  name?: string | null;
  /** Part of the slug. */
  slug?: string | null;
  /** This exact icon. */
  icon?: string | null;
  /** This exact colour (#rrggbb). */
  color?: string | null;
  /** At least this many active products, sold out included. */
  product_count_min?: number | null;
  /** At most this many active products, sold out included. */
  product_count_max?: number | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'name' | '-name' | 'slug' | '-slug' | 'icon' | '-icon' | 'color' | '-color' | 'product_count' | '-product_count' | 'order' | '-order';
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Only these categories, by id (to name the categories of a product). */
  ids?: string[] | null;
}

export interface CategoryOut {
  /** The category's id. */
  id: string;
  /** Name. */
  name: string;
  /** Slug. */
  slug: string;
  /** Description. */
  description: string;
  /** Icon. */
  icon: string;
  /** Colour. */
  color: string;
  /** Position. */
  order: number;
  /** Its tax category, if any. */
  tax_category_id: string | null;
  /** Key of its tax category, if any. */
  tax_category_key: string | null;
  /** Active products in it, sold out included (what the till shows). */
  product_count: number;
}

/** Only the fields sent are changed; ``tax_category_key: ""`` clears it. A category is not deactivated. */
export interface CategoryPatchIn {
  /** The category's id. */
  id?: string | null;
  /** The category's name or slug, when its id is not known. */
  category?: string | null;
  /** New name. */
  name?: string | null;
  /** New slug. */
  slug?: string | null;
  /** New description. */
  description?: string | null;
  /** New icon. */
  icon?: string | null;
  /** New colour. */
  color?: string | null;
  /** New position on the till's strip. */
  order?: number | null;
  /** Key of the new tax category; an empty text removes it. */
  tax_category_key?: string | null;
}

export interface CategoryRefIn {
  /** The category's id. */
  id?: string | null;
  /** The category's name or slug, when its id is not known. */
  category?: string | null;
}

export interface CategoryReorderIn {
  /** Every category of the business, by id or name, in the new order. */
  categories: CategoryRefIn[];
}

export interface CategoryReorderOut {
  /** Every category, in the order saved. */
  categories: CategoryOut[];
}

export interface ConfigOut {
  /** Whether a sale lowers the stock below zero. */
  allow_sell_without_stock: boolean;
  /** Default threshold of a new product, in whole units. */
  low_stock_threshold: number;
  /** Whether the items that do not set it on their own card track their stock. */
  track_stock: boolean;
}

export interface ConfigPatchIn {
  /** True: a sale lowers the stock even if it goes below zero. False: when a sale asks for more than is left, that item's stock is not lowered (the sale is still charged), and a write-off of more than is left is refused. */
  allow_sell_without_stock?: boolean | null;
  /** Whole units: the threshold of a product created without its own. */
  low_stock_threshold?: number | null;
  /** Whether the items that do not set it on their own card track their stock. */
  track_stock?: boolean | null;
}

export interface CountIn {
  /** The product's id. */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud), first in the person's own words, never translated: a product has one name, in the language it was written in. Only if none matches may it be written in another language («Draught beer» for «caña»): then say which one you took. */
  product?: string | null;
  /** What there really is: the total counted, not the difference. */
  stock: number | string;
  /** Why (3 to 500 characters). */
  reason: string;
}

export interface DeletedOut {
  /** What was deleted. */
  id: string;
}

export interface ExportOut {
  /** Name of the file. */
  filename: string;
  /** Media type. */
  content_type: string;
  /** The CSV. */
  content: string;
}

export interface ForSaleListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the name or the SKU, in the person's own words, never translated. */
  search?: string | null;
  /** Only the ones the business shows (true) or hides (false) on its website; the till asks none. */
  show_on_website?: boolean | null;
}

export interface ImportReportOut {
  /** True: a rehearsal, nothing was created. */
  dry_run: boolean;
  /** Rows. */
  total: number;
  /** Rows that would be created (rehearsal). */
  ready: number;
  /** Rows created. */
  created: number;
  /** Rows skipped because they already existed. */
  skipped: number;
  /** Rows that failed. */
  failed: number;
  /** Each row with its outcome. */
  rows: ImportRowOut[];
}

export interface ImportRowOut {
  /** Line of the file. */
  line: number;
  /** The row's SKU (products) or name (categories). */
  key: string;
  /** ready (rehearsal), created, skipped (already existed) or failed. */
  status: 'ready' | 'created' | 'skipped' | 'failed';
  /** What it created. */
  id: string | null;
  /** Why it failed. */
  reason: string;
}

export interface LowStockListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the name or the SKU, in the person's own words, never translated. */
  search?: string | null;
  /** This exact SKU. */
  sku?: string | null;
  /** Lowest stock. */
  stock_min?: number | string | null;
  /** Highest stock. */
  stock_max?: number | string | null;
  /** Order (the one with less first by default); a leading '-' reverses it. */
  sort?: 'name' | '-name' | 'sku' | '-sku' | 'stock' | '-stock' | 'low_stock_threshold' | '-low_stock_threshold';
}

export interface LowStockOut {
  /** The product's id. */
  id: string;
  /** Name. */
  name: string;
  /** SKU. */
  sku: string;
  /** Current stock. */
  stock: string;
  /** Its threshold. */
  low_stock_threshold: string;
  /** Marked sold out: only then the till does not offer it. */
  is_sold_out: boolean;
  /** Unit of measure. */
  unit: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Quantity the price refers to. */
  price_quantity: string;
  /** Unit the price refers to. */
  pricing_unit: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
}

export interface MovementListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the product's name or SKU, or of the reference. */
  search?: string | null;
  /** initial, reception, sale, void, count, write_off or refund. */
  movement_type?: 'initial' | 'reception' | 'sale' | 'void' | 'count' | 'write_off' | 'refund' | null;
  /** Part of the reference (the sale or the delivery note). */
  reference?: string | null;
  /** Only the movements of this product. */
  product_id?: string | null;
  /** Only movements made at or after this moment. */
  created_from?: string | null;
  /** Only movements made at or before this moment. */
  created_to?: string | null;
  /** Order (most recent first by default); a leading '-' reverses it. */
  sort?: 'created_at' | '-created_at' | 'movement_type' | '-movement_type' | 'qty' | '-qty' | 'stock_after' | '-stock_after';
}

export interface MovementOut {
  /** The movement's id. */
  id: string;
  /** The product it moved. */
  product_id: string;
  /** The product's name. */
  product_name: string;
  /** The product's SKU. */
  sku: string;
  /** initial, reception, sale, void, count, write_off or refund. */
  movement_type: 'initial' | 'reception' | 'sale' | 'void' | 'count' | 'write_off' | 'refund';
  /** What the balance changed by (with its sign). */
  qty: string;
  /** The balance it left. */
  stock_after: string;
  /** Why (counts and write-offs). */
  reason: string;
  /** The sale (sales and voids) or the delivery note (receptions). */
  reference: string;
  /** The reference as a person reads it: for a sale, void or refund, the number of its ticket or invoice (or the sale's own number), and for a delivered sales order its number and its invoice's; empty when Inventory never learnt it; else the reference itself. */
  reference_label: string;
  /** What a unit cost when it moved, in cents; null when the product had no cost, when it was not noted and for whoever does not see the costs. */
  unit_cost: number | null;
  /** Who made it. */
  actor: string;
  /** No person did it (actor): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** When. */
  created_at: string;
}

export interface Page_CategoryOut_ {
  /** The rows of this page. */
  rows: CategoryOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_LowStockOut_ {
  /** The rows of this page. */
  rows: LowStockOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_MovementOut_ {
  /** The rows of this page. */
  rows: MovementOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_ProductCategoryOut_ {
  /** The rows of this page. */
  rows: ProductCategoryOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_ProductListRow_ {
  /** The rows of this page. */
  rows: ProductListRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_SaleProductOut_ {
  /** The rows of this page. */
  rows: SaleProductOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_UnitOut_ {
  /** The rows of this page. */
  rows: UnitOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

/** The barcode label put in Printing's queue. */
export interface PrintLabelOut {
  /** The print job of the label, in Printing's queue. */
  job_id: string;
  /** The printer of the «Label» function that will print it; null: none has that function, so the label waits in the queue until one does. */
  printer_name: string | null;
  /** True: nothing has come out yet, as no device that prints its printer is on now (none is set up in Printing › Devices, or the ones there gave no news in the last 90 s): it waits in the queue and prints once one is. */
  waits_for_device: boolean;
}

export interface ProductCategoryIn {
  /** The product's id. */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud), first in the person's own words, never translated: a product has one name, in the language it was written in. Only if none matches may it be written in another language («Draught beer» for «caña»): then say which one you took. */
  product?: string | null;
  /** The category's id. */
  category_id?: string | null;
  /** The category's name or slug, when its id is not known. */
  category?: string | null;
}

export interface ProductCategoryLinkOut {
  /** The product. */
  product_id: string;
  /** One of its categories. */
  category_id: string;
  /** False when nothing changed (the link was already there, or was not). */
  changed: boolean;
}

export interface ProductCategoryListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the product's name or SKU, or of the category's name. */
  search?: string | null;
  /** Only the categories of this product. */
  product_id?: string | null;
  /** Only the products of this category. */
  category_id?: string | null;
}

export interface ProductCategoryOut {
  /** The product. */
  product_id: string;
  /** One of its categories. */
  category_id: string;
}

export interface ProductCreateIn {
  /** The allergens it contains, by their codes, of the fourteen that must be declared (Regulation (EU) No 1169/2011, Annex II); none if it has none. */
  allergens?: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The product's name, as the till and the ticket show it. */
  name: string;
  /** The product's code; its identity, never edited afterwards. Left empty, it gets the next number of the catalog's own, from 10000. */
  sku?: string;
  /** Sale price in cents, per price_quantity of pricing_unit. */
  price: number;
  /** Key of the tax category (Taxes app) that says how it is taxed. */
  tax_category_key: string;
  /** Cost in cents; only whoever sees the costs sends one. */
  cost?: number;
  /** Stock it starts with; it leaves an 'initial' movement. */
  initial_stock?: number | string;
  /** Low-stock threshold; null takes the business's default from the settings. */
  low_stock_threshold?: number | string | null;
  /** Its EAN-13 barcode, if it has one. */
  ean13?: string | null;
  /** Free description. */
  description?: string;
  /** physical (has stock) or service (never has stock). */
  product_type?: 'physical' | 'service';
  /** Unit of measure of its stock and of its quantities. */
  unit?: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** The price is per this quantity (e.g. 100 for 'per 100 g'). */
  price_quantity?: number | string;
  /** The unit the price refers to; null = the product's unit. */
  pricing_unit?: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h' | null;
  /** Of a product sold by the kilo, the kilos a box of it weighs, more or less; null when it says none. */
  box_weight?: number | string | null;
  /** Whether its stock is tracked; null follows the business's setting. */
  track_stock?: boolean | null;
  /** Categories that group it in the till. */
  category_ids?: string[];
  /** Whether it is on sale; one created inactive stays out of the till until it is activated. */
  is_active?: boolean;
  /** Whether the website's catalog shows it; off, the till still sells it. */
  show_on_website?: boolean;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The custom fields' values; the ones not sent stay as they are. When sent, every required field must end up with a value. */
  field_values?: BaseCustomFieldValueIn[] | null;
}

/** One product, with the business's own fields. */
export interface ProductDetailOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The product's id. */
  id: string;
  /** Name. */
  name: string;
  /** SKU, its identity. */
  sku: string;
  /** EAN-13 barcode. */
  ean13: string | null;
  /** Description. */
  description: string;
  /** physical or service. */
  product_type: 'physical' | 'service';
  /** Price in cents, per price_quantity of pricing_unit. */
  price: number;
  /** Cost in cents; null for whoever does not see the costs. */
  cost: number | null;
  /** Current stock, in its unit. */
  stock: string;
  /** Its stock as its list shows it: the current stock while stock control applies to it, none while it does not. */
  tracked_stock: string | null;
  /** Low-stock threshold. */
  low_stock_threshold: string;
  /** Unit of measure. */
  unit: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Quantity the price refers to. */
  price_quantity: string;
  /** Unit the price refers to. */
  pricing_unit: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Of a product sold by the kilo, the kilos a box of it weighs, more or less; null when it says none. */
  box_weight: string | null;
  /** Its tax category. */
  tax_category_id: string | null;
  /** Key of its tax category. */
  tax_category_key: string | null;
  /** True: no tax category, it cannot be sold until it has one. */
  needs_tax_setup: boolean;
  /** Its own decision on stock control; null follows the business. */
  track_stock: boolean | null;
  /** Whether stock control applies to it now. */
  tracks_stock: boolean;
  /** Active: sold in the till, unless it is sold out. */
  is_active: boolean;
  /** Sold out («86»): still active, but the till does not offer it until it is back on sale. */
  is_sold_out: boolean;
  /** The status its list filters by: needs_tax_setup or sold_out while it cannot be sold, else its switch. */
  status: 'active' | 'inactive' | 'needs_tax_setup' | 'sold_out';
  /** Whether the website's catalog shows it; off, the till still sells it. */
  show_on_website: boolean;
  /** Its categories. */
  category_ids: string[];
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created. */
  created_at: string;
  /** When it last changed. */
  updated_at: string;
  /** The active custom fields with its values. */
  custom_fields: BaseCustomFieldValueOut[];
}

/** The product list's search, filters and order; the export takes the same. */
export interface ProductFiltersIn {
  /** Only records with these values in the custom fields that are a choice or a yes or no, each as <field id>:<value> (an option, true or false); the ids are in base.record_field.list. */
  field_filters?: string[];
  /** Part of the name or the SKU, or of what a text custom field says, in the person's own words, never translated. */
  search?: string | null;
  /** Part of the name, in the person's own words, never translated. */
  name?: string | null;
  /** Part of the SKU. */
  sku?: string | null;
  /** Lowest price, in cents. */
  price_min?: number | null;
  /** Highest price, in cents. */
  price_max?: number | null;
  /** Lowest stock. */
  stock_min?: number | string | null;
  /** Highest stock. */
  stock_max?: number | string | null;
  /** active or inactive (with a tax category), needs_tax_setup (no tax category: cannot be sold), or sold_out (marked sold out: the till does not offer it). */
  status?: 'active' | 'inactive' | 'needs_tax_setup' | 'sold_out' | null;
  /** Only the products on sale in the till (true: active and not sold out) or the rest (false: inactive or sold out); with include_sold_out, the active switch alone. */
  is_active?: boolean | null;
  /** With is_active: filter by the active switch alone, sold out or not (screens that configure rather than sell, such as a menu's choices). */
  include_sold_out?: boolean;
  /** Only products without (true) or with (false) a tax category. */
  needs_tax_setup?: boolean | null;
  /** Only products whose stock is (true) or is not (false) tracked. */
  tracks_stock?: boolean | null;
  /** Only the products of this category. */
  category_id?: string | null;
  /** Only the products of the category with this name or slug. */
  category?: string | null;
  /** physical or service. */
  product_type?: 'physical' | 'service' | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'name' | '-name' | 'sku' | '-sku' | 'price' | '-price' | 'stock' | '-stock' | 'created_at' | '-created_at';
}

export interface ProductImageIn {
  /** The product's id. */
  id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud), first in the person's own words, never translated: a product has one name, in the language it was written in. Only if none matches may it be written in another language («Draught beer» for «caña»): then say which one you took. */
  product?: string | null;
  /** The image the product shows: an image of the shared library by its reference, catalog:<folder>/<name> (base.catalog_image.search, inventory.product.suggest_image), or empty for none. */
  image: string;
}

export interface ProductImageSuggestIn {
  /** The product's id. */
  id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud), first in the person's own words, never translated: a product has one name, in the language it was written in. Only if none matches may it be written in another language («Draught beer» for «caña»): then say which one you took. */
  product?: string | null;
  /** How many images to propose (1 to 20). */
  limit?: number;
}

export interface ProductImageSuggestOut {
  /** The product the images are proposed for. */
  product_id: string;
  /** What was looked for in the library: the product's name. */
  query: string;
  /** The library's images that match its name, the best first; none is set until one is chosen. */
  rows: BaseCatalogImageOut[];
}

export interface ProductImageUploadIn {
  /** The product's id. */
  id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud), first in the person's own words, never translated: a product has one name, in the language it was written in. Only if none matches may it be written in another language («Draught beer» for «caña»): then say which one you took. */
  product?: string | null;
  /** The photo, a JPG, PNG or WebP of 2 MB at most, in base64; it is kept as a 512 × 512 WebP. */
  data_base64: string;
}

export interface ProductImportIn {
  /** The rows, at most 100 per call. */
  rows: ProductImportRowIn[];
  /** True rehearses: every row is checked and reported, nothing is created. */
  dry_run?: boolean;
}

/** One row of a CSV, its columns already mapped to our fields, each cell as written in the file. */
export interface ProductImportRowIn {
  /** Allergens cell: their names separated by commas, in Spanish or English (Gluten, Leche). */
  allergens?: string;
  /** Line of the file, for the report. */
  line: number;
  /** Name cell. */
  name?: string;
  /** SKU cell. */
  sku?: string;
  /** Price cell, as written (2,20 · 1.234,56 · 2.20 €). */
  price?: string;
  /** Cost cell, as written; only whoever sees the costs sends one. */
  cost?: string;
  /** Stock cell, as written. */
  stock?: string;
  /** Threshold cell, as written; empty takes the business's default. */
  low_stock_threshold?: string;
  /** EAN-13 cell. */
  ean13?: string;
  /** Description cell. */
  description?: string;
  /** Unit cell (ud, kg, g, t, l, ml, min, h); empty = ud. */
  unit?: string;
  /** Type cell: physical, or service (never has stock); empty = physical. */
  product_type?: string;
  /** Cell of the quantity the price is per (100 for 'per 100 g'), as written; empty = 1. */
  price_quantity?: string;
  /** Cell of the unit the price refers to, of the same kind as the product's; empty = the product's unit. */
  pricing_unit?: string;
  /** Key of the tax category chosen for this row's fiscal text. */
  tax_category_key?: string;
  /** What the row says of the custom fields; no required one is asked for. */
  field_values?: BaseCustomFieldValueIn[];
}

export interface ProductListIn {
  /** Only records with these values in the custom fields that are a choice or a yes or no, each as <field id>:<value> (an option, true or false); the ids are in base.record_field.list. */
  field_filters?: string[];
  /** Part of the name or the SKU, or of what a text custom field says, in the person's own words, never translated. */
  search?: string | null;
  /** Part of the name, in the person's own words, never translated. */
  name?: string | null;
  /** Part of the SKU. */
  sku?: string | null;
  /** Lowest price, in cents. */
  price_min?: number | null;
  /** Highest price, in cents. */
  price_max?: number | null;
  /** Lowest stock. */
  stock_min?: number | string | null;
  /** Highest stock. */
  stock_max?: number | string | null;
  /** active or inactive (with a tax category), needs_tax_setup (no tax category: cannot be sold), or sold_out (marked sold out: the till does not offer it). */
  status?: 'active' | 'inactive' | 'needs_tax_setup' | 'sold_out' | null;
  /** Only the products on sale in the till (true: active and not sold out) or the rest (false: inactive or sold out); with include_sold_out, the active switch alone. */
  is_active?: boolean | null;
  /** With is_active: filter by the active switch alone, sold out or not (screens that configure rather than sell, such as a menu's choices). */
  include_sold_out?: boolean;
  /** Only products without (true) or with (false) a tax category. */
  needs_tax_setup?: boolean | null;
  /** Only products whose stock is (true) or is not (false) tracked. */
  tracks_stock?: boolean | null;
  /** Only the products of this category. */
  category_id?: string | null;
  /** Only the products of the category with this name or slug. */
  category?: string | null;
  /** physical or service. */
  product_type?: 'physical' | 'service' | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'name' | '-name' | 'sku' | '-sku' | 'price' | '-price' | 'stock' | '-stock' | 'created_at' | '-created_at';
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
}

/** A product as the list shows it, with its custom fields for the download. */
export interface ProductListRow {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The product's id. */
  id: string;
  /** Name. */
  name: string;
  /** SKU, its identity. */
  sku: string;
  /** EAN-13 barcode. */
  ean13: string | null;
  /** Description. */
  description: string;
  /** physical or service. */
  product_type: 'physical' | 'service';
  /** Price in cents, per price_quantity of pricing_unit. */
  price: number;
  /** Cost in cents; null for whoever does not see the costs. */
  cost: number | null;
  /** Current stock, in its unit. */
  stock: string;
  /** Its stock as its list shows it: the current stock while stock control applies to it, none while it does not. */
  tracked_stock: string | null;
  /** Low-stock threshold. */
  low_stock_threshold: string;
  /** Unit of measure. */
  unit: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Quantity the price refers to. */
  price_quantity: string;
  /** Unit the price refers to. */
  pricing_unit: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Of a product sold by the kilo, the kilos a box of it weighs, more or less; null when it says none. */
  box_weight: string | null;
  /** Its tax category. */
  tax_category_id: string | null;
  /** Key of its tax category. */
  tax_category_key: string | null;
  /** True: no tax category, it cannot be sold until it has one. */
  needs_tax_setup: boolean;
  /** Its own decision on stock control; null follows the business. */
  track_stock: boolean | null;
  /** Whether stock control applies to it now. */
  tracks_stock: boolean;
  /** Active: sold in the till, unless it is sold out. */
  is_active: boolean;
  /** Sold out («86»): still active, but the till does not offer it until it is back on sale. */
  is_sold_out: boolean;
  /** The status its list filters by: needs_tax_setup or sold_out while it cannot be sold, else its switch. */
  status: 'active' | 'inactive' | 'needs_tax_setup' | 'sold_out';
  /** Whether the website's catalog shows it; off, the till still sells it. */
  show_on_website: boolean;
  /** Its categories. */
  category_ids: string[];
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created. */
  created_at: string;
  /** When it last changed. */
  updated_at: string;
  /** Its value in each active custom field that has one, by the field's id. */
  field_values: Record<string, string>;
}

export interface ProductOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The product's id. */
  id: string;
  /** Name. */
  name: string;
  /** SKU, its identity. */
  sku: string;
  /** EAN-13 barcode. */
  ean13: string | null;
  /** Description. */
  description: string;
  /** physical or service. */
  product_type: 'physical' | 'service';
  /** Price in cents, per price_quantity of pricing_unit. */
  price: number;
  /** Cost in cents; null for whoever does not see the costs. */
  cost: number | null;
  /** Current stock, in its unit. */
  stock: string;
  /** Its stock as its list shows it: the current stock while stock control applies to it, none while it does not. */
  tracked_stock: string | null;
  /** Low-stock threshold. */
  low_stock_threshold: string;
  /** Unit of measure. */
  unit: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Quantity the price refers to. */
  price_quantity: string;
  /** Unit the price refers to. */
  pricing_unit: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Of a product sold by the kilo, the kilos a box of it weighs, more or less; null when it says none. */
  box_weight: string | null;
  /** Its tax category. */
  tax_category_id: string | null;
  /** Key of its tax category. */
  tax_category_key: string | null;
  /** True: no tax category, it cannot be sold until it has one. */
  needs_tax_setup: boolean;
  /** Its own decision on stock control; null follows the business. */
  track_stock: boolean | null;
  /** Whether stock control applies to it now. */
  tracks_stock: boolean;
  /** Active: sold in the till, unless it is sold out. */
  is_active: boolean;
  /** Sold out («86»): still active, but the till does not offer it until it is back on sale. */
  is_sold_out: boolean;
  /** The status its list filters by: needs_tax_setup or sold_out while it cannot be sold, else its switch. */
  status: 'active' | 'inactive' | 'needs_tax_setup' | 'sold_out';
  /** Whether the website's catalog shows it; off, the till still sells it. */
  show_on_website: boolean;
  /** Its categories. */
  category_ids: string[];
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created. */
  created_at: string;
  /** When it last changed. */
  updated_at: string;
}

/** Only the fields sent are changed; ``null`` removes ``box_weight`` and leaves any other as it is; ``ean13: ""`` clears it. The SKU (the product's identity), the type and the stock are not editable: sending them is a 422. */
export interface ProductPatchIn {
  /** Its allergens, all of them, by their codes: they replace the ones it had; an empty list leaves it with none. */
  allergens?: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[] | null;
  /** The product's id. */
  id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud), first in the person's own words, never translated: a product has one name, in the language it was written in. Only if none matches may it be written in another language («Draught beer» for «caña»): then say which one you took. */
  product?: string | null;
  /** New name. */
  name?: string | null;
  /** New price in cents. */
  price?: number | null;
  /** New cost in cents; only whoever sees the costs sends one. */
  cost?: number | null;
  /** New low-stock threshold. */
  low_stock_threshold?: number | string | null;
  /** New EAN-13; an empty text removes it. */
  ean13?: string | null;
  /** New description. */
  description?: string | null;
  /** Key of the new tax category; it cannot be emptied. */
  tax_category_key?: string | null;
  /** Activate (true) or deactivate (false) it. */
  is_active?: boolean | null;
  /** New unit of measure; only while its stock is zero. */
  unit?: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h' | null;
  /** New quantity the price refers to. */
  price_quantity?: number | string | null;
  /** New unit the price refers to. */
  pricing_unit?: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h' | null;
  /** Of a product sold by the kilo, the kilos a box of it weighs, more or less; null when it says none. Sent as null, it is removed. */
  box_weight?: number | string | null;
  /** Track (true) or stop tracking (false) its stock. */
  track_stock?: boolean | null;
  /** Whether the website's catalog shows it; off, the till still sells it. */
  show_on_website?: boolean | null;
  /** Its categories, all of them: replaces the ones it had. */
  category_ids?: string[] | null;
  /** The custom fields' values; the ones not sent stay as they are. When sent, every required field must end up with a value. */
  field_values?: BaseCustomFieldValueIn[] | null;
}

export interface ProductRefIn {
  /** The product's id. */
  id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud), first in the person's own words, never translated: a product has one name, in the language it was written in. Only if none matches may it be written in another language («Draught beer» for «caña»): then say which one you took. */
  product?: string | null;
}

export interface ProductSoldOutIn {
  /** The product's id. */
  id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud), first in the person's own words, never translated: a product has one name, in the language it was written in. Only if none matches may it be written in another language («Draught beer» for «caña»): then say which one you took. */
  product?: string | null;
  /** True: sold out («86»), the till stops offering it; false: back on sale. */
  sold_out: boolean;
}

export interface ProductsOut {
  /** The products, as they are now. */
  rows: ProductOut[];
}

export interface ReceiveIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The products received. */
  items: ReceiveLineIn[];
  /** The delivery note's number. */
  reference?: string;
}

export interface ReceiveLineIn {
  /** The product's id. */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud), first in the person's own words, never translated: a product has one name, in the language it was written in. Only if none matches may it be written in another language («Draught beer» for «caña»): then say which one you took. */
  product?: string | null;
  /** Quantity received, in the product's unit. */
  qty: number | string;
  /** Cost per unit in cents; null keeps the cost the product had. Only whoever sees the costs sends one. */
  unit_cost?: number | null;
}

/** What the till needs to price and sell a product; never its stock. */
export interface SaleProductOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The product's id. */
  id: string;
  /** Name, as the ticket and the kitchen read it. */
  name: string;
  /** Description, as the website's catalog shows it under the name. */
  description: string;
  /** SKU. */
  sku: string;
  /** physical or service. */
  product_type: 'physical' | 'service';
  /** Price in cents, per price_quantity of pricing_unit. */
  price: number;
  /** Cost in cents; null for whoever does not see the costs. */
  cost: number | null;
  /** Its tax category. */
  tax_category_id: string | null;
  /** Key of its tax category. */
  tax_category_key: string | null;
  /** True: it cannot be sold until it has a tax category. */
  needs_tax_setup: boolean;
  /** Unit of measure. */
  unit: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Quantity the price refers to. */
  price_quantity: string;
  /** Unit the price refers to. */
  pricing_unit: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Whether a sale lowers its stock. */
  tracks_stock: boolean;
  /** Whether the website's catalog shows it; off, the till still sells it. */
  show_on_website: boolean;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
}

export interface SummaryOut {
  /** Active articles with stock control. */
  products_tracked: number;
  /** Of them, with stock above zero. */
  products_in_stock: number;
  /** Of them, at zero or below. */
  products_out_of_stock: number;
  /** Of them, at or under their threshold. */
  products_low_stock: number;
  /** Of them, without a cost: the value is partial. */
  products_without_cost: number;
  /** Σ cost × stock of the ones in stock, in cents; null for whoever does not see the costs. */
  stock_value: number | null;
  /** Every active product, services included. */
  active_products: number;
}

export interface UnitListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the code or the name of the unit. */
  search?: string | null;
}

export interface UnitOut {
  /** Code. */
  code: 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Name, in the request's language. */
  name: string;
  /** count, mass, volume or time. */
  category: string;
  /** Numerator of the exact factor towards the reference unit of its category. */
  factor_num: number;
  /** Denominator of that factor (1 min = 1/60 h). */
  factor_den: number;
  /** The step every quantity in this unit is a multiple of. */
  increment: string;
  /** Whether it is the reference unit of its category. */
  is_reference: boolean;
}

export interface WriteOffIn {
  /** The product's id. */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud), first in the person's own words, never translated: a product has one name, in the language it was written in. Only if none matches may it be written in another language («Draught beer» for «caña»): then say which one you took. */
  product?: string | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** Quantity written off, in the product's unit. */
  qty: number | string;
  /** Why: waste, breakage, own consumption… (3 to 500 characters). */
  reason: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** The fiscal text of a row is read by Taxes (key, name in any language or learned alias), all first. */
    'inventory.category.bulk_create': { input: CategoryImportIn; output: ImportReportOut };
    'inventory.category.create': { input: CategoryCreateIn; output: CategoryOut };
    /** Logical, and every product linked to it (active or not) is unlinked in the same step. */
    'inventory.category.delete': { input: CategoryRefIn; output: DeletedOut };
    'inventory.category.export': { input: CategoryFiltersIn; output: ExportOut };
    'inventory.category.get': { input: CategoryRefIn; output: CategoryOut };
    'inventory.category.list': { input: CategoryListIn; output: Page_CategoryOut_ };
    /** INVENTORY-F37: every category to the place it holds in the new order, all in one step or none. A list that no longer matches the business's categories (one created or deleted meanwhile) or repeats one is refused whole. */
    'inventory.category.reorder': { input: CategoryReorderIn; output: CategoryReorderOut };
    /** Only the fields sent are changed; ``tax_category_key: ""`` clears it. A category is not deactivated. */
    'inventory.category.update': { input: CategoryPatchIn; output: CategoryOut };
    'inventory.config.get': { input: Record<string, never>; output: ConfigOut };
    /** One row per business; changing the threshold does not touch the products that exist. */
    'inventory.config.update': { input: ConfigPatchIn; output: ConfigOut };
    'inventory.movement.list': { input: MovementListIn; output: Page_MovementOut_ };
    /** Each row is checked on its own and reported; a row whose SKU a live product has is skipped untouched. Created rows are active products that follow the business's stock control, without categories, «physical» and priced by one of their unit unless the row says otherwise; their stock leaves an «initial» movement. The rehearsal (``dry_run``) writes nothing. */
    'inventory.product.bulk_create': { input: ProductImportIn; output: ImportReportOut };
    /** Saved whole or not at all: the product, its categories and its initial stock (an «initial» movement). */
    'inventory.product.create': { input: ProductCreateIn; output: ProductDetailOut };
    /** INVENTORY-F04: its movements stay; its photo of its own goes with it (INVENTORY-F31), once this is saved. An image of the library is ERPlora's, not the business's: it stays, so that restoring it (INVENTORY-F34) shows it. */
    'inventory.product.delete': { input: ProductRefIn; output: DeletedOut };
    /** Exports to CSV every product that matches the search and the filters, with the headers the import reads. A CSV takes no photos: a template or a backup of the business, made on Settings › Data and backups › Export, takes the products with theirs. */
    'inventory.product.export': { input: ProductFiltersIn; output: ExportOut };
    'inventory.product.get': { input: ProductRefIn; output: ProductDetailOut };
    'inventory.product.list': { input: ProductListIn; output: Page_ProductListRow_ };
    'inventory.product.list_for_sale': { input: ForSaleListIn; output: Page_SaleProductOut_ };
    'inventory.product.list_low_stock': { input: LowStockListIn; output: Page_LowStockOut_ };
    /** Prints the barcode label of a product (its name, its SKU as the code and its price) on the printer of the label function, named by its id, SKU or name; each call prints one label. waits_for_device tells whether it waits in the queue for a device to print it. */
    'inventory.product.print_label': { input: ProductRefIn; output: PrintLabelOut };
    /** INVENTORY-F30: an image of the library or none; anything else (a photo of its own too, which only its upload writes) is refused before anything changes. The photo of its own it let go is deleted once this is saved. */
    'inventory.product.set_image': { input: ProductImageIn; output: ProductOut };
    /** INVENTORY-F29: the till's catalog (INVENTORY-F27) re-runs on the event; no change, no event. */
    'inventory.product.set_sold_out': { input: ProductSoldOutIn; output: ProductOut };
    /** Proposes images of ERPlora's shared image library for a product's photo, named by its id, SKU or name: the best matches for its name first, each with its title and its reference (catalog:<folder>/<name>). It sets none: inventory.product.set_image does, with the reference chosen. */
    'inventory.product.suggest_image': { input: ProductImageSuggestIn; output: ProductImageSuggestOut };
    /** Changes only the fields sent, with its categories, in one step; no change, no event. */
    'inventory.product.update': { input: ProductPatchIn; output: ProductDetailOut };
    /** Keeps a photo of the product, a JPG, PNG or WebP of 2 MB at most, as its image. */
    'inventory.product.upload_image': { input: ProductImageUploadIn; output: ProductOut };
    'inventory.product_category.add': { input: ProductCategoryIn; output: ProductCategoryLinkOut };
    'inventory.product_category.list': { input: ProductCategoryListIn; output: Page_ProductCategoryOut_ };
    'inventory.product_category.remove': { input: ProductCategoryIn; output: ProductCategoryLinkOut };
    'inventory.stock.count': { input: CountIn; output: ProductOut };
    /** The panel's figures over the active articles with stock control; a negative balance never subtracts. */
    'inventory.stock.get_summary': { input: Record<string, never>; output: SummaryOut };
    /** All lines or none: a line without a product, with a service or off its unit's step refuses the whole. */
    'inventory.stock.receive': { input: ReceiveIn; output: ProductsOut };
    'inventory.stock.write_off': { input: WriteOffIn; output: ProductOut };
    'inventory.unit.list': { input: UnitListIn; output: Page_UnitOut_ };
  }
}
