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

/** What an app's read of the names its assistant's card shows answers for a record (``exactly_one``). */
export interface BaseRecordNameOut {
  /** What the screens of its app call it, in the reader's language. */
  name: string;
}

export interface AdjustCheckOut {
  /** The voucher sold's id. */
  id: string;
  /** It has a limit of sessions to add to or take from. */
  can_add_uses: boolean;
  /** It has an expiry to extend. */
  can_extend: boolean;
  /** Sessions left; null = unlimited. */
  uses_left: number | null;
  /** When it expires (ISO 8601, with its time zone); null = never. */
  expires_at: string | null;
  /** already_voided when it cannot be adjusted any more; empty otherwise. */
  reason: '' | 'already_voided';
}

export interface AdjustIn {
  /** The voucher sold's id, from service.grant.list. */
  id: string;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** Sessions added (positive) or taken away (negative); never more than are left. */
  uses_delta?: number;
  /** Days its expiry moves later. */
  days_delta?: number;
  /** Why, in the operator's words; it stays in the voucher's movements. */
  reason: string;
}

/** An archived service, to bring it back: by its name it is found among the archived ones. */
export interface ArchivedServiceRefIn {
  /** The service's id. */
  id?: string | null;
  /** The service's name, when its id is not known (e.g. said aloud). */
  service?: string | null;
}

/** Assigning someone who already has the service changes their own duration and price. */
export interface AssignIn {
  /** The service, by id. */
  service_id?: string | null;
  /** The service, by name. */
  service?: string | null;
  /** The professional (Staff), by id. */
  member_id?: string | null;
  /** The professional (Staff), by name. */
  member?: string | null;
  /** Their own duration in minutes; none = the service's. */
  custom_duration?: number | null;
  /** Their own price in cents (minor units of the business's currency); none = the service's. */
  custom_price?: number | null;
  /** Whether it is their main service (one per professional); assigning again without it keeps it. */
  is_primary?: boolean;
}

export interface AssignmentDetailOut {
  /** The assignment's id. */
  id: string;
  /** The service's id. */
  service_id: string;
  /** The service's name. */
  service_name: string;
  /** The professional's id (Staff). */
  member_id: string;
  /** The professional's full name. */
  member_name: string;
  /** Their own duration in minutes; null = the service's. */
  custom_duration: number | null;
  /** Their own price in cents; null = the service's. */
  custom_price: number | null;
  /** Whether it is their main service. */
  is_primary: boolean;
  /** Whether the assignment is on: an assignment switched off is not eligible. */
  is_active: boolean;
  /** What it lasts with this professional: their own duration or the service's. */
  duration: number;
  /** What it costs with this professional: their own price or the service's. */
  price: number;
  /** How a person tells it apart: the service and the professional, «Haircut · Ana López». */
  label: string;
}

export interface AssignmentListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Only the professionals of this service, by its id. */
  service_id?: string | null;
  /** Only the professionals of the service with this name. */
  service?: string | null;
  /** Only the services of this professional (Staff), by their id. */
  member_id?: string | null;
  /** Only the services of the professional with this name. */
  member?: string | null;
}

export interface AssignmentOut {
  /** The assignment's id. */
  id: string;
  /** The service's id. */
  service_id: string;
  /** The service's name. */
  service_name: string;
  /** The professional's id (Staff). */
  member_id: string;
  /** The professional's full name. */
  member_name: string;
  /** Their own duration in minutes; null = the service's. */
  custom_duration: number | null;
  /** Their own price in cents; null = the service's. */
  custom_price: number | null;
  /** Whether it is their main service. */
  is_primary: boolean;
  /** Whether the assignment is on: an assignment switched off is not eligible. */
  is_active: boolean;
  /** What it lasts with this professional: their own duration or the service's. */
  duration: number;
  /** What it costs with this professional: their own price or the service's. */
  price: number;
}

/** Only the fields sent change; ``null`` removes an own duration or price. */
export interface AssignmentPatchIn {
  /** The assignment's id, from service.assignment.list. */
  id: string;
  /** Own duration in minutes; null = the service's. */
  custom_duration?: number | null;
  /** Own price in cents (minor units of the business's currency); null = the service's. */
  custom_price?: number | null;
  /** Make it (true) or stop it being (false) their main service. */
  is_primary?: boolean | null;
  /** Switch the assignment on (true) or off (false). */
  is_active?: boolean | null;
}

export interface AssignmentRefIn {
  /** The assignment's id, from service.assignment.list. */
  id: string;
}

export interface ByIdIn {
  /** The id of the record: of the voucher sold on the reads and checks of a voucher, of the assignment on the read of an assignment. */
  id: string;
}

export interface CatalogStatusOut {
  /** Offered services. */
  services: number;
  /** Offered services with a live tax category: the ones that can be charged. */
  sellable_services: number;
  /** Offered services without a live tax category. */
  needs_tax_setup: number;
}

export interface CategoryIn {
  /** The category's name; unique among the live ones, ignoring case. */
  name: string;
  /** Free description. */
  description?: string;
  /** The category it goes inside, by id; none = a root category. */
  parent_id?: string | null;
  /** The category it goes inside, by name. */
  parent?: string | null;
  /** An Iconify icon name (ion:cut-outline), or empty. */
  icon?: string;
  /** A colour #rrggbb, or empty. */
  color?: string;
  /** Order in the lists (lowest first). */
  sort_order?: number;
}

export interface CategoryListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the name. */
  search?: string | null;
  /** Only the categories inside this one, by its id. */
  parent_id?: string | null;
  /** Order (by order, then name); a leading '-' reverses it. */
  sort?: 'sort_order' | '-sort_order' | 'name' | '-name' | 'parent_name' | '-parent_name' | 'service_count' | '-service_count';
}

export interface CategoryOut {
  /** The category's id. */
  id: string;
  /** The category's name. */
  name: string;
  /** Free description; empty for none. */
  description: string;
  /** The id of the category it is inside; null = a root category. */
  parent_id: string | null;
  /** The name of the category it is inside; null = a root category. */
  parent_name: string | null;
  /** An Iconify icon name (ion:cut-outline); empty for none. */
  icon: string;
  /** A colour #rrggbb; empty for none. */
  color: string;
  /** Order in the lists (lowest first). */
  sort_order: number;
  /** Offered services in it. */
  service_count: number;
  /** When it was created (ISO 8601, with its time zone). */
  created_at: string;
  /** When it last changed (ISO 8601, with its time zone). */
  updated_at: string;
}

/** Only the fields sent change; ``parent_id: null`` makes it a root category. */
export interface CategoryPatchIn {
  /** The category's id. */
  id?: string | null;
  /** The category's name, when its id is not known. */
  category?: string | null;
  /** New name. */
  name?: string | null;
  /** New description. */
  description?: string | null;
  /** New parent by id; null makes it a root category. */
  parent_id?: string | null;
  /** New parent by name. */
  parent?: string | null;
  /** New icon: an Iconify icon name, or empty. */
  icon?: string | null;
  /** New colour #rrggbb, or empty. */
  color?: string | null;
  /** New order in the lists (lowest first). */
  sort_order?: number | null;
}

export interface CategoryRefIn {
  /** The category's id. */
  id?: string | null;
  /** The category's name, when its id is not known. */
  category?: string | null;
}

export interface DeletedOut {
  /** The id of the record removed or deleted. */
  id: string;
}

export interface EligibleIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** The service, by id. */
  service_id?: string | null;
  /** The service, by name. */
  service?: string | null;
}

export interface EligibleOut {
  /** The professional's id (Staff). */
  member_id: string;
  /** The professional's full name. */
  full_name: string;
  /** The professional's colour in the diary, #rrggbb; empty for none. */
  color: string;
  /** Their own duration in minutes; null = the service's. */
  custom_duration: number | null;
  /** Their own price in cents; null = the service's. */
  custom_price: number | null;
  /** Whether it is their main service. */
  is_primary: boolean;
  /** What it lasts with this professional, in minutes. */
  duration: number;
  /** What it costs with this professional, in cents. */
  price: number;
}

