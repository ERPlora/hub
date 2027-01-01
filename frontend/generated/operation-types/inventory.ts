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
  /** Colour (#rrggbb). */
  color: string;
  /** Position on the till's strip: lower first, ties by name. */
  order: number;
  /** The id of its tax category, if any. */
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
  /** New slug; an empty text makes it again from the name. */
  slug?: string | null;
  /** New description. */
  description?: string | null;
  /** New icon. */
  icon?: string | null;
  /** New colour (#rrggbb). */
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
  /** What there really is, in the product's unit: the total counted, not the difference. */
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
  /** The id of what it created. */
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
  /** Lowest stock, in each product's unit. */
  stock_min?: number | string | null;
  /** Highest stock, in each product's unit. */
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
  /** initial (the stock a product was created with), reception (goods received), sale (a paid sale or a delivered sales order), void (what a voided sale gives back), count (a stock count's difference), write_off (waste, breakage or own consumption) or refund (what a refund gives back). */
  movement_type?: 'initial' | 'reception' | 'sale' | 'void' | 'count' | 'write_off' | 'refund' | null;
  /** Part of the reference (the sale or the delivery note). */
  reference?: string | null;
  /** Only the movements of this product, by its id. */
  product_id?: string | null;
  /** Only movements made at or after this moment (ISO 8601, with its offset). */
  created_from?: string | null;
  /** Only movements made at or before this moment (ISO 8601, with its offset). */
  created_to?: string | null;
  /** Order (most recent first by default); a leading '-' reverses it. */
  sort?: 'created_at' | '-created_at' | 'movement_type' | '-movement_type' | 'qty' | '-qty' | 'stock_after' | '-stock_after';
}

export interface MovementOut {
  /** The movement's id. */
  id: string;
  /** The id of the product it moved. */
  product_id: string;
  /** The product's name. */
  product_name: string;
  /** The product's SKU. */
  sku: string;
  /** initial (the stock a product was created with), reception (goods received), sale (a paid sale or a delivered sales order), void (what a voided sale gives back), count (a stock count's difference), write_off (waste, breakage or own consumption) or refund (what a refund gives back). */
  movement_type: 'initial' | 'reception' | 'sale' | 'void' | 'count' | 'write_off' | 'refund';
  /** What the balance changed by (with its sign), in the product's unit. */
  qty: string;
  /** The balance it left, in the product's unit. */
  stock_after: string;
  /** Why (counts and write-offs). */
  reason: string;
  /** The sale (sales and voids) or the delivery note (receptions). */
  reference: string;
  /** The reference as a person reads it: for a sale, void or refund, the number of its ticket or invoice (or the sale's own number), and for a delivered sales order its number and its invoice's; empty when Inventory never learnt it; else the reference itself. */
  reference_label: string;
  /** What a unit cost when it moved, in cents of the business's currency; null when the product had no cost, when it was not noted and for whoever does not see the costs. */
  unit_cost: number | null;
  /** Who made it. */
  actor: string;
  /** No person did it (actor): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** When it was made (ISO 8601, with its offset). */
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
  /** The product's id. */
  product_id: string;
  /** The id of one of its categories. */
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
  /** Only the categories of this product, by its id. */
  product_id?: string | null;
  /** Only the products of this category, by its id. */
  category_id?: string | null;
}

export interface ProductCategoryOut {
  /** The product's id. */
  product_id: string;
  /** The id of one of its categories. */
  category_id: string;
}

