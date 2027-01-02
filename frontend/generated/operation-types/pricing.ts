// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface CatalogRecordOut {
  /** Its id. */
  id: string;
  /** Its name, as its own app says it. */
  name: string;
}

/** One record of another app a price list, a price or a rule points at, by its id: exactly one. */
export interface CatalogRefIn {
  /** The service's id (Services). */
  service_id?: string | null;
  /** The category's id (Inventory). */
  category_id?: string | null;
  /** The customer group's id (Customers). */
  customer_group_id?: string | null;
}

export interface Page_PriceItemOut_ {
  /** The rows of this page. */
  rows: PriceItemOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_PriceListOut_ {
  /** The rows of this page. */
  rows: PriceListOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_RuleOut_ {
  /** The rows of this page. */
  rows: RuleOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

/** One price as the list shows it, and how it is named outside its list. */
export interface PriceItemDetailOut {
  /** The price's id. */
  id: string;
  /** The price list's id. */
  price_list_id: string;
  /** The list's code. */
  price_list_code: string;
  /** The list's name. */
  price_list_name: string;
  /** product or service. */
  kind: 'product' | 'service';
  /** The product's id (Inventory). */
  product_id: string | null;
  /** The service's id (Services). */
  service_id: string | null;
  /** The article's name. */
  name: string;
  /** The product's SKU; null for a service. */
  sku: string | null;
  /** The product's unit (ud, kg…); null for a service. */
  unit: string | null;
  /** How much of pricing_unit both prices are for; null for a service. */
  price_quantity: string | null;
  /** The unit both prices are for (kg for a price per kilo); null for a service. */
  pricing_unit: string | null;
  /** The catalog's price in cents (Inventory); null for a service. */
  base_price: number | null;
  /** From this quantity on (in the product's unit; a service: units); 1 by default. */
  min_quantity: string;
  /** Price in cents of the list's currency (12.50 = 1250), for the same quantity the catalog's price is for. */
  price: number;
  /** The currency of its list, the one its price is in (ISO 4217). */
  currency: string;
  /** Its last change. */
  updated_at: string;
  /** How it is named outside its list, in the reader's language: its article, its list and, from a quantity on, that quantity (e.g. «Shampoo · VIP prices · from 10»). */
  label: string;
}

export interface PriceItemIdIn {
  /** The price's id. */
  id: string;
}

export interface PriceItemIn {
  /** The service's id (Services). */
  service_id?: string | null;
  /** The service's name, when its id is not known. */
  service?: string | null;
  /** The product's id (Inventory). */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known. */
  product?: string | null;
  /** The price list's id. */
  price_list_id?: string | null;
  /** The price list's code or name (e.g. WHOLESALE, «VIP members»), when its id is not known. */
  price_list?: string | null;
  /** Price in cents of the list's currency (12.50 = 1250), for the same quantity the catalog's price is for. */
  price: number;
  /** From this quantity on (in the product's unit; a service: units); 1 by default. */
  min_quantity?: number | string;
}

export interface PriceItemListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Only the prices of this list. The price list's id. */
  price_list_id?: string | null;
  /** Only the prices of this list. The price list's code or name (e.g. WHOLESALE, «VIP members»), when its id is not known. */
  price_list?: string | null;
  /** Only this product's prices, in every list. */
  product_id?: string | null;
  /** Only this service's prices, in every list. */
  service_id?: string | null;
  /** Only products or only services. */
  kind?: 'product' | 'service' | null;
  /** Free text to search. Product name or SKU, or service name. */
  search?: string | null;
  /** The column to order by; the from quantity and the id break ties. */
  sort?: 'name' | 'min_quantity' | 'price';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface PriceItemOut {
  /** The price's id. */
  id: string;
  /** The price list's id. */
  price_list_id: string;
  /** The list's code. */
  price_list_code: string;
  /** The list's name. */
  price_list_name: string;
  /** product or service. */
  kind: 'product' | 'service';
  /** The product's id (Inventory). */
  product_id: string | null;
  /** The service's id (Services). */
  service_id: string | null;
  /** The article's name. */
  name: string;
  /** The product's SKU; null for a service. */
  sku: string | null;
  /** The product's unit (ud, kg…); null for a service. */
  unit: string | null;
  /** How much of pricing_unit both prices are for; null for a service. */
  price_quantity: string | null;
  /** The unit both prices are for (kg for a price per kilo); null for a service. */
  pricing_unit: string | null;
  /** The catalog's price in cents (Inventory); null for a service. */
  base_price: number | null;
  /** From this quantity on (in the product's unit; a service: units); 1 by default. */
  min_quantity: string;
  /** Price in cents of the list's currency (12.50 = 1250), for the same quantity the catalog's price is for. */
  price: number;
  /** The currency of its list, the one its price is in (ISO 4217). */
  currency: string;
  /** Its last change. */
  updated_at: string;
}

/** Changes only the fields sent. */
export interface PriceItemPatchIn {
  /** The price's id. */
  id: string;
  /** Price in cents of the list's currency (12.50 = 1250), for the same quantity the catalog's price is for. */
  price?: number | null;
  /** From this quantity on (in the product's unit; a service: units); 1 by default. */
  min_quantity?: number | string | null;
}

/** A price by its id, or by its list, its article and its from quantity (1 if not said). */
export interface PriceItemRefIn {
  /** The price's id. */
  id?: string | null;
  /** The price list's id. */
  price_list_id?: string | null;
  /** The price list's code or name (e.g. WHOLESALE, «VIP members»), when its id is not known. */
  price_list?: string | null;
  /** The service's id (Services). */
  service_id?: string | null;
  /** The service's name, when its id is not known. */
  service?: string | null;
  /** The product's id (Inventory). */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known. */
  product?: string | null;
  /** From this quantity on (in the product's unit; a service: units); 1 by default. */
  min_quantity?: number | string;
}

export interface PriceListDefaultIn {
  /** The price list's id. */
  id?: string | null;
  /** The price list's code or name (e.g. WHOLESALE, «VIP members»), when its id is not known. */
  price_list?: string | null;
  /** true makes it the general list; false takes the mark off it. */
  is_default?: boolean;
}

export interface PriceListDeletedOut {
  /** The price list's id. */
  id: string;
  /** The code it had, free now for a new price list. */
  code: string;
}

export interface PriceListIn {
  /** Short code, unique in the business whatever its case (e.g. VIP). */
  code: string;
  /** The name people see (e.g. «VIP members»). */
  name: string;
  /** Currency of its prices, ISO 4217 with two decimals; the business's (its country's) by default. */
  currency?: string | null;
  /** Whether its prices already carry the tax: true (included), false (added on top, B2B), or null to sell as the business does. */
  tax_included?: boolean | null;
  /** Id of the customer group whose members get it; null for nobody's group. */
  customer_group_id?: string | null;
  /** Name of the customer group (e.g. VIP), when its id is not known. */
  customer_group?: string | null;
  /** First day it applies (YYYY-MM-DD, included); null = since always. */
  valid_from?: string | null;
  /** Last day it applies (YYYY-MM-DD, included); null = with no end. */
  valid_until?: string | null;
  /** Whether it is the general list, for every customer (only one is; it has no group). */
  is_default?: boolean;
}

export interface PriceListListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Free text to search. Code or name. */
  search?: string | null;
  /** Part of the code. */
  code?: string | null;
  /** Part of the name. */
  name?: string | null;
  /** Part of the currency code. */
  currency?: string | null;
  /** Only the lists of this customer group. */
  customer_group_id?: string | null;
  /** Only the lists whose prices carry the tax (included), not (excluded), or as the business. */
  tax_basis?: 'included' | 'excluded' | 'business' | null;
  /** Which ones: active (default), inactive or all. */
  status?: 'active' | 'inactive' | 'all';
  /** The column to order by; the code and the id break ties. */
  sort?: 'code' | 'name' | 'currency' | 'customer_group_name' | 'tax_included';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface PriceListOut {
  /** The price list's id. */
  id: string;
  /** Short code, unique in the business whatever its case (e.g. VIP). */
  code: string;
  /** The name people see (e.g. «VIP members»). */
  name: string;
  /** Currency of its prices, ISO 4217 with two decimals; the business's (its country's) by default. */
  currency: string;
  /** Whether its prices already carry the tax: true (included), false (added on top, B2B), or null to sell as the business does. */
  tax_included: boolean | null;
  /** Id of the customer group whose members get it; null for nobody's group. */
  customer_group_id: string | null;
  /** The group's name; null without group or if it was deleted. */
  customer_group_name: string | null;
  /** Who it is for, in the reader's words: «Everybody», its group or «Deleted group»; empty for nobody's. */
  group_label: string;
  /** First day it applies (YYYY-MM-DD, included); null = since always. */
  valid_from: string | null;
  /** Last day it applies (YYYY-MM-DD, included); null = with no end. */
  valid_until: string | null;
  /** The days it applies, in the reader's words («Always», «From Jul 1, 2026»). */
  validity: string;
  /** Whether it is the general list, for every customer (only one is; it has no group). */
  is_default: boolean;
  /** Whether it applies to new sales. */
  is_active: boolean;
  /** How many prices it has. */
  item_count: number;
  /** Its last change. */
  updated_at: string;
}

/** Changes only the fields sent; ``null`` empties the group, the tax basis or a day. */
export interface PriceListPatchIn {
  /** The price list's id. */
  id?: string | null;
  /** The price list's code or name (e.g. WHOLESALE, «VIP members»), when its id is not known. */
  price_list?: string | null;
  /** Short code, unique in the business whatever its case (e.g. VIP). */
  code?: string | null;
  /** The name people see (e.g. «VIP members»). */
  name?: string | null;
  /** Currency of its prices, ISO 4217 with two decimals; the business's (its country's) by default. */
  currency?: string | null;
  /** Whether its prices already carry the tax: true (included), false (added on top, B2B), or null to sell as the business does. */
  tax_included?: boolean | null;
  /** Id of the customer group whose members get it; null for nobody's group. */
  customer_group_id?: string | null;
  /** Name of the customer group (e.g. VIP), when its id is not known. */
  customer_group?: string | null;
  /** First day it applies (YYYY-MM-DD, included); null = since always. */
  valid_from?: string | null;
  /** Last day it applies (YYYY-MM-DD, included); null = with no end. */
  valid_until?: string | null;
}

export interface PriceListRefIn {
  /** The price list's id. */
  id?: string | null;
  /** The price list's code or name (e.g. WHOLESALE, «VIP members»), when its id is not known. */
  price_list?: string | null;
}

/** The price removed, by its id, and what its article costs on that list now, read after removing it. */
export interface PriceRemovedOut {
  /** The id of what was removed. */
  id: string;
  /** The article's name. */
  name: string;
  /** What the article costs on that list now, in cents, from the same quantity: a lower quantity of that list, on a customer group's list the general list's, or else the catalog's; null when it cannot be read (a service with Services off). */
  price_now: number | null;
  /** The name of the list price_now comes from; null = the catalog's. */
  price_now_list: string | null;
  /** The currency of price_now (ISO 4217). */
  currency: string;
}

export interface ResolveIn {
  /** The service's id (Services). */
  service_id?: string | null;
  /** The service's name, when its id is not known. */
  service?: string | null;
  /** The product's id (Inventory). */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known. */
  product?: string | null;
  /** The customer's id (Customers); none for a sale without customer. */
  customer_id?: string | null;
  /** The customer's name, phone or email, when the id is not known. */
  customer?: string | null;
  /** The quantity of the line, in the article's unit; 1 by default. */
  quantity?: number | string;
  /** Whether the sale's prices carry the tax (true by default, as a till's do): only the lists of that basis, or that follow the business, compete; prices of different bases are never compared. */
  tax_included?: boolean;
  /** The moment of the sale, with its time zone; now by default. Its day decides the dates. */
  when?: string | null;
  /** Only this price list. The price list's id. */
  price_list_id?: string | null;
  /** Only this price list. The price list's code or name (e.g. WHOLESALE, «VIP members»), when its id is not known. */
  price_list?: string | null;
}

export interface ResolveOut {
  /** product or service. */
  kind: 'product' | 'service';
  /** The product's id (Inventory). */
  product_id: string | null;
  /** The service's id (Services). */
  service_id: string | null;
  /** The article's name. */
  name: string;
  /** The quantity of the line. */
  quantity: string;
  /** The business day the dates were read on. */
  date: string;
  /** The catalog's price in cents. */
  base_price: number;
  /** The price the line takes, in cents: the list's, or the catalog's. */
  unit_price: number;
  /** The list the price comes from; null = the catalog's. */
  price_list_id: string | null;
  /** That list's code. */
  price_list_code: string | null;
  /** That list's name. */
  price_list_name: string | null;
  /** Whether that list's prices carry the tax; null = as the business sells. */
  tax_included: boolean | null;
  /** The currency of the price. */
  currency: string;
  /** Price × quantity (in the unit of the price), in cents, half up. */
  line_amount: number;
  /** Cents the rule takes off the line; 0 without rule. */
  discount: number;
  /** The rule that gives the discount; null = none. */
  rule_id: string | null;
  /** That rule's code. */
  rule_code: string | null;
  /** That rule's name. */
  rule_name: string | null;
  /** That rule's type. */
  rule_type: 'percent' | 'fixed' | 'buy_x_get_y' | 'tiered' | null;
  /** The percent that rule takes off the line, as it is written in it: its own or its tier's; null = none, or a rule that is not a percent. */
  rule_percent: string | null;
  /** The line after the discount, in cents. */
  total: number;
}

export interface RuleDeletedOut {
  /** The discount rule's id. */
  id: string;
  /** The code it had, free now for a new discount rule. */
  code: string;
}

export interface RuleIn {
  /** Short code, unique in the business whatever its case (e.g. VIP). */
  code: string;
  /** The name people see (e.g. «VIP members»). */
  name: string;
  /** percent (a percent off the line), fixed (an amount off each unit sold), buy_x_get_y (of every buy + free units, the free ones cost nothing) or tiered (a percent by quantity tiers). */
  rule_type: 'percent' | 'fixed' | 'buy_x_get_y' | 'tiered';
  /** percent: the percent taken off the line, up to 100. */
  percent?: number | string | null;
  /** fixed: cents taken off each unit of the price sold (each kg of an article priced per kg). */
  amount?: number | null;
  /** buy_x_get_y: the units of the price that are paid (the X). */
  buy_quantity?: number | null;
  /** buy_x_get_y: the units of the price that are free (the Y), rounded down. */
  get_quantity?: number | null;
  /** tiered: up to 10 tiers by rising quantity (in the unit of the price), each with the percent from it on. */
  tiers?: Tier[];
  /** What it applies to: all, products, services, category (one of Inventory), product (one) or service (one). */
  applies_to?: 'all' | 'products' | 'services' | 'category' | 'product' | 'service';
  /** category: the category's id (Inventory). */
  category_id?: string | null;
  /** category: the category's name, when its id is not known. */
  category?: string | null;
  /** product: The product's id (Inventory). */
  product_id?: string | null;
  /** product: The product's SKU or name, when its id is not known. */
  product?: string | null;
  /** service: The service's id (Services). */
  service_id?: string | null;
  /** service: The service's name, when its id is not known. */
  service?: string | null;
  /** Only for the members of this group. Id of the customer group whose members get it; null for nobody's group. */
  customer_group_id?: string | null;
  /** Only for the members of this group. Name of the customer group (e.g. VIP), when its id is not known. */
  customer_group?: string | null;
  /** Only from this quantity of the line on, in the unit of its price (kg of an article priced per kg). */
  min_quantity?: number | string | null;
  /** First day it applies (YYYY-MM-DD, included); null = since always. */
  valid_from?: string | null;
  /** Last day it applies (YYYY-MM-DD, included); null = with no end. */
  valid_until?: string | null;
  /** With equal discounts, the lower number wins; 100 by default. */
  priority?: number;
}

export interface RuleListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Free text to search. Code or name. */
  search?: string | null;
  /** Part of the code. */
  code?: string | null;
  /** Part of the name. */
  name?: string | null;
  /** Only rules of this type. */
  rule_type?: 'percent' | 'fixed' | 'buy_x_get_y' | 'tiered' | null;
  /** Only rules of this scope. */
  applies_to?: 'all' | 'products' | 'services' | 'category' | 'product' | 'service' | null;
  /** Only the rules of this customer group. */
  customer_group_id?: string | null;
  /** Which ones: active (default), inactive or all. */
  status?: 'active' | 'inactive' | 'all';
  /** The column to order by; the code and the id break ties. */
  sort?: 'code' | 'name' | 'rule_type' | 'priority';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface RuleOut {
  /** The discount rule's id. */
  id: string;
  /** Short code, unique in the business whatever its case (e.g. VIP). */
  code: string;
  /** The name people see (e.g. «VIP members»). */
  name: string;
  /** percent (a percent off the line), fixed (an amount off each unit sold), buy_x_get_y (of every buy + free units, the free ones cost nothing) or tiered (a percent by quantity tiers). */
  rule_type: 'percent' | 'fixed' | 'buy_x_get_y' | 'tiered';
  /** percent: the percent taken off the line. */
  percent: string | null;
  /** fixed: cents taken off each unit of the price sold (each kg of an article priced per kg). */
  amount: number | null;
  /** The currency its amount per unit is in (ISO 4217): the business's, as a rule belongs to no list. */
  currency: string;
  /** buy_x_get_y: the units that are paid. */
  buy_quantity: number | null;
  /** buy_x_get_y: the units that are free. */
  get_quantity: number | null;
  /** tiered: the tiers by rising quantity. */
  tiers: TierOut[];
  /** What it takes off, in the reader's words («10%», «€0.50 per unit», «Buy 2, get 1», «3+: 10%»). */
  value: string;
  /** What it applies to: all, products, services, category (one of Inventory), product (one) or service (one). */
  applies_to: 'all' | 'products' | 'services' | 'category' | 'product' | 'service';
  /** What it applies to, in the reader's words: its scope («All products»), or the name of its category, product or service («Beer», «Beer (deleted)»), with its customer group after it («Beer · VIP»). */
  applies_to_label: string;
  /** The category's id. */
  category_id: string | null;
  /** The category's name. */
  category_name: string | null;
  /** The product's id (Inventory). */
  product_id: string | null;
  /** The product's name. */
  product_name: string | null;
  /** The service's id (Services). */
  service_id: string | null;
  /** The service's name. */
  service_name: string | null;
  /** Inventory deleted its category or product: the rule no longer applies to anything. */
  target_deleted: boolean;
  /** Id of the customer group whose members get it; null for nobody's group. */
  customer_group_id: string | null;
  /** The group's name; null without group or if it was deleted. */
  customer_group_name: string | null;
  /** Only from this quantity of the line on, in the unit of its price (kg of an article priced per kg). */
  min_quantity: string | null;
  /** First day it applies (YYYY-MM-DD, included); null = since always. */
  valid_from: string | null;
  /** Last day it applies (YYYY-MM-DD, included); null = with no end. */
  valid_until: string | null;
  /** The days it applies, in the reader's words («Always», «From Jul 1, 2026»). */
  validity: string;
  /** With equal discounts, the lower number wins. */
  priority: number;
  /** Whether it applies to new sales. */
  is_active: boolean;
  /** Its last change. */
  updated_at: string;
}

/** Changes only the fields sent; ``null`` empties the group, the minimum quantity or a day. */
export interface RulePatchIn {
  /** The discount rule's id. */
  id?: string | null;
  /** The discount rule's code or name (e.g. 2X1), when its id is not known. */
  rule?: string | null;
  /** Short code, unique in the business whatever its case (e.g. VIP). */
  code?: string | null;
  /** The name people see (e.g. «VIP members»). */
  name?: string | null;
  /** percent (a percent off the line), fixed (an amount off each unit sold), buy_x_get_y (of every buy + free units, the free ones cost nothing) or tiered (a percent by quantity tiers). */
  rule_type?: 'percent' | 'fixed' | 'buy_x_get_y' | 'tiered' | null;
  /** percent: the percent taken off the line, up to 100. */
  percent?: number | string | null;
  /** fixed: cents taken off each unit of the price sold (each kg of an article priced per kg). */
  amount?: number | null;
  /** buy_x_get_y: the units of the price that are paid (the X). */
  buy_quantity?: number | null;
  /** buy_x_get_y: the units of the price that are free (the Y), rounded down. */
  get_quantity?: number | null;
  /** tiered: up to 10 tiers by rising quantity. */
  tiers?: Tier[] | null;
  /** What it applies to: all, products, services, category (one of Inventory), product (one) or service (one). */
  applies_to?: 'all' | 'products' | 'services' | 'category' | 'product' | 'service' | null;
  /** category: the category's id (Inventory). */
  category_id?: string | null;
  /** category: the category's name, when its id is not known. */
  category?: string | null;
  /** product: The product's id (Inventory). */
  product_id?: string | null;
  /** product: The product's SKU or name, when its id is not known. */
  product?: string | null;
  /** service: The service's id (Services). */
  service_id?: string | null;
  /** service: The service's name, when its id is not known. */
  service?: string | null;
  /** Only for the members of this group. Id of the customer group whose members get it; null for nobody's group. */
  customer_group_id?: string | null;
  /** Only for the members of this group. Name of the customer group (e.g. VIP), when its id is not known. */
  customer_group?: string | null;
  /** Only from this quantity of the line on, in the unit of its price (kg of an article priced per kg). */
  min_quantity?: number | string | null;
  /** First day it applies (YYYY-MM-DD, included); null = since always. */
  valid_from?: string | null;
  /** Last day it applies (YYYY-MM-DD, included); null = with no end. */
  valid_until?: string | null;
  /** With equal discounts, the lower number wins. */
  priority?: number | null;
}

export interface RuleRefIn {
  /** The discount rule's id. */
  id?: string | null;
  /** The discount rule's code or name (e.g. 2X1), when its id is not known. */
  rule?: string | null;
}

export interface Tier {
  /** From this quantity on. */
  min_quantity: number | string;
  /** The percent taken off the line, up to 100 with two decimals. */
  percent: number | string;
}

export interface TierOut {
  /** From this quantity on. */
  min_quantity: string;
  /** The percent taken off the line. */
  percent: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Names the service, category or customer group that a price list, a price or a rule points at, from its id. The name is the one the service, the category or the customer group has in its own app. */
    'pricing.catalog.get': { input: CatalogRefIn; output: CatalogRecordOut };
    /** Works out the price of one sale line without changing anything: catalog price, applied price, the price list it comes from and the best automatic discount. The article is a product (by its id, name or SKU) or a service (by its id or name); the customer (by its id, name, phone or email), the quantity and the moment are optional. Among the general list and the customer's group's lists the lowest price wins. It also answers the total of the line; amounts are in cents of the list's currency. */
    'pricing.price.resolve': { input: ResolveIn; output: ResolveOut };
    /** Adds the price a price list charges for a product or a service, in cents, from a minimum quantity on (1 by default). The same article again with a higher minimum quantity gives a volume price. The list is named by its id, code or name; the article by its id, name or SKU. */
    'pricing.price_item.add': { input: PriceItemIn; output: PriceItemOut };
    /** One price of a price list by its id: the article, its list and that list's currency, the from quantity and the price in cents. */
    'pricing.price_item.get': { input: PriceItemIdIn; output: PriceItemDetailOut };
    /** Lists the prices of one price list, or of one product or service across every list: the article, its catalog price, the from quantity and the price in cents. Searches by product name or SKU or by service name; filters by list, article or kind. */
    'pricing.price_item.list': { input: PriceItemListIn; output: Page_PriceItemOut_ };
    /** Removes one price from a price list and answers what the article costs on that list afterwards (from the list or, failing that, the catalog's). The price is named by its id, or by the list (code or name), the product (SKU or name) or the service (name) and its from quantity (1 if not given). The answer is read after removing it: price_now in cents, from the list price_now_list or, when that is null, the catalog's (price_now null: not known). */
    'pricing.price_item.remove': { input: PriceItemRefIn; output: PriceRemovedOut };
    /** Changes one price of a price list, named by its id: its price in cents or its from quantity; only the fields sent change. */
    'pricing.price_item.update': { input: PriceItemPatchIn; output: PriceItemOut };
    /** Brings a deactivated price list back, named by its id, code or name, so it prices new sales again. */
    'pricing.price_list.activate': { input: PriceListRefIn; output: PriceListOut };
    /** Creates an empty price list: code and name and, optionally, currency, tax basis, customer group, first and last day and whether it is the general list. Its prices are added afterwards, one by one. Without a currency, the list is in the business's (its country's); the general one, only in that one. */
    'pricing.price_list.create': { input: PriceListIn; output: PriceListOut };
    /** Deactivates a price list, named by its id, code or name, so it no longer prices new sales; its prices are kept and it can be activated again. The general list cannot. */
    'pricing.price_list.deactivate': { input: PriceListRefIn; output: PriceListOut };
    /** Deletes a price list for good, with all its prices; its code is free again and sales already made keep their own price. The general list cannot be deleted. To stop applying a list and keep it, it is deactivated instead. */
    'pricing.price_list.delete': { input: PriceListRefIn; output: PriceListDeletedOut };
    /** One price list, active or not, by its id, code or name: currency, tax basis, customer group, dates, whether it is the general list and how many prices it has. */
    'pricing.price_list.get': { input: PriceListRefIn; output: PriceListOut };
    /** Lists the price lists, the active ones by default: code, name, currency, tax basis, customer group, dates, general or not and how many prices it has. Searches by code or name; filters by currency, customer group, tax basis and status. */
    'pricing.price_list.list': { input: PriceListListIn; output: Page_PriceListOut_ };
    /** Makes a price list the general one, for every customer, and the previous general list stops being so; with is_default false it takes the mark off. Only an active list without a customer group can be the general one. */
    'pricing.price_list.set_default': { input: PriceListDefaultIn; output: PriceListOut };
    /** Changes a price list named by its id, code or name: only the fields sent (code, name, currency, tax basis, customer group, first and last day). null takes the customer group, the tax basis or a day off. The general list cannot get a customer group. */
    'pricing.price_list.update': { input: PriceListPatchIn; output: PriceListOut };
    /** Brings a deactivated discount rule back, named by its id, code or name, so it applies to new sales again. */
    'pricing.rule.activate': { input: RuleRefIn; output: RuleOut };
    /** Creates an automatic discount rule for sale lines: its type and value (percent, amount per unit, buy X get Y or tiers by quantity), scope and conditions. The conditions are optional: a customer group, a minimum quantity, a first and last day and a priority. A line gets only the rule that takes the most off it, so a lower discount for what a rule already covers is a change of that rule (pricing.rule.update). */
    'pricing.rule.create': { input: RuleIn; output: RuleOut };
    /** Deactivates a discount rule, named by its id, code or name, so it takes nothing off new sales; it can be activated again and past sales do not change. */
    'pricing.rule.deactivate': { input: RuleRefIn; output: RuleOut };
    /** Deletes a discount rule for good, named by its id, code or name; its code is free again and sales already made do not change. To stop it for a while and keep it, it is deactivated instead. */
    'pricing.rule.delete': { input: RuleRefIn; output: RuleDeletedOut };
    /** One automatic discount rule, active or not, by its id, its code or its name: its type and value, what it applies to and its conditions. */
    'pricing.rule.get': { input: RuleRefIn; output: RuleOut };
    /** Lists the automatic discount rules, the active ones by default: type and value, what each applies to, customer group, minimum quantity, dates and priority. A rule is the discount a product, a service or a category gets by itself on every sale, without anyone applying it. Searches by code or name; filters by type, scope, customer group and status. */
    'pricing.rule.list': { input: RuleListIn; output: Page_RuleOut_ };
    /** Changes a discount rule named by its id, code or name: only the fields sent; a new type needs its value and a new scope what it applies to. null takes the customer group, the minimum quantity or a day off. */
    'pricing.rule.update': { input: RulePatchIn; output: RuleOut };
  }
}