export interface GrantDetailOut {
  /** The voucher sold's id. */
  id: string;
  /** The id of the voucher of the catalog it was sold from. */
  package_id: string;
  /** The name of the voucher of the catalog it was sold from. */
  package_name: string;
  /** The id of its owner (Customers). */
  customer_id: string;
  /** The customer's name; null when the card is gone or may not be read. */
  customer_name: string | null;
  /** When the customer's card was deleted or erased. */
  customer_deleted_at: string | null;
  /** When it was bought (ISO 8601, with its time zone). */
  granted_at: string;
  /** manual (granted by hand) or sale (sold at the till). */
  source: 'manual' | 'sale';
  /** The id of the sale that charged it (Sales); null = none said. */
  sale_id: string | null;
  /** Amount paid for it, VAT included, in cents (minor units of the business's currency). */
  amount: number;
  /** Taxable base of that amount, in cents. */
  net_amount: number;
  /** VAT of that amount, in cents. */
  tax_amount: number;
  /** A free note; empty for none. */
  note: string;
  /** Sessions in all: the ones sold plus the adjustments; null = unlimited. */
  max_uses: number | null;
  /** Sessions given afterwards. */
  uses_added: number;
  /** Sessions taken afterwards to correct the balance. */
  uses_removed: number;
  /** Days its expiry was extended. */
  days_added: number;
  /** Sessions spent or held now. */
  used: number;
  /** Sessions left; null = unlimited. */
  remaining: number | null;
  /** When it expires; null = never. */
  expires_at: string | null;
  /** Whether it is past its expiry. */
  is_expired: boolean;
  /** active or voided. */
  status: 'active' | 'voided';
  /** When it was voided (ISO 8601, with its time zone); null = not voided. */
  voided_at: string | null;
  /** Who voided it; empty when it is not voided. */
  voided_by: string;
  /** No person did it (voided_by): the platform (the system, an automation, a recovery). */
  voided_by_platform: boolean;
  /** Why it was voided, in the operator's words; empty when it is not voided. */
  void_reason: string;
  /** Live and never used: it can be voided. */
  can_void: boolean;
  /** Live, with a limit of sessions or an expiry: it can be adjusted. */
  can_adjust: boolean;
  /** How a person tells it apart: the package, its owner if the reader may see customers and the day it was sold, «5 haircuts · Lucía Pérez · Oct 3, 2026». */
  label: string;
}

export interface GrantIn {
  /** The package sold, by id. */
  package_id?: string | null;
  /** The package sold, by name. */
  package?: string | null;
  /** The customer who owns it (Customers), by id. */
  customer_id?: string | null;
  /** The customer who owns it, by name, phone or email. */
  customer?: string | null;
  /** Amount paid for it, VAT included, in cents (minor units of the business's currency). */
  amount?: number;
  /** Taxable base of that amount, in cents (minor units of the business's currency). */
  net_amount?: number;
  /** VAT of that amount, in cents (minor units of the business's currency). */
  tax_amount?: number;
  /** The sale that charged it (Sales), if it went through the till: its line stops counting for who sold it and each session counts for who does it. A voucher with an amount that does not say it counts for nobody as its sessions are done. */
  sale_id?: string | null;
  /** The line of that sale that charged it; only needed when the sale charged several (Sales). */
  sale_line_id?: string | null;
  /** When it was bought, with its time zone; now by default, never ahead. Its expiry counts from it (extending a voucher is service.grant.adjust). */
  granted_at?: string | null;
  /** A free note. */
  note?: string;
}

export interface GrantListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Only the sales of this package, by its id. */
  package_id?: string | null;
  /** Only the sales of the package with this name. */
  package?: string | null;
  /** Only the vouchers of this customer (Customers), by their id. */
  customer_id?: string | null;
  /** Only the vouchers of the customer with this name, phone or email. */
  customer?: string | null;
  /** active or voided; without it, both. */
  status?: 'active' | 'voided' | null;
  /** Order (the most recent first by default); a leading '-' is descending. */
  sort?: 'granted_at' | '-granted_at' | 'amount' | '-amount';
}

export interface GrantOut {
  /** The voucher sold's id. */
  id: string;
  /** The id of the voucher of the catalog it was sold from. */
  package_id: string;
  /** The name of the voucher of the catalog it was sold from. */
  package_name: string;
  /** The id of its owner (Customers). */
  customer_id: string;
  /** The customer's name; null when the card is gone or may not be read. */
  customer_name: string | null;
  /** When the customer's card was deleted or erased. */
  customer_deleted_at: string | null;
  /** When it was bought (ISO 8601, with its time zone). */
  granted_at: string;
  /** manual (granted by hand) or sale (sold at the till). */
  source: 'manual' | 'sale';
  /** The id of the sale that charged it (Sales); null = none said. */
  sale_id: string | null;
  /** Amount paid for it, VAT included, in cents (minor units of the business's currency). */
  amount: number;
  /** Taxable base of that amount, in cents. */
  net_amount: number;
  /** VAT of that amount, in cents. */
  tax_amount: number;
  /** A free note; empty for none. */
  note: string;
  /** Sessions in all: the ones sold plus the adjustments; null = unlimited. */
  max_uses: number | null;
  /** Sessions given afterwards. */
  uses_added: number;
  /** Sessions taken afterwards to correct the balance. */
  uses_removed: number;
  /** Days its expiry was extended. */
  days_added: number;
  /** Sessions spent or held now. */
  used: number;
  /** Sessions left; null = unlimited. */
  remaining: number | null;
  /** When it expires; null = never. */
  expires_at: string | null;
  /** Whether it is past its expiry. */
  is_expired: boolean;
  /** active or voided. */
  status: 'active' | 'voided';
  /** When it was voided (ISO 8601, with its time zone); null = not voided. */
  voided_at: string | null;
  /** Who voided it; empty when it is not voided. */
  voided_by: string;
  /** No person did it (voided_by): the platform (the system, an automation, a recovery). */
  voided_by_platform: boolean;
  /** Why it was voided, in the operator's words; empty when it is not voided. */
  void_reason: string;
  /** Live and never used: it can be voided. */
  can_void: boolean;
  /** Live, with a limit of sessions or an expiry: it can be adjusted. */
  can_adjust: boolean;
}

export interface GrantSaleIn {
  /** The voucher sold's id, from service.grant.list. */
  id: string;
  /** The sale that charged it (Sales): from now on its sessions count for whoever does them. */
  sale_id?: string | null;
  /** The line of that sale that charged it; only needed when the sale charged several (Sales). */
  sale_line_id?: string | null;
}

export interface ListedGrantOut {
  /** The voucher sold's id. */
  id: string;
  /** The id of the voucher of the catalog it was sold from. */
  package_id: string;
  /** The name of the voucher of the catalog it was sold from. */
  package_name: string;
  /** The id of its owner (Customers). */
  customer_id: string;
  /** The customer's name; null when the card is gone or may not be read. */
  customer_name: string | null;
  /** When the customer's card was deleted or erased. */
  customer_deleted_at: string | null;
  /** When it was bought (ISO 8601, with its time zone). */
  granted_at: string;
  /** manual (granted by hand) or sale (sold at the till). */
  source: 'manual' | 'sale';
  /** The id of the sale that charged it (Sales); null = none said. */
  sale_id: string | null;
  /** Amount paid for it, VAT included, in cents (minor units of the business's currency). */
  amount: number;
  /** Taxable base of that amount, in cents. */
  net_amount: number;
  /** VAT of that amount, in cents. */
  tax_amount: number;
  /** A free note; empty for none. */
  note: string;
  /** Sessions in all: the ones sold plus the adjustments; null = unlimited. */
  max_uses: number | null;
  /** Sessions given afterwards. */
  uses_added: number;
  /** Sessions taken afterwards to correct the balance. */
  uses_removed: number;
  /** Days its expiry was extended. */
  days_added: number;
  /** Sessions spent or held now. */
  used: number;
  /** Sessions left; null = unlimited. */
  remaining: number | null;
  /** When it expires; null = never. */
  expires_at: string | null;
  /** Whether it is past its expiry. */
  is_expired: boolean;
  /** active or voided. */
  status: 'active' | 'voided';
  /** When it was voided (ISO 8601, with its time zone); null = not voided. */
  voided_at: string | null;
  /** Who voided it; empty when it is not voided. */
  voided_by: string;
  /** No person did it (voided_by): the platform (the system, an automation, a recovery). */
  voided_by_platform: boolean;
  /** Why it was voided, in the operator's words; empty when it is not voided. */
  void_reason: string;
  /** Live and never used: it can be voided. */
  can_void: boolean;
  /** Live, with a limit of sessions or an expiry: it can be adjusted. */
  can_adjust: boolean;
  /** The number Sales names the sale that charged it by (e.g. 20261124-0001); null when it says no sale or the reader cannot read that sale (Sales off, or a sale not theirs to see). */
  sale_number: string | null;
}