export interface ProductCreateIn {
  /** The allergens it contains, by their codes, of the fourteen that must be declared (Regulation (EU) No 1169/2011, Annex II); none if it has none. */
  allergens?: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The product's name, as the till and the ticket show it. */
  name: string;
  /** The product's code; its identity, never edited afterwards. Left empty, it gets the next number of the catalog's own, from 10000. */
  sku?: string;
  /** Sale price in cents of the business's currency, tax included unless Sales' «Prices include VAT» is off (included without Sales), per price_quantity of pricing_unit. */
  price: number;
  /** Key of the tax category (Taxes app) that says how it is taxed. */
  tax_category_key: string;
  /** Cost in cents of the business's currency, per unit; only whoever sees the costs sends one. */
  cost?: number;
  /** Stock it starts with, in its unit; it leaves an 'initial' movement. */
  initial_stock?: number | string;
  /** Low-stock threshold, in its unit; null takes the business's default from the settings. */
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
  /** Categories that group it in the till, by their ids. */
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
  /** Price in cents of the business's currency, tax included unless Sales' «Prices include VAT» is off (included without Sales), per price_quantity of pricing_unit. */
  price: number;
  /** Cost in cents of the business's currency; null for whoever does not see the costs. */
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
  /** The id of its tax category. */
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
  /** The ids of its categories. */
  category_ids: string[];
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created (ISO 8601, with its offset). */
  created_at: string;
  /** When it last changed (ISO 8601, with its offset). */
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
  /** Lowest price, in cents of the business's currency, as the product keeps it. */
  price_min?: number | null;
  /** Highest price, in cents of the business's currency, as the product keeps it. */
  price_max?: number | null;
  /** Lowest stock, in each product's unit. */
  stock_min?: number | string | null;
  /** Highest stock, in each product's unit. */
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
  /** Only the products of this category, by its id. */
  category_id?: string | null;
  /** Only the products of the category with this name or slug. */
  category?: string | null;
  /** physical (has stock) or service (never has stock). */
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
  /** The id of the product the images are proposed for. */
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
  /** Price cell, as written (2,20 · 1.234,56 · 2.20 €), in the business's currency. */
  price?: string;
  /** Cost cell, as written, in the business's currency; only whoever sees the costs sends one. */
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
  /** Lowest price, in cents of the business's currency, as the product keeps it. */
  price_min?: number | null;
  /** Highest price, in cents of the business's currency, as the product keeps it. */
  price_max?: number | null;
  /** Lowest stock, in each product's unit. */
  stock_min?: number | string | null;
  /** Highest stock, in each product's unit. */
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
  /** Only the products of this category, by its id. */
  category_id?: string | null;
  /** Only the products of the category with this name or slug. */
  category?: string | null;
  /** physical (has stock) or service (never has stock). */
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
  /** Price in cents of the business's currency, tax included unless Sales' «Prices include VAT» is off (included without Sales), per price_quantity of pricing_unit. */
  price: number;
  /** Cost in cents of the business's currency; null for whoever does not see the costs. */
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
  /** The id of its tax category. */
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
  /** The ids of its categories. */
  category_ids: string[];
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created (ISO 8601, with its offset). */
  created_at: string;
  /** When it last changed (ISO 8601, with its offset). */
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
  /** Price in cents of the business's currency, tax included unless Sales' «Prices include VAT» is off (included without Sales), per price_quantity of pricing_unit. */
  price: number;
  /** Cost in cents of the business's currency; null for whoever does not see the costs. */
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
  /** The id of its tax category. */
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
  /** The ids of its categories. */
  category_ids: string[];
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created (ISO 8601, with its offset). */
  created_at: string;
  /** When it last changed (ISO 8601, with its offset). */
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
  /** New price in cents of the business's currency, tax included unless Sales' «Prices include VAT» is off (included without Sales). */
  price?: number | null;
  /** New cost in cents of the business's currency; only whoever sees the costs sends one. */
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
  /** Its categories, all of them, by their ids: replaces the ones it had. */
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
  /** The products received, 100 lines at most. */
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
  /** Cost per unit in cents of the business's currency; it becomes the product's cost, and null keeps the cost the product had. Only whoever sees the costs sends one. */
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
  /** Price in cents of the business's currency, tax included unless Sales' «Prices include VAT» is off (included without Sales), per price_quantity of pricing_unit. */
  price: number;
  /** Cost in cents of the business's currency; null for whoever does not see the costs. */
  cost: number | null;
  /** The id of its tax category. */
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
  /** Σ cost × stock of the ones in stock, in cents of the business's currency; null for whoever does not see the costs. */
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
    /** Creates many categories at once from a CSV's rows, 100 per call at most; a row whose name already exists is skipped, so repeating the file duplicates nothing. Each row's fiscal text is read as a tax category's key, name in any language or learned alias. New categories go to the end of the till's strip, and each row is reported as created, skipped or failed with its reason. */
    'inventory.category.bulk_create': { input: CategoryImportIn; output: ImportReportOut };
    /** Creates a product category for the till's strip; its slug is made from the name when not given, and without a position it goes after the last one. Repeating the call with the same attempt_key answers the category it already created. */
    'inventory.category.create': { input: CategoryCreateIn; output: CategoryOut };
    /** Deletes a category, named by its id, name or slug: its products stay in the catalog, only unlinked from it, in the same step. */
    'inventory.category.delete': { input: CategoryRefIn; output: DeletedOut };
    /** Exports to CSV the product categories that match the search and the filters: their name, slug and number of active products. */
    'inventory.category.export': { input: CategoryFiltersIn; output: ExportOut };
    /** One product category, named by its id, name or slug: its icon, colour, position on the till's strip, tax category and number of active products. */
    'inventory.category.get': { input: CategoryRefIn; output: CategoryOut };
    /** Lists the product categories with how many active products each has (sold out included), filtered by name, slug, icon, colour, product count or ids. */
    'inventory.category.list': { input: CategoryListIn; output: Page_CategoryOut_ };
    /** Puts every category of the business in a new order, the one the till's strip shows, all in one step or none. The list names each category once, by its id or name. A list that no longer matches the business's categories (one created or deleted meanwhile) or repeats one is refused whole. */
    'inventory.category.reorder': { input: CategoryReorderIn; output: CategoryReorderOut };
    /** Changes a category, named by its id, name or slug: only the fields sent change (name, slug, description, icon, colour, position or tax category). An empty slug is made again from the name, and an empty tax_category_key removes it. A category cannot be deactivated. */
    'inventory.category.update': { input: CategoryPatchIn; output: CategoryOut };
    /** The inventory settings: whether a sale may leave the stock below zero, the default low-stock threshold of new products and whether stock is tracked. */
    'inventory.config.get': { input: Record<string, never>; output: ConfigOut };
    /** Changes the inventory settings: selling without stock, the default low-stock threshold and whether stock is tracked; only the fields sent change. A product's own stock-control choice wins over the setting, and a new threshold does not touch the products that exist. */
    'inventory.config.update': { input: ConfigPatchIn; output: ConfigOut };
    /** Lists the stock ledger, newest first: receptions, sales, voids, refunds, counts, write-offs and initial stock, filtered by product, type, reference or date. The ledger is never edited. Each movement carries the quantity with its sign, the balance it left, what a unit cost then, the reason, the reference (sale or delivery note) and who made it. */
    'inventory.movement.list': { input: MovementListIn; output: Page_MovementOut_ };
    /** Creates many products at once from the rows of a CSV, 100 per call at most: each row is created, skipped because its SKU exists, or failed with its reason. Each row is checked and reported on its own; a row whose SKU a live product has is left untouched. Created products are active, physical and without categories, follow the business's stock control and are priced per one of their unit unless the row says otherwise; their stock leaves an «initial» movement. With dry_run=true every row is checked and nothing is created. */
    'inventory.product.bulk_create': { input: ProductImportIn; output: ImportReportOut };
    /** Creates a product of the catalog with its price, tax category, unit, categories and, if given, initial stock, all saved in one step or none. An empty SKU takes the catalog's next number, from 10000, and the initial stock leaves an «initial» movement in the ledger. Repeating the call with the same attempt_key answers the product it already created. */
    'inventory.product.create': { input: ProductCreateIn; output: ProductDetailOut };
    /** Deletes a product of the catalog, named by its id, SKU or name: it leaves the lists and the till, its stock movements stay and its SKU and EAN-13 are freed. A photo of its own is deleted with it; an image of the shared library stays linked, so the product shows it again if it is restored. */
    'inventory.product.delete': { input: ProductRefIn; output: DeletedOut };
    /** Exports to CSV every product that matches the search and the filters, with the headers the import reads. The cost column is left out for whoever does not see the costs. A CSV takes no photos: a template or a backup of the business, made on Settings › Data and backups › Export, takes the products with theirs. */
    'inventory.product.export': { input: ProductFiltersIn; output: ExportOut };
    /** The full detail of one product, named by its id, SKU or name: prices, cost, stock, units, tax category, categories, allergens and image. */
    'inventory.product.get': { input: ProductRefIn; output: ProductDetailOut };
    /** Lists the catalog's products with their current stock, a page at a time, filtered by search, category, status, price, stock or type. needs_tax_setup marks the ones without a tax category, which cannot be sold, and is_sold_out the ones marked sold out. is_active=true gives what the till offers; with include_sold_out=true, every active product, sold out or not. */
    'inventory.product.list': { input: ProductListIn; output: Page_ProductListRow_ };
    /** Lists the products on sale (active and not sold out) with what prices a sale line: price, cost, tax category and units, and whether a sale lowers their stock. Never their stock: inventory.product.list gives it. show_on_website narrows it to what the website's catalog shows or hides. */
    'inventory.product.list_for_sale': { input: ForSaleListIn; output: Page_SaleProductOut_ };
    /** Lists the active products with stock control at or under their low-stock threshold, the one with the least stock first. A balance at zero or below does not take a product off the till: only one marked sold out (is_sold_out) is not offered. */
    'inventory.product.list_low_stock': { input: LowStockListIn; output: Page_LowStockOut_ };
    /** Prints one barcode label of a product, named by its id, SKU or name, on the printer of the «Label» function: its name, its SKU as the barcode and its price. The label goes to the print queue, and waits_for_device says whether it waits there for a device to print it. A SKU with characters a barcode cannot carry is refused, and whoever cannot reach the print queue gets inventory.label_queue_unavailable with nothing queued. */
    'inventory.product.print_label': { input: ProductRefIn; output: PrintLabelOut };
    /** Sets the image a product shows on the till and in its lists, named by its id, SKU or name: an image of the shared library by its reference, or empty for none. The references come from inventory.product.suggest_image or base.catalog_image.search; anything else is refused before anything changes. A photo of its own is only set by uploading it, and the one it had is deleted once this is saved. */
    'inventory.product.set_image': { input: ProductImageIn; output: ProductOut };
    /** Marks a product sold out («86»: it stays active, but the till stops offering it) or puts it back on sale, named by its id, SKU or name. Sending the state it already has changes nothing. */
    'inventory.product.set_sold_out': { input: ProductSoldOutIn; output: ProductOut };
    /** Proposes images of ERPlora's shared library for a product, named by its id, SKU or name: the best matches for its name first, each with its title and reference. The library is searched by the product's name in English and Spanish, and the titles come in the request's language. It sets none: inventory.product.set_image takes the reference chosen (catalog:<folder>/<name>). */
    'inventory.product.suggest_image': { input: ProductImageSuggestIn; output: ProductImageSuggestOut };
    /** Changes a product, named by its id, SKU or name: its data, whether it is active, its stock control, its categories and whether the website shows it. Only the fields sent change, in one step, and category_ids replaces every category it had. The SKU, the type and the stock cannot be changed here, and the unit only while its stock is zero. */
    'inventory.product.update': { input: ProductPatchIn; output: ProductDetailOut };
    /** Keeps a photo of a product as its image, named by its id, SKU or name: a JPG, PNG or WebP of 2 MB at most, in base64. It is kept as a 512 × 512 WebP within the plan's storage space and replaces the image the product had, which is deleted once this is saved. */
    'inventory.product.upload_image': { input: ProductImageUploadIn; output: ProductOut };
    /** Puts a product in a category so that the till groups it there; the product by its id, SKU or name and the category by its id, name or slug. A link that is already there changes nothing (changed is false). */
    'inventory.product_category.add': { input: ProductCategoryIn; output: ProductCategoryLinkOut };
    /** Lists which categories each active product is in, as pairs of product and category ids, filtered by product, category or a search on their names. The till groups its grid by category with it. */
    'inventory.product_category.list': { input: ProductCategoryListIn; output: Page_ProductCategoryOut_ };
    /** Takes a product out of a category, the product by its id, SKU or name and the category by its id, name or slug; both stay as they are. A link that is not there changes nothing (changed is false). */
    'inventory.product_category.remove': { input: ProductCategoryIn; output: ProductCategoryLinkOut };
    /** Applies a stock count: the product's balance becomes the quantity counted, not a difference, and the ledger records the difference with the reason. Not for breakage, waste or own consumption: that is a write-off. A service has no stock and is refused. */
    'inventory.stock.count': { input: CountIn; output: ProductOut };
    /** The inventory's figures: active products with stock control, how many are in stock, out of stock, low on stock and without cost, and the stock's value at cost. Also the number of active products, services included. A negative balance never subtracts from the value, and the value is null for whoever does not see the costs. */
    'inventory.stock.get_summary': { input: Record<string, never>; output: SummaryOut };
    /** Records goods received: raises the stock of one or more products, named by id, SKU or name, with the unit cost and the delivery note's number. All lines or none: a line without a product, with a service or with a quantity off its unit's step refuses the whole. A unit cost sent becomes the product's cost. Repeating the call with the same attempt_key receives nothing again. */
    'inventory.stock.receive': { input: ReceiveIn; output: ProductsOut };
    /** Writes off stock without a sale (waste, breakage, own consumption) with its reason, lowering the product's balance with a write-off movement. A service or a product without stock control is refused, and so is more than is left unless the settings allow selling without stock. Repeating the call with the same attempt_key writes off nothing again. */
    'inventory.stock.write_off': { input: WriteOffIn; output: ProductOut };
    /** Lists the units of measure: code, name, kind (count, mass, volume or time), exact conversion factor and the step every quantity in it must fit. */
    'inventory.unit.list': { input: UnitListIn; output: Page_UnitOut_ };
  }
}