export interface MovementListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** The package whose movements are listed, by id. */
  package_id?: string | null;
  /** The package, by name. */
  package?: string | null;
}

export interface MovementOut {
  /** The movement's id: a session's or an adjustment's. */
  id: string;
  /** held (a session reserved at the till), consumed (a session spent), released, expired, returned (given back by a refund or a void), adjusted (a courtesy) or corrected (sessions taken). */
  kind: 'held' | 'consumed' | 'released' | 'expired' | 'returned' | 'adjusted' | 'corrected';
  /** When it happened (ISO 8601, with its time zone). */
  at: string;
  /** The id of the voucher sold it belongs to. */
  grant_id: string;
  /** The id of the voucher's owner (Customers). */
  customer_id: string;
  /** The owner's name; null when the card is gone or may not be read. */
  customer_name: string | null;
  /** The id of the service the session paid; null = none said. */
  service_id: string | null;
  /** The name of the service the session paid; null = none said. */
  service_name: string | null;
  /** The professional who did a session: the one said when it was spent outside the till, or who served its line of the sale (the check's when the line says nobody); null = nobody said (and on an adjustment). */
  member_id: string | null;
  /** The full name of that professional; null = nobody said. */
  member_name: string | null;
  /** The id of the sale the session belongs to (Sales); null = none. */
  sale_id: string | null;
  /** The number Sales names the sale by (e.g. 20261123-0003); null when the reader cannot read that sale (Sales off, or a sale not theirs to see). */
  sale_number: string | null;
  /** The id of the appointment the session was spent on (Appointments); null = none. */
  appointment_id: string | null;
  /** A session held for a line of a check and spent when the sale was charged; false = one spent outside the till, whose actor is who spent it and whose note says why (and on an adjustment). */
  at_till: boolean;
  /** The note of a session spent outside the till; empty for none and on an adjustment. */
  note: string;
  /** Who did it, as the Hub names the person who acted. */
  actor: string;
  /** No person did it (actor): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** Sessions it moves: -1 for a session held or consumed, 0 for one released, expired or returned, and on an adjustment the sessions added (positive) or taken (negative). */
  uses_delta: number;
  /** On an adjustment, days the expiry moved later; else 0. */
  days_delta: number;
  /** Why: on an adjustment, in the operator's words; on a returned session, as the refund or the void says it; else empty. */
  reason: string;
}

export interface OrphanOut {
  /** The voucher sold's id. */
  id: string;
  /** The id of the voucher of the catalog it was sold from. */
  package_id: string;
  /** The name of the voucher of the catalog it was sold from. */
  package_name: string;
  /** The reference of the deleted or erased customer card (Customers). */
  customer_id: string;
  /** When the customer's card was deleted or erased (ISO 8601, with its time zone). */
  customer_deleted_at: string;
  /** When it was bought (ISO 8601, with its time zone). */
  granted_at: string;
  /** Amount paid for it, VAT included, in cents (minor units of the business's currency). */
  amount: number;
  /** Sessions left; null = unlimited. */
  remaining: number | null;
  /** Whether it is past its expiry. */
  is_expired: boolean;
}

export interface PackageIn {
  /** The voucher's name («Bono 5 cortes»); unique among the live ones. */
  name: string;
  /** Free description. */
  description?: string;
  /** percentage or fixed (an amount off). */
  discount_type?: 'percentage' | 'fixed';
  /** Percent off in basis points (1050 = 10.50 %), for a percentage discount. */
  discount_percent_bp?: number;
  /** Amount off in cents (minor units of the business's currency), for a fixed discount. */
  discount_amount?: number;
  /** Closed price in cents (minor units of the business's currency); none = the sum of its lines minus the discount. */
  fixed_price?: number | null;
  /** Days it can be spent from the purchase; none = never expires. */
  validity_days?: number | null;
  /** Sessions it grants in all; none = unlimited. */
  max_uses?: number | null;
  /** Whether it is sold. */
  is_active?: boolean;
  /** Whether it is highlighted. */
  is_featured?: boolean;
  /** Order in the lists (lowest first). */
  sort_order?: number;
  /** Its lines: the services it covers, each once. */
  items: PackageLineIn[];
}

export interface PackageItemOut {
  /** The line's id. */
  id: string;
  /** The id of the service it covers. */
  service_id: string;
  /** The name of the service it covers. */
  service_name: string;
  /** That service's price now, in cents (minor units of the business's currency). */
  service_price: number;
  /** Sessions of that service the voucher includes. */
  sessions: number;
  /** Order of the line in the voucher (lowest first). */
  sort_order: number;
}

export interface PackageLineIn {
  /** The service, by id. */
  service_id?: string | null;
  /** The service, by name. */
  service?: string | null;
  /** Sessions of this service the voucher includes. */
  sessions?: number;
}

export interface PackageListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the name. */
  search?: string | null;
  /** Part of the name. */
  name?: string | null;
  /** active, archived (not sold any more) or deleted (out of the catalog: only the ones somebody bought). Without it, active and archived. */
  status?: 'active' | 'archived' | 'deleted' | null;
  /** Order (by order, then name); a leading '-' reverses it. */
  sort?: 'sort_order' | '-sort_order' | 'name' | '-name' | 'fixed_price' | '-fixed_price' | 'item_count' | '-item_count' | 'status' | '-status';
}

export interface PackageOut {
  /** The voucher's id. */
  id: string;
  /** The voucher's name. */
  name: string;
  /** Free description; empty for none. */
  description: string;
  /** percentage or fixed (an amount off). */
  discount_type: 'percentage' | 'fixed';
  /** Percent off in basis points (1050 = 10.50 %); 0 for none. */
  discount_percent_bp: number;
  /** Amount off in cents (minor units of the business's currency); 0 for none. */
  discount_amount: number;
  /** Its discount as the list shows it («10%», «€5.00»); empty for none. */
  discount: string;
  /** Closed price in cents (minor units of the business's currency); null = the sum of its lines minus the discount. */
  fixed_price: number | null;
  /** Days it can be spent from each purchase; null = never expires. */
  validity_days: number | null;
  /** Sessions it grants in all; null = unlimited. */
  max_uses: number | null;
  /** Whether it is sold. */
  is_active: boolean;
  /** Whether it is highlighted. */
  is_featured: boolean;
  /** Order in the lists (lowest first). */
  sort_order: number;
  /** active (sold), archived (not sold any more) or deleted (out of the catalog). */
  status: 'active' | 'archived' | 'deleted';
  /** How many lines it has. */
  item_count: number;
  /** Its lines: the services it covers, each once. */
  items: PackageItemOut[];
  /** How many times it was sold (voided included). */
  grant_count: number;
  /** When it was created (ISO 8601, with its time zone). */
  created_at: string;
  /** When it last changed (ISO 8601, with its time zone). */
  updated_at: string;
}

/** Only the fields sent change; ``null`` removes the closed price, the validity or the uses limit. The lines are never changed: delete the package and create a new one. */
export interface PackagePatchIn {
  /** The package's id. */
  id?: string | null;
  /** The package's name, when its id is not known. */
  package?: string | null;
  /** New name. */
  name?: string | null;
  /** New description. */
  description?: string | null;
  /** New discount type. */
  discount_type?: 'percentage' | 'fixed' | null;
  /** New percent off, in basis points. */
  discount_percent_bp?: number | null;
  /** New amount off, in cents (minor units of the business's currency). */
  discount_amount?: number | null;
  /** New closed price in cents (minor units of the business's currency); null removes it. */
  fixed_price?: number | null;
  /** New validity in days; null = never expires. */
  validity_days?: number | null;
  /** New uses; null = unlimited. */
  max_uses?: number | null;
  /** Sell it (true) or stop selling it (false). */
  is_active?: boolean | null;
  /** Whether it is highlighted. */
  is_featured?: boolean | null;
  /** New order. */
  sort_order?: number | null;
}

export interface PackageRefIn {
  /** The package's id. */
  id?: string | null;
  /** The package's name, when its id is not known. */
  package?: string | null;
}

export interface PageIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
}

export interface Page_AssignmentOut_ {
  /** The rows of this page. */
  rows: AssignmentOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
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

export interface Page_EligibleOut_ {
  /** The rows of this page. */
  rows: EligibleOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_ListedGrantOut_ {
  /** The rows of this page. */
  rows: ListedGrantOut[];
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

export interface Page_OrphanOut_ {
  /** The rows of this page. */
  rows: OrphanOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_PackageOut_ {
  /** The rows of this page. */
  rows: PackageOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_ServiceListRow_ {
  /** The rows of this page. */
  rows: ServiceListRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_ServiceSaleOut_ {
  /** The rows of this page. */
  rows: ServiceSaleOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_TenderOptionOut_ {
  /** The rows of this page. */
  rows: TenderOptionOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

/** One record of Sales or Appointments a write of Services names, by its id: exactly one (``service.record.get``). */
export interface RecordRefIn {
  /** A sale of Sales. */
  sale_id?: string | null;
  /** A line of a sale of Sales. */
  sale_line_id?: string | null;
  /** An appointment of Appointments. */
  appointment_id?: string | null;
  /** A line of an open check of Sales. */
  order_line_id?: string | null;
  /** A refund of Sales, or a sale it voided. */
  reference?: string | null;
}

export interface RedeemCheckIn {
  /** The voucher sold's id, from service.grant.list. */
  id: string;
  /** The service to perform, by id. */
  service_id?: string | null;
  /** The service to perform, by name. */
  service?: string | null;
}

export interface RedeemCheckOut {
  /** The voucher sold's id. */
  id: string;
  /** Whether a session can be spent now. */
  redeemable: boolean;
  /** Why not: voided, expired, no_uses_left or does_not_cover_service (the service given is not covered); empty when it can. */
  reason: '' | 'voided' | 'expired' | 'no_uses_left' | 'does_not_cover_service';
  /** Sessions left; null = unlimited. */
  remaining: number | null;
}

export interface RedeemIn {
  /** The voucher sold's id, from service.grant.list. */
  id: string;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The service performed, by id; the voucher must cover it. */
  service_id?: string | null;
  /** The service performed, by name. */
  service?: string | null;
  /** The professional (Staff) who did it, by id: its value counts in their production. */
  member_id?: string | null;
  /** The professional (Staff) who did it, by name. */
  member?: string | null;
  /** The appointment it is spent on (Appointments), if any. */
  appointment_id?: string | null;
  /** The sale it is spent on (Sales), if any. */
  sale_id?: string | null;
  /** A free note. */
  note?: string;
}

export interface RedemptionOut {
  /** The session's id. */
  id: string;
  /** The id of the voucher sold it was spent from. */
  grant_id: string;
  /** The id of the service performed; null = none said. */
  service_id: string | null;
  /** The name of the service performed; null = none said. */
  service_name: string | null;
  /** The professional who did it; null = nobody said. */
  member_id: string | null;
  /** The full name of the professional who did it; null = nobody said. */
  member_name: string | null;
  /** When it was spent (ISO 8601, with its time zone). */
  redeemed_at: string;
  /** Sessions left after this one; null = unlimited. */
  remaining: number | null;
}

export interface ServiceBulkIn {
  /** The services to create (up to 500): all of them or none, each one as service.service.create takes it. */
  services: ServiceIn[];
}

export interface ServiceCreateIn {
  /** The service's name, as the diary, the till and the ticket show it. */
  name: string;
  /** Key of the tax category (Taxes app) the service is charged with; without it, the settings' default tax category. With neither, the service is refused: give it the one the other services share, or ask for it. */
  tax_category_key?: string | null;
  /** fixed (its price), hourly, from or variable (the till asks the amount, the price is a suggestion) or free. */
  pricing_type?: 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
  /** Price in cents (minor units of the business's currency); 0 for a free service. */
  price: number;
  /** Lowest price of a 'from' or 'variable' service, in cents (minor units of the business's currency). */
  min_price?: number | null;
  /** Highest price of a 'from' or 'variable' service, in cents (minor units of the business's currency). */
  max_price?: number | null;
  /** Internal cost in cents (minor units of the business's currency). */
  cost?: number;
  /** Duration in minutes; without it, the settings' default. */
  duration_minutes?: number | null;
  /** Minutes the professional is kept free after each appointment of it, to clean or get ready; without it, the settings' default buffer. */
  buffer_after?: number | null;
  /** How many customers one slot serves. */
  max_capacity?: number;
  /** Its service category, by id. */
  category_id?: string | null;
  /** Its service category, by name. */
  category?: string | null;
  /** Free description. */
  description?: string;
  /** A one-line description. */
  short_description?: string;
  /** Whether the diary may book it. */
  is_bookable?: boolean;
  /** Whether a booking of it waits for confirmation. */
  requires_confirmation?: boolean;
  /** Whether it may be booked online; without it, the settings' default. */
  allow_online_booking?: boolean | null;
  /** Order in the lists (lowest first). */
  sort_order?: number;
  /** Whether it is highlighted. */
  is_featured?: boolean;
  /** Its own code, if it has one. */
  sku?: string;
  /** Its barcode, if it has one. */
  barcode?: string;
  /** Internal notes. */
  notes?: string;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The custom fields' values; the ones not sent stay as they are. When sent, every required field must end up with a value. */
  field_values?: BaseCustomFieldValueIn[] | null;
}

/** One service, with the business's own fields. */
export interface ServiceDetailOut {
  /** The service's id. */
  id: string;
  /** The service's name, as the diary, the till and the ticket show it. */
  name: string;
  /** Free description; empty for none. */
  description: string;
  /** A one-line description; empty for none. */
  short_description: string;
  /** Its service category's id; null = no category. */
  category_id: string | null;
  /** Its service category's name; null = no category. */
  category_name: string | null;
  /** fixed (its price), hourly, from or variable (the till asks the amount, the price is a suggestion) or free. */
  pricing_type: 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
  /** Price in cents (minor units of the business's currency); Sales charges it with or without VAT, as its setting «Prices include VAT» says. */
  price: number;
  /** Lowest price of a 'from' or 'variable' service, in cents; null = none. */
  min_price: number | null;
  /** Highest price of a 'from' or 'variable' service, in cents; null = none. */
  max_price: number | null;
  /** Internal cost in cents; null for whoever does not see the costs. */
  cost: number | null;
  /** Duration in minutes. */
  duration_minutes: number;
  /** Minutes the professional is kept free after each appointment of it, to clean or get ready. */
  buffer_after: number;
  /** How many customers one slot serves. */
  max_capacity: number;
  /** Whether the diary may book it. */
  is_bookable: boolean;
  /** Whether a booking of it waits for confirmation. */
  requires_confirmation: boolean;
  /** Whether it may be booked online. */
  allow_online_booking: boolean;
  /** Order in the lists (lowest first). */
  sort_order: number;
  /** Whether it is highlighted. */
  is_featured: boolean;
  /** Its own code; empty for none. */
  sku: string;
  /** Its barcode; empty for none. */
  barcode: string;
  /** Internal notes; empty for none. */
  notes: string;
  /** Its tax category's id (Taxes app); null = none yet, so it cannot be charged. */
  tax_category_id: string | null;
  /** Its tax category's key (Taxes app), such as «service.generic»; null = none yet. */
  tax_category_key: string | null;
  /** Its tax category's name, as Taxes shows it; null = none yet. */
  tax_category_name: string | null;
  /** No live tax category: it cannot be charged until it has one. */
  needs_tax_setup: boolean;
  /** active (offered, with a tax category), unconfigured (offered, no tax category: cannot be charged) or archived (no longer offered). */
  status: 'active' | 'unconfigured' | 'archived';
  /** False once it is archived. */
  is_active: boolean;
  /** When it was archived (ISO 8601, with its time zone); null = offered. */
  archived_at: string | null;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created (ISO 8601, with its time zone). */
  created_at: string;
  /** When it last changed (ISO 8601, with its time zone). */
  updated_at: string;
  /** The active custom fields with its values. */
  custom_fields: BaseCustomFieldValueOut[];
}

export interface ServiceForSaleIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the name. */
  search?: string | null;
  /** Only the services of this category. */
  category_id?: string | null;
}

export interface ServiceImageIn {
  /** The service's id. */
  id?: string | null;
  /** The service's name, when its id is not known (e.g. said aloud). */
  service?: string | null;
  /** The image the service shows: an image of the shared library by its reference, catalog:<folder>/<name> (base.catalog_image.search, service.service.suggest_image), or empty for none. */
  image: string;
}

export interface ServiceImageSuggestIn {
  /** The service's id. */
  id?: string | null;
  /** The service's name, when its id is not known (e.g. said aloud). */
  service?: string | null;
  /** How many images to propose (1 to 20). */
  limit?: number;
}

export interface ServiceImageSuggestOut {
  /** The service the images are proposed for. */
  service_id: string;
  /** What was looked for in the library: the service's name. */
  query: string;
  /** The library's images that match its name, the best first; none is set until one is chosen. */
  rows: BaseCatalogImageOut[];
}

export interface ServiceImageUploadIn {
  /** The service's id. */
  id?: string | null;
  /** The service's name, when its id is not known (e.g. said aloud). */
  service?: string | null;
  /** The photo, a JPG, PNG or WebP of 2 MB at most, in base64; it is kept as a 512 × 512 WebP. */
  data_base64: string;
}

/** A new service; what it does not say takes the settings (duration, buffer after, online booking, tax category). */
export interface ServiceIn {
  /** The service's name, as the diary, the till and the ticket show it. */
  name: string;
  /** Key of the tax category (Taxes app) the service is charged with; without it, the settings' default tax category. With neither, the service is refused: give it the one the other services share, or ask for it. */
  tax_category_key?: string | null;
  /** fixed (its price), hourly, from or variable (the till asks the amount, the price is a suggestion) or free. */
  pricing_type?: 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
  /** Price in cents (minor units of the business's currency); 0 for a free service. */
  price: number;
  /** Lowest price of a 'from' or 'variable' service, in cents (minor units of the business's currency). */
  min_price?: number | null;
  /** Highest price of a 'from' or 'variable' service, in cents (minor units of the business's currency). */
  max_price?: number | null;
  /** Internal cost in cents (minor units of the business's currency). */
  cost?: number;
  /** Duration in minutes; without it, the settings' default. */
  duration_minutes?: number | null;
  /** Minutes the professional is kept free after each appointment of it, to clean or get ready; without it, the settings' default buffer. */
  buffer_after?: number | null;
  /** How many customers one slot serves. */
  max_capacity?: number;
  /** Its service category, by id. */
  category_id?: string | null;
  /** Its service category, by name. */
  category?: string | null;
  /** Free description. */
  description?: string;
  /** A one-line description. */
  short_description?: string;
  /** Whether the diary may book it. */
  is_bookable?: boolean;
  /** Whether a booking of it waits for confirmation. */
  requires_confirmation?: boolean;
  /** Whether it may be booked online; without it, the settings' default. */
  allow_online_booking?: boolean | null;
  /** Order in the lists (lowest first). */
  sort_order?: number;
  /** Whether it is highlighted. */
  is_featured?: boolean;
  /** Its own code, if it has one. */
  sku?: string;
  /** Its barcode, if it has one. */
  barcode?: string;
  /** Internal notes. */
  notes?: string;
}

export interface ServiceListIn {
  /** Only records with these values in the custom fields that are a choice or a yes or no, each as <field id>:<value> (an option, true or false); the ids are in base.record_field.list. */
  field_filters?: string[];
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the name, the category, the SKU or a text custom field. */
  search?: string | null;
  /** Part of the name. */
  name?: string | null;
  /** Only the services of this category. */
  category_id?: string | null;
  /** Only the services of the category with this name. */
  category?: string | null;
  /** Only this pricing: fixed, hourly, from, variable or free. */
  pricing_type?: 'fixed' | 'hourly' | 'from' | 'variable' | 'free' | null;
  /** Lowest price, in cents (minor units of the business's currency). */
  price_min?: number | null;
  /** Highest price, in cents (minor units of the business's currency). */
  price_max?: number | null;
  /** Shortest duration, in minutes. */
  duration_min?: number | null;
  /** Longest duration, in minutes. */
  duration_max?: number | null;
  /** active (offered, with a tax category), unconfigured (offered, no tax category: cannot be charged) or archived (no longer offered). Without it, every offered service. */
  status?: 'active' | 'unconfigured' | 'archived' | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'name' | '-name' | 'category_name' | '-category_name' | 'pricing_type' | '-pricing_type' | 'price' | '-price' | 'duration_minutes' | '-duration_minutes' | 'status' | '-status' | 'created_at' | '-created_at';
}

/** A service as the list shows it, with its custom fields for the download. */
export interface ServiceListRow {
  /** The service's id. */
  id: string;
  /** The service's name, as the diary, the till and the ticket show it. */
  name: string;
  /** Free description; empty for none. */
  description: string;
  /** A one-line description; empty for none. */
  short_description: string;
  /** Its service category's id; null = no category. */
  category_id: string | null;
  /** Its service category's name; null = no category. */
  category_name: string | null;
  /** fixed (its price), hourly, from or variable (the till asks the amount, the price is a suggestion) or free. */
  pricing_type: 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
  /** Price in cents (minor units of the business's currency); Sales charges it with or without VAT, as its setting «Prices include VAT» says. */
  price: number;
  /** Lowest price of a 'from' or 'variable' service, in cents; null = none. */
  min_price: number | null;
  /** Highest price of a 'from' or 'variable' service, in cents; null = none. */
  max_price: number | null;
  /** Internal cost in cents; null for whoever does not see the costs. */
  cost: number | null;
  /** Duration in minutes. */
  duration_minutes: number;
  /** Minutes the professional is kept free after each appointment of it, to clean or get ready. */
  buffer_after: number;
  /** How many customers one slot serves. */
  max_capacity: number;
  /** Whether the diary may book it. */
  is_bookable: boolean;
  /** Whether a booking of it waits for confirmation. */
  requires_confirmation: boolean;
  /** Whether it may be booked online. */
  allow_online_booking: boolean;
  /** Order in the lists (lowest first). */
  sort_order: number;
  /** Whether it is highlighted. */
  is_featured: boolean;
  /** Its own code; empty for none. */
  sku: string;
  /** Its barcode; empty for none. */
  barcode: string;
  /** Internal notes; empty for none. */
  notes: string;
  /** Its tax category's id (Taxes app); null = none yet, so it cannot be charged. */
  tax_category_id: string | null;
  /** Its tax category's key (Taxes app), such as «service.generic»; null = none yet. */
  tax_category_key: string | null;
  /** Its tax category's name, as Taxes shows it; null = none yet. */
  tax_category_name: string | null;
  /** No live tax category: it cannot be charged until it has one. */
  needs_tax_setup: boolean;
  /** active (offered, with a tax category), unconfigured (offered, no tax category: cannot be charged) or archived (no longer offered). */
  status: 'active' | 'unconfigured' | 'archived';
  /** False once it is archived. */
  is_active: boolean;
  /** When it was archived (ISO 8601, with its time zone); null = offered. */
  archived_at: string | null;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created (ISO 8601, with its time zone). */
  created_at: string;
  /** When it last changed (ISO 8601, with its time zone). */
  updated_at: string;
  /** Its value in each active custom field that has one, by the field's id. */
  field_values: Record<string, string>;
}

export interface ServiceOut {
  /** The service's id. */
  id: string;
  /** The service's name, as the diary, the till and the ticket show it. */
  name: string;
  /** Free description; empty for none. */
  description: string;
  /** A one-line description; empty for none. */
  short_description: string;
  /** Its service category's id; null = no category. */
  category_id: string | null;
  /** Its service category's name; null = no category. */
  category_name: string | null;
  /** fixed (its price), hourly, from or variable (the till asks the amount, the price is a suggestion) or free. */
  pricing_type: 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
  /** Price in cents (minor units of the business's currency); Sales charges it with or without VAT, as its setting «Prices include VAT» says. */
  price: number;
  /** Lowest price of a 'from' or 'variable' service, in cents; null = none. */
  min_price: number | null;
  /** Highest price of a 'from' or 'variable' service, in cents; null = none. */
  max_price: number | null;
  /** Internal cost in cents; null for whoever does not see the costs. */
  cost: number | null;
  /** Duration in minutes. */
  duration_minutes: number;
  /** Minutes the professional is kept free after each appointment of it, to clean or get ready. */
  buffer_after: number;
  /** How many customers one slot serves. */
  max_capacity: number;
  /** Whether the diary may book it. */
  is_bookable: boolean;
  /** Whether a booking of it waits for confirmation. */
  requires_confirmation: boolean;
  /** Whether it may be booked online. */
  allow_online_booking: boolean;
  /** Order in the lists (lowest first). */
  sort_order: number;
  /** Whether it is highlighted. */
  is_featured: boolean;
  /** Its own code; empty for none. */
  sku: string;
  /** Its barcode; empty for none. */
  barcode: string;
  /** Internal notes; empty for none. */
  notes: string;
  /** Its tax category's id (Taxes app); null = none yet, so it cannot be charged. */
  tax_category_id: string | null;
  /** Its tax category's key (Taxes app), such as «service.generic»; null = none yet. */
  tax_category_key: string | null;
  /** Its tax category's name, as Taxes shows it; null = none yet. */
  tax_category_name: string | null;
  /** No live tax category: it cannot be charged until it has one. */
  needs_tax_setup: boolean;
  /** active (offered, with a tax category), unconfigured (offered, no tax category: cannot be charged) or archived (no longer offered). */
  status: 'active' | 'unconfigured' | 'archived';
  /** False once it is archived. */
  is_active: boolean;
  /** When it was archived (ISO 8601, with its time zone); null = offered. */
  archived_at: string | null;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  /** When it was created (ISO 8601, with its time zone). */
  created_at: string;
  /** When it last changed (ISO 8601, with its time zone). */
  updated_at: string;
}

/** Only the fields sent change. ``null`` empties the category and the minimum and maximum prices. Archiving and restoring are their own operations: ``is_active`` is not a field. */
export interface ServicePatchIn {
  /** The service's id. */
  id?: string | null;
  /** The service's name, when its id is not known (e.g. said aloud). */
  service?: string | null;
  /** New name. */
  name?: string | null;
  /** Key of the new tax category; it cannot be emptied. */
  tax_category_key?: string | null;
  /** New pricing. */
  pricing_type?: 'fixed' | 'hourly' | 'from' | 'variable' | 'free' | null;
  /** New price in cents (minor units of the business's currency). */
  price?: number | null;
  /** New lowest price in cents (minor units of the business's currency); null removes it. */
  min_price?: number | null;
  /** New highest price in cents (minor units of the business's currency); null removes it. */
  max_price?: number | null;
  /** New cost in cents (minor units of the business's currency). */
  cost?: number | null;
  /** New duration in minutes. */
  duration_minutes?: number | null;
  /** New buffer after each appointment, in minutes. */
  buffer_after?: number | null;
  /** New capacity. */
  max_capacity?: number | null;
  /** New category by id; null leaves it without a category. */
  category_id?: string | null;
  /** New category by name. */
  category?: string | null;
  /** New description. */
  description?: string | null;
  /** New one-line description. */
  short_description?: string | null;
  /** Whether the diary may book it. */
  is_bookable?: boolean | null;
  /** Whether a booking waits for confirmation. */
  requires_confirmation?: boolean | null;
  /** Whether it may be booked online. */
  allow_online_booking?: boolean | null;
  /** New order. */
  sort_order?: number | null;
  /** Whether it is highlighted. */
  is_featured?: boolean | null;
  /** New code. */
  sku?: string | null;
  /** New barcode. */
  barcode?: string | null;
  /** New internal notes. */
  notes?: string | null;
  /** The custom fields' values; the ones not sent stay as they are. When sent, every required field must end up with a value. */
  field_values?: BaseCustomFieldValueIn[] | null;
}

export interface ServiceRefIn {
  /** The service's id. */
  id?: string | null;
  /** The service's name, when its id is not known (e.g. said aloud). */
  service?: string | null;
}

/** What the till, the diary and WhatsApp read of an offered service. */
export interface ServiceSaleOut {
  /** The service's id. */
  id: string;
  /** The service's name, as the diary, the till and the ticket show it. */
  name: string;
  /** fixed (its price), hourly, from or variable (the till asks the amount, the price is a suggestion) or free. */
  pricing_type: 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
  /** Price in cents (minor units of the business's currency); Sales charges it with or without VAT, as its setting «Prices include VAT» says. */
  price: number;
  /** Lowest price of a 'from' or 'variable' service, in cents; null = none. */
  min_price: number | null;
  /** Highest price of a 'from' or 'variable' service, in cents; null = none. */
  max_price: number | null;
  /** Duration in minutes. */
  duration_minutes: number;
  /** Minutes the professional is kept free after each appointment of it, to clean or get ready. */
  buffer_after: number;
  /** Whether the diary may book it. */
  is_bookable: boolean;
  /** Whether it may be booked online. */
  allow_online_booking: boolean;
  /** Its service category's id; null = no category. */
  category_id: string | null;
  /** Its service category's name; null = no category. */
  category_name: string | null;
  /** Its tax category's id (Taxes app); null = none yet, so it cannot be charged. */
  tax_category_id: string | null;
  /** Its tax category's key (Taxes app), such as «service.generic»; null = none yet. */
  tax_category_key: string | null;
  /** No live tax category: it cannot be charged until it has one. */
  needs_tax_setup: boolean;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
}

export interface ServicesOut {
  /** How many services were created. */
  created: number;
  /** Their ids, in the order they were sent. */
  ids: string[];
}

export interface SessionDetailOut {
  /** The session's id. */
  id: string;
  /** The id of the voucher sold it comes from. */
  grant_id: string;
  /** The id of the voucher of the catalog that voucher was sold from. */
  package_id: string;
  /** The name of the voucher of the catalog that voucher was sold from. */
  package_name: string;
  /** The id of the voucher's owner (Customers). */
  customer_id: string;
  /** The id of the service it pays; null = none said. */
  service_id: string | null;
  /** held (reserved for a line of an open check), consumed (spent), released (let go before the sale was charged), expired (held past its deadline) or returned (given back by a refund or a void). */
  status: 'held' | 'consumed' | 'released' | 'expired' | 'returned';
  /** The id of the line of the open check (Sales) it pays; null = spent outside the till. */
  order_line_id: string | null;
  /** Until when it stays held (ISO 8601, with its time zone); null when it is not held. */
  hold_until: string | null;
  /** The id of the sale it was spent in (Sales); null = none. */
  sale_id: string | null;
  /** Sessions the voucher has left now; null = unlimited. */
  remaining: number | null;
  /** The voucher is past its expiry. */
  voucher_expired: boolean;
  /** What the session is worth, VAT included, in cents (minor units of the business's currency): what is left of the voucher's price ÷ the sessions it has left, fixed when delivered; null until then and on an unlimited voucher. */
  value: number | null;
  /** How a person tells it apart: the package, its owner if the reader may see customers and the service, «5 haircuts · Lucía Pérez · Haircut». */
  label: string;
}

export interface SessionRefIn {
  /** The id of the session of a voucher sold. */
  id: string;
}

/** Only the fields sent change. */
export interface SettingsIn {
  /** Duration a new service takes, in minutes. */
  default_duration?: number | null;
  /** Buffer after each appointment that a new service takes, in minutes. */
  default_buffer_time?: number | null;
  /** Key of the tax category a new service takes; null or empty removes it. */
  default_tax_category_key?: string | null;
  /** Whether the public booking page shows prices. */
  show_prices?: boolean | null;
  /** Whether the public booking page shows durations. */
  show_duration?: boolean | null;
  /** Whether a new service may be booked online. */
  allow_online_booking?: boolean | null;
}

export interface SettingsOut {
  /** Duration a new service takes, in minutes. */
  default_duration: number;
  /** Buffer after each appointment that a new service takes, in minutes. */
  default_buffer_time: number;
  /** The id of the tax category (Taxes app) a new service takes; null = none. */
  default_tax_category_id: string | null;
  /** The key of the tax category a new service takes, such as «service.generic»; null = none. */
  default_tax_category_key: string | null;
  /** The name of the tax category a new service takes, as Taxes shows it; null = none. */
  default_tax_category_name: string | null;
  /** Whether the public booking page shows prices. */
  show_prices: boolean;
  /** Whether the public booking page shows durations. */
  show_duration: boolean;
  /** Whether a new service may be booked online. */
  allow_online_booking: boolean;
  /** When the settings last changed (ISO 8601, with its time zone); null = never saved. */
  updated_at: string | null;
}

export interface TenderOptionOut {
  /** The voucher sold (the purchase) that would pay. */
  grant_id: string;
  /** The id of the voucher of the catalog it was sold from. */
  package_id: string;
  /** The name of the voucher of the catalog it was sold from. */
  package_name: string;
  /** When it was bought (ISO 8601, with its time zone). */
  granted_at: string;
  /** Sessions it gives, adjustments included; null = unlimited. */
  max_uses: number | null;
  /** Sessions spent or held now. */
  used: number;
  /** Sessions left now; null = unlimited. */
  remaining_before: number | null;
  /** Sessions left after this one; null = unlimited. */
  remaining_after: number | null;
  /** Whether it has no limit of sessions. */
  is_unlimited: boolean;
  /** When it expires (ISO 8601, with its time zone); null = never. */
  expires_at: string | null;
  /** The one the till spends first. */
  is_default: boolean;
  /** Why it goes first: only_option, finite_before_unlimited, expires_first, already_started, fewest_sessions_left, oldest_voucher or stable_order; empty on the others. */
  default_reason: '' | 'only_option' | 'finite_before_unlimited' | 'expires_first' | 'already_started' | 'fewest_sessions_left' | 'oldest_voucher' | 'stable_order';
  /** How many vouchers can pay this line. */
  candidate_count: number;
}

export interface TenderOptionsIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** The customer whose vouchers pay the line, by id (Customers). */
  customer_id?: string | null;
  /** The customer, by name or phone, when the id is not known. */
  customer?: string | null;
  /** The service of the line to pay, by id. */
  service_id?: string | null;
  /** The service, by name. */
  service?: string | null;
}

export interface VoidCheckOut {
  /** The voucher sold's id. */
  id: string;
  /** Whether it can be voided now. */
  voidable: boolean;
  /** Why not: already_voided, or in_use (a session was spent or is held); empty when it can. */
  reason: '' | 'already_voided' | 'in_use';
  /** Sessions spent or held now. */
  used: number;
}

export interface VoidIn {
  /** The voucher sold's id, from service.grant.list. */
  id: string;
  /** Why it is voided, in the operator's words; it stays on its record. */
  reason: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Assigns a professional of Staff to a service, with their own duration and price if they have them. Assigning someone who already performs the service changes their own duration and price instead of adding another assignment. */
    'service.assignment.assign': { input: AssignIn; output: AssignmentOut };
    /** Who may perform a service: the active, bookable professionals with an active assignment to it, with their own duration and price, main service first. An empty list means nobody was assigned to it, and Appointments then lets the whole bookable team do it. */
    'service.assignment.eligible': { input: EligibleIn; output: Page_EligibleOut_ };
    /** One professional's assignment to a service, by its id: the service, the professional, their own duration and price if any, and whether it is active. The assignment's id comes from service.assignment.list, by the service or the professional. */
    'service.assignment.get': { input: ByIdIn; output: AssignmentDetailOut };
    /** Lists who performs each service: the professionals of a service, or the services of a professional, with their own duration and price, main service first. */
    'service.assignment.list': { input: AssignmentListIn; output: Page_AssignmentOut_ };
    /** Removes a professional from a service: they no longer perform it. The assignment's id comes from service.assignment.list, by the service or the professional. */
    'service.assignment.remove': { input: AssignmentRefIn; output: DeletedOut };
    /** Changes a professional's assignment to a service: their own duration or price, whether it is their main service, or whether the assignment is on. Only the fields sent change; null on the duration or the price goes back to the service's. The assignment's id comes from service.assignment.list. */
    'service.assignment.update': { input: AssignmentPatchIn; output: AssignmentOut };
    /** How many services are offered, how many of them can be charged and how many still need a tax category before they can be. */
    'service.catalog.status': { input: Record<string, never>; output: CatalogStatusOut };
    /** Creates a service category, at the root or inside another one; its name is unique among the live categories, ignoring case. */
    'service.category.create': { input: CategoryIn; output: CategoryOut };
    /** Deletes a service category: its services stay, without a category, its subcategories move up to its parent, and its name is free again. */
    'service.category.delete': { input: CategoryRefIn; output: DeletedOut };
    /** One service category, named by its id or its name, with its parent and how many offered services it has. */
    'service.category.get': { input: CategoryRefIn; output: CategoryOut };
    /** Lists the service categories in their order, with their parent and how many offered services each one has, filtered by name or by parent. */
    'service.category.list': { input: CategoryListIn; output: Page_CategoryOut_ };
    /** Changes a service category, named by its id or its name: only the fields sent change, and a null parent makes it a root category. */
    'service.category.update': { input: CategoryPatchIn; output: CategoryOut };
    /** Adjusts a voucher sold, with the reason: gives sessions or a later expiry as a courtesy, or takes sessions to correct its balance. It never takes more sessions than are left, and the adjustment stays among the voucher's movements. */
    'service.grant.adjust': { input: AdjustIn; output: GrantOut };
    /** What can be adjusted on a voucher sold: its sessions, if it has a limit, and its expiry, if it has one; a voided voucher cannot be adjusted. It changes nothing: service.grant.adjust adjusts it. */
    'service.grant.adjust_check': { input: ByIdIn; output: AdjustCheckOut };
    /** Sells a voucher of the catalog to a customer, with the amount paid and the sale that charged it; its terms are frozen and its expiry counts from the purchase. The customer is named by id, name, phone or email, and the sale's line is only needed when the sale charged several. Without the sale that charged it at the till, its sessions count for nobody's commission. */
    'service.grant.create': { input: GrantIn; output: GrantOut };
    /** One voucher sold, by its id: its package, its owner, the day it was sold, its balance of sessions, its expiry and whether it was voided. The voucher's id comes from service.grant.list, by its owner's name or phone, or by its package. */
    'service.grant.get': { input: ByIdIn; output: GrantDetailOut };
    /** Links a voucher sold without its sale to the sale that charged it, and to its line when the sale charged several. From now on its sessions count for whoever does them, the ones already done stay at 0, and that much of the line stops counting for the seller, on the day of that sale. The voucher's id comes from service.grant.list (by its owner's name or phone, or its package). */
    'service.grant.link': { input: GrantSaleIn; output: GrantOut };
    /** Lists the vouchers sold, most recent first, with the sessions used and left, the expiry and whether each one was voided. Filters by package, by customer (id, name, phone or email) or by status. */
    'service.grant.list': { input: GrantListIn; output: Page_ListedGrantOut_ };
    /** Lists the live vouchers whose customer card was deleted or erased, most recent first, with what is left and the customer's reference, without personal data. */
    'service.grant.list_orphans': { input: PageIn; output: Page_OrphanOut_ };
    /** Spends one session of a voucher sold outside the till, optionally on a service it covers, with the professional who did it and its appointment or sale. The session's value counts in that professional's production and commission; without one, it counts for nobody. It is refused when the voucher is voided, expired or has no sessions left. */
    'service.grant.redeem': { input: RedeemIn; output: RedemptionOut };
    /** Whether a session of a voucher sold can be spent now, optionally on a service, and if not, why: voided, expired, no sessions left or the service not covered. It changes nothing: service.grant.redeem spends it. */
    'service.grant.redeem_check': { input: RedeemCheckIn; output: RedeemCheckOut };
    /** The vouchers of a customer that can pay a line of a service at the till now: they cover the service, have sessions left and have not expired. The first one is the one the till spends first, with the reason: counted sessions before unlimited, then the one expiring first, the one already started, the one with fewest sessions left, the one bought first. */
    'service.grant.tender_options': { input: TenderOptionsIn; output: Page_TenderOptionOut_ };
    /** Voids a voucher sold by mistake, with the reason; only a voucher never used can be voided. It can no longer be spent and stays as a record. No money moves: a refund is made in Sales. */
    'service.grant.void': { input: VoidIn; output: GrantOut };
    /** Whether a voucher sold can be voided now and, if not, why: already voided, or already in use. It changes nothing: service.grant.void voids it. */
    'service.grant.void_check': { input: ByIdIn; output: VoidCheckOut };
    /** Lists the movements of a voucher of the catalog, most recent first: every session and every courtesy or correction, of every customer, with who and why. The voucher of the catalog is named by its id or its name, deleted ones included. */
    'service.movement.list': { input: MovementListIn; output: Page_MovementOut_ };
    /** Creates a voucher of the catalog: the services it covers, each once with its sessions, and its uses, validity, discount and closed price. Without a uses limit it is unlimited, without a validity it never expires, and without a closed price it costs the sum of its lines minus the discount. Its validity counts in days from each purchase. */
    'service.package.create': { input: PackageIn; output: PackageOut };
    /** Deletes a voucher from the catalog: it can no longer be sold, while the ones already sold are still spent, adjusted and voided as before. */
    'service.package.delete': { input: PackageRefIn; output: DeletedOut };
    /** One voucher of the catalog with its lines, discount, closed price, uses and validity, named by its id or its name, deleted ones included. */
    'service.package.get': { input: PackageRefIn; output: PackageOut };
    /** Lists the vouchers of the catalog with their lines, discount, closed price, uses and validity, filtered by name or status. Without a status it lists the active and the archived ones; status=deleted lists the deleted ones somebody bought. */
    'service.package.list': { input: PackageListIn; output: Page_PackageOut_ };
    /** Changes a voucher of the catalog, named by its id or its name: only the fields sent change, and null removes its closed price, validity or uses limit. Its lines never change, and the vouchers already sold keep their terms. */
    'service.package.update': { input: PackagePatchIn; output: PackageOut };
    /** The name of one record of Sales or Appointments that a voucher or one of its sessions refers to, given by exactly one id. A sale is named by its number, a line of a sale or of an open check by what it charges, an appointment as Appointments names it, and a refund or a voided sale by its sale. It answers 409 when that app is off. */
    'service.record.get': { input: RecordRefIn; output: BaseRecordNameOut };
    /** Archives a service: it is no longer offered nor bookable, while its history, the appointments already booked and the vouchers that include it are kept. Archiving an archived service changes nothing; service.service.restore brings it back. */
    'service.service.archive': { input: ServiceRefIn; output: ServiceOut };
    /** Creates up to 500 services at once, all of them or none: a line that cannot be created says why under its own field, and then nothing is created. Each line takes the same data and the same defaults from the settings as creating one service. */
    'service.service.bulk_create': { input: ServiceBulkIn; output: ServicesOut };
    /** Create a service of the catalog at its price. What it does not say takes the settings (service.settings.get): its duration, buffer after, online booking and tax category. Every service needs a tax category: when neither the request nor the settings (default_tax_category_key) give one, it is refused, so it is settled first: the one the business's other services share (tax_category_key of service.service.list) or, when they have none or differ, the one the business chooses. */
    'service.service.create': { input: ServiceCreateIn; output: ServiceDetailOut };
    /** One service of the catalog with all its data and its custom fields, named by its id or by its name among the offered ones (an archived one only by its id). */
    'service.service.get': { input: ServiceRefIn; output: ServiceDetailOut };
    /** Lists the services of the catalog with their category, pricing, price, duration, status and custom fields. It filters by text, category, pricing, price, duration or custom fields. Without a status it lists every offered service; status=archived lists the archived ones, and status=unconfigured the offered ones without a tax category, which cannot be charged yet. */
    'service.service.list': { input: ServiceListIn; output: Page_ServiceListRow_ };
    /** The catalog to sell and to book: the offered services with their pricing, price, duration, category and tax category, filtered by name or category. needs_tax_setup marks the ones that cannot be charged yet. Unlike service.service.list, it carries only what a sale or a booking needs and never lists an archived service. */
    'service.service.list_for_sale': { input: ServiceForSaleIn; output: Page_ServiceSaleOut_ };
    /** Restores an archived service, named by its id or by its name among the archived ones: it is offered and bookable again. Restoring a service that is not archived changes nothing. */
    'service.service.restore': { input: ArchivedServiceRefIn; output: ServiceOut };
    /** Sets the image a service shows: one of ERPlora's shared library by its reference (catalog:<folder>/<name>), or empty to show none. The service is named by its id or its name. Anything else, a photo of its own included (only its upload writes one), is refused before anything changes; the photo of its own it had is deleted once this is saved. */
    'service.service.set_image': { input: ServiceImageIn; output: ServiceOut };
    /** Proposes images of ERPlora's shared image library for a service's photo, the best matches for its name first, each with its title and its reference. The service is named by its id or its name, and the library is searched by that name in either of its languages. It sets none: service.service.set_image sets the one chosen, by its reference (catalog:<folder>/<name>). */
    'service.service.suggest_image': { input: ServiceImageSuggestIn; output: ServiceImageSuggestOut };
    /** Changes a service, named by its id or its name: only the fields sent change, and null empties its category or its minimum and maximum prices. Its tax category can be changed, never emptied. Archiving and restoring are their own operations. */
    'service.service.update': { input: ServicePatchIn; output: ServiceDetailOut };
    /** Keeps a photo of the service, a JPG, PNG or WebP of 2 MB at most, as its image. The photo is stored as a 512 × 512 WebP of its own, within the plan's storage space, and replaces the image the service had; a photo of its own it had is deleted once this is saved. */
    'service.service.upload_image': { input: ServiceImageUploadIn; output: ServiceOut };
    /** One session of a voucher sold, by its id: its voucher, its owner, the service it pays and its status (held, consumed, released, expired or returned). The session a line of an open check holds is that line's voucher_session_id, as sale.order.get gives it. */
    'service.session.get': { input: SessionRefIn; output: SessionDetailOut };
    /** The service settings: the duration, buffer, tax category and online booking a new service takes, and whether the public booking page shows prices and durations. */
    'service.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Saves the service settings; only the fields sent change. The duration, buffer, online booking and tax category are what a new service takes when it does not set them; show_prices and show_duration decide what the public booking page shows. */
    'service.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
