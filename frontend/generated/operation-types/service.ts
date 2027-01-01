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
  id: string;
  /** It has a limit of sessions to add to or take from. */
  can_add_uses: boolean;
  /** It has an expiry to extend. */
  can_extend: boolean;
  uses_left: number | null;
  expires_at: string | null;
  reason: '' | 'already_voided';
}

export interface AdjustIn {
  /** The id of the record. */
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
  id: string;
  service_id: string;
  service_name: string;
  member_id: string;
  member_name: string;
  custom_duration: number | null;
  custom_price: number | null;
  is_primary: boolean;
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
  /** Only the professionals of this service. */
  service_id?: string | null;
  /** Only the professionals of the service with this name. */
  service?: string | null;
  /** Only the services of this professional. */
  member_id?: string | null;
  /** Only the services of the professional with this name. */
  member?: string | null;
}

export interface AssignmentOut {
  id: string;
  service_id: string;
  service_name: string;
  member_id: string;
  member_name: string;
  custom_duration: number | null;
  custom_price: number | null;
  is_primary: boolean;
  is_active: boolean;
  /** What it lasts with this professional: their own duration or the service's. */
  duration: number;
  /** What it costs with this professional: their own price or the service's. */
  price: number;
}

/** Only the fields sent change; ``null`` removes an own duration or price. */
export interface AssignmentPatchIn {
  /** The id of the record. */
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
  /** The id of the record. */
  id: string;
}

export interface ByIdIn {
  /** The id of the record. */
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
  /** Only the categories inside this one. */
  parent_id?: string | null;
  /** Order (by order, then name); a leading '-' reverses it. */
  sort?: 'sort_order' | '-sort_order' | 'name' | '-name' | 'parent_name' | '-parent_name' | 'service_count' | '-service_count';
}

export interface CategoryOut {
  id: string;
  name: string;
  description: string;
  parent_id: string | null;
  parent_name: string | null;
  icon: string;
  color: string;
  sort_order: number;
  /** Offered services in it. */
  service_count: number;
  created_at: string;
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
  /** New icon. */
  icon?: string | null;
  /** New colour. */
  color?: string | null;
  /** New order. */
  sort_order?: number | null;
}

export interface CategoryRefIn {
  /** The category's id. */
  id?: string | null;
  /** The category's name, when its id is not known. */
  category?: string | null;
}

export interface DeletedOut {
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
  member_id: string;
  full_name: string;
  color: string;
  custom_duration: number | null;
  custom_price: number | null;
  is_primary: boolean;
  duration: number;
  price: number;
}

export interface GrantDetailOut {
  id: string;
  package_id: string;
  package_name: string;
  customer_id: string;
  /** The customer's name; null when the card is gone or may not be read. */
  customer_name: string | null;
  /** When the customer's card was deleted or erased. */
  customer_deleted_at: string | null;
  granted_at: string;
  source: 'manual' | 'sale';
  sale_id: string | null;
  amount: number;
  net_amount: number;
  tax_amount: number;
  note: string;
  /** Sessions in all: the ones sold plus the adjustments; null = unlimited. */
  max_uses: number | null;
  /** Sessions given afterwards. */
  uses_added: number;
  /** Sessions taken afterwards to correct the balance. */
  uses_removed: number;
  /** Days its expiry was extended. */
  days_added: number;
  /** Sessions spent. */
  used: number;
  /** Sessions left; null = unlimited. */
  remaining: number | null;
  /** When it expires; null = never. */
  expires_at: string | null;
  is_expired: boolean;
  status: 'active' | 'voided';
  voided_at: string | null;
  voided_by: string;
  /** No person did it (voided_by): the platform (the system, an automation, a recovery). */
  voided_by_platform: boolean;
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
  /** Only the sales of this package. */
  package_id?: string | null;
  /** Only the sales of the package with this name. */
  package?: string | null;
  /** Only the vouchers of this customer. */
  customer_id?: string | null;
  /** Only the vouchers of the customer with this name, phone or email. */
  customer?: string | null;
  /** active or voided; without it, both. */
  status?: 'active' | 'voided' | null;
  /** Order (the most recent first by default); a leading '-' is descending. */
  sort?: 'granted_at' | '-granted_at' | 'amount' | '-amount';
}

export interface GrantOut {
  id: string;
  package_id: string;
  package_name: string;
  customer_id: string;
  /** The customer's name; null when the card is gone or may not be read. */
  customer_name: string | null;
  /** When the customer's card was deleted or erased. */
  customer_deleted_at: string | null;
  granted_at: string;
  source: 'manual' | 'sale';
  sale_id: string | null;
  amount: number;
  net_amount: number;
  tax_amount: number;
  note: string;
  /** Sessions in all: the ones sold plus the adjustments; null = unlimited. */
  max_uses: number | null;
  /** Sessions given afterwards. */
  uses_added: number;
  /** Sessions taken afterwards to correct the balance. */
  uses_removed: number;
  /** Days its expiry was extended. */
  days_added: number;
  /** Sessions spent. */
  used: number;
  /** Sessions left; null = unlimited. */
  remaining: number | null;
  /** When it expires; null = never. */
  expires_at: string | null;
  is_expired: boolean;
  status: 'active' | 'voided';
  voided_at: string | null;
  voided_by: string;
  /** No person did it (voided_by): the platform (the system, an automation, a recovery). */
  voided_by_platform: boolean;
  void_reason: string;
  /** Live and never used: it can be voided. */
  can_void: boolean;
  /** Live, with a limit of sessions or an expiry: it can be adjusted. */
  can_adjust: boolean;
}

export interface GrantSaleIn {
  /** The id of the record. */
  id: string;
  /** The sale that charged it (Sales): from now on its sessions count for whoever does them. */
  sale_id?: string | null;
  /** The line of that sale that charged it; only needed when the sale charged several (Sales). */
  sale_line_id?: string | null;
}

export interface ListedGrantOut {
  id: string;
  package_id: string;
  package_name: string;
  customer_id: string;
  /** The customer's name; null when the card is gone or may not be read. */
  customer_name: string | null;
  /** When the customer's card was deleted or erased. */
  customer_deleted_at: string | null;
  granted_at: string;
  source: 'manual' | 'sale';
  sale_id: string | null;
  amount: number;
  net_amount: number;
  tax_amount: number;
  note: string;
  /** Sessions in all: the ones sold plus the adjustments; null = unlimited. */
  max_uses: number | null;
  /** Sessions given afterwards. */
  uses_added: number;
  /** Sessions taken afterwards to correct the balance. */
  uses_removed: number;
  /** Days its expiry was extended. */
  days_added: number;
  /** Sessions spent. */
  used: number;
  /** Sessions left; null = unlimited. */
  remaining: number | null;
  /** When it expires; null = never. */
  expires_at: string | null;
  is_expired: boolean;
  status: 'active' | 'voided';
  voided_at: string | null;
  voided_by: string;
  /** No person did it (voided_by): the platform (the system, an automation, a recovery). */
  voided_by_platform: boolean;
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
  id: string;
  /** held (a session reserved at the till), consumed (a session spent), released, expired, returned (given back by a refund or a void), adjusted (a courtesy) or corrected (sessions taken). */
  kind: 'held' | 'consumed' | 'released' | 'expired' | 'returned' | 'adjusted' | 'corrected';
  at: string;
  grant_id: string;
  customer_id: string;
  customer_name: string | null;
  service_id: string | null;
  service_name: string | null;
  /** The professional who did a session: the one said when it was spent outside the till, or who served its line of the sale (the check's when the line says nobody); null = nobody said (and on an adjustment). */
  member_id: string | null;
  member_name: string | null;
  sale_id: string | null;
  /** The number Sales names the sale by (e.g. 20261123-0003); null when the reader cannot read that sale (Sales off, or a sale not theirs to see). */
  sale_number: string | null;
  appointment_id: string | null;
  /** A session held for a line of a check and spent when the sale was charged; false = one spent outside the till, whose actor is who spent it and whose note says why (and on an adjustment). */
  at_till: boolean;
  note: string;
  actor: string;
  /** No person did it (actor): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  uses_delta: number;
  days_delta: number;
  reason: string;
}

export interface OrphanOut {
  id: string;
  package_id: string;
  package_name: string;
  customer_id: string;
  customer_deleted_at: string;
  granted_at: string;
  amount: number;
  remaining: number | null;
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
  id: string;
  service_id: string;
  service_name: string;
  service_price: number;
  sessions: number;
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
  id: string;
  name: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_percent_bp: number;
  discount_amount: number;
  /** Its discount as the list shows it («10%», «€5.00»); empty for none. */
  discount: string;
  fixed_price: number | null;
  validity_days: number | null;
  max_uses: number | null;
  is_active: boolean;
  is_featured: boolean;
  sort_order: number;
  status: 'active' | 'archived' | 'deleted';
  item_count: number;
  items: PackageItemOut[];
  /** How many times it was sold (voided included). */
  grant_count: number;
  created_at: string;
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
  /** The id of the record. */
  id: string;
  /** The service to perform, by id. */
  service_id?: string | null;
  /** The service to perform, by name. */
  service?: string | null;
}

export interface RedeemCheckOut {
  id: string;
  redeemable: boolean;
  reason: '' | 'voided' | 'expired' | 'no_uses_left' | 'does_not_cover_service';
  remaining: number | null;
}

export interface RedeemIn {
  /** The id of the record. */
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
  id: string;
  grant_id: string;
  service_id: string | null;
  service_name: string | null;
  /** The professional who did it; null = nobody said. */
  member_id: string | null;
  member_name: string | null;
  redeemed_at: string;
  /** Sessions left after this one; null = unlimited. */
  remaining: number | null;
}

export interface ServiceBulkIn {
  /** The services to create (up to 500): all of them or none, each one as service.create takes it. */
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
  id: string;
  name: string;
  description: string;
  short_description: string;
  category_id: string | null;
  category_name: string | null;
  pricing_type: 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
  price: number;
  min_price: number | null;
  max_price: number | null;
  /** Internal cost in cents; null for whoever does not see the costs. */
  cost: number | null;
  duration_minutes: number;
  buffer_after: number;
  max_capacity: number;
  is_bookable: boolean;
  requires_confirmation: boolean;
  allow_online_booking: boolean;
  sort_order: number;
  is_featured: boolean;
  sku: string;
  barcode: string;
  notes: string;
  tax_category_id: string | null;
  tax_category_key: string | null;
  tax_category_name: string | null;
  /** No live tax category: it cannot be charged until it has one. */
  needs_tax_setup: boolean;
  status: 'active' | 'unconfigured' | 'archived';
  is_active: boolean;
  archived_at: string | null;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  created_at: string;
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
  id: string;
  name: string;
  description: string;
  short_description: string;
  category_id: string | null;
  category_name: string | null;
  pricing_type: 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
  price: number;
  min_price: number | null;
  max_price: number | null;
  /** Internal cost in cents; null for whoever does not see the costs. */
  cost: number | null;
  duration_minutes: number;
  buffer_after: number;
  max_capacity: number;
  is_bookable: boolean;
  requires_confirmation: boolean;
  allow_online_booking: boolean;
  sort_order: number;
  is_featured: boolean;
  sku: string;
  barcode: string;
  notes: string;
  tax_category_id: string | null;
  tax_category_key: string | null;
  tax_category_name: string | null;
  /** No live tax category: it cannot be charged until it has one. */
  needs_tax_setup: boolean;
  status: 'active' | 'unconfigured' | 'archived';
  is_active: boolean;
  archived_at: string | null;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  created_at: string;
  updated_at: string;
  /** Its value in each active custom field that has one, by the field's id. */
  field_values: Record<string, string>;
}

export interface ServiceOut {
  id: string;
  name: string;
  description: string;
  short_description: string;
  category_id: string | null;
  category_name: string | null;
  pricing_type: 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
  price: number;
  min_price: number | null;
  max_price: number | null;
  /** Internal cost in cents; null for whoever does not see the costs. */
  cost: number | null;
  duration_minutes: number;
  buffer_after: number;
  max_capacity: number;
  is_bookable: boolean;
  requires_confirmation: boolean;
  allow_online_booking: boolean;
  sort_order: number;
  is_featured: boolean;
  sku: string;
  barcode: string;
  notes: string;
  tax_category_id: string | null;
  tax_category_key: string | null;
  tax_category_name: string | null;
  /** No live tax category: it cannot be charged until it has one. */
  needs_tax_setup: boolean;
  status: 'active' | 'unconfigured' | 'archived';
  is_active: boolean;
  archived_at: string | null;
  /** Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, or empty. */
  image: string;
  /** Where the Hub serves its image; empty: it has none (show its initials). */
  image_url: string;
  created_at: string;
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
  id: string;
  name: string;
  pricing_type: 'fixed' | 'hourly' | 'from' | 'variable' | 'free';
  price: number;
  min_price: number | null;
  max_price: number | null;
  duration_minutes: number;
  buffer_after: number;
  is_bookable: boolean;
  allow_online_booking: boolean;
  category_id: string | null;
  category_name: string | null;
  tax_category_id: string | null;
  tax_category_key: string | null;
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
  id: string;
  grant_id: string;
  package_id: string;
  package_name: string;
  customer_id: string;
  service_id: string | null;
  status: 'held' | 'consumed' | 'released' | 'expired' | 'returned';
  order_line_id: string | null;
  hold_until: string | null;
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
  /** The session of the voucher. */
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
  default_duration: number;
  default_buffer_time: number;
  default_tax_category_id: string | null;
  default_tax_category_key: string | null;
  default_tax_category_name: string | null;
  show_prices: boolean;
  show_duration: boolean;
  allow_online_booking: boolean;
  updated_at: string | null;
}

export interface TenderOptionOut {
  /** The voucher sold (the purchase) that would pay. */
  grant_id: string;
  package_id: string;
  package_name: string;
  granted_at: string;
  /** Sessions it gives, adjustments included; null = unlimited. */
  max_uses: number | null;
  /** Sessions spent or held now. */
  used: number;
  /** Sessions left now; null = unlimited. */
  remaining_before: number | null;
  /** Sessions left after this one; null = unlimited. */
  remaining_after: number | null;
  is_unlimited: boolean;
  expires_at: string | null;
  /** The one the till spends first. */
  is_default: boolean;
  /** Why it goes first; empty on the others. */
  default_reason: '' | 'only_option' | 'finite_before_unlimited' | 'expires_first' | 'already_started' | 'fewest_sessions_left' | 'oldest_voucher' | 'stable_order';
  /** How many vouchers can pay this line. */
  candidate_count: number;
}

export interface TenderOptionsIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** The customer whose vouchers pay the line, by id. */
  customer_id?: string | null;
  /** The customer, by name or phone, when the id is not known. */
  customer?: string | null;
  /** The service of the line to pay, by id. */
  service_id?: string | null;
  /** The service, by name. */
  service?: string | null;
}

export interface VoidCheckOut {
  id: string;
  voidable: boolean;
  reason: '' | 'already_voided' | 'in_use';
  used: number;
}

export interface VoidIn {
  /** The id of the record. */
  id: string;
  /** Why it is voided, in the operator's words; it stays on its record. */
  reason: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Assigning someone who already has the service changes their own duration and price. **How to call it:** ```js client.api.call('service.assignment.assign', {...}) ``` With an API key: `POST /service/assignments/assign` **In the manual:** - Assign a professional to a service (`SERVICE-F31`) */
    'service.assignment.assign': { input: AssignIn; output: AssignmentOut };
    /** **How to call it:** ```js client.api.call('service.assignment.eligible', {...}) ``` With an API key: `GET /service/assignments/eligible` **In the manual:** - Know who can perform a service (`SERVICE-F33`) */
    'service.assignment.eligible': { input: EligibleIn; output: Page_EligibleOut_ };
    /** **How to call it:** ```js client.api.call('service.assignment.get', {...}) ``` With an API key: `GET /service/assignments/detail` **In the manual:** - Change or remove a professional from a service (`SERVICE-F32`) */
    'service.assignment.get': { input: ByIdIn; output: AssignmentDetailOut };
    /** **How to call it:** ```js client.api.call('service.assignment.list', {...}) ``` With an API key: `GET /service/assignments` **In the manual:** - Assign a professional to a service (`SERVICE-F31`) - Change or remove a professional from a service (`SERVICE-F32`) */
    'service.assignment.list': { input: AssignmentListIn; output: Page_AssignmentOut_ };
    /** **How to call it:** ```js client.api.call('service.assignment.remove', {...}) ``` With an API key: `POST /service/assignments/remove` **In the manual:** - Change or remove a professional from a service (`SERVICE-F32`) */
    'service.assignment.remove': { input: AssignmentRefIn; output: DeletedOut };
    /** Only the fields sent change; ``null`` removes an own duration or price. **How to call it:** ```js client.api.call('service.assignment.update', {...}) ``` With an API key: `POST /service/assignments/update` **In the manual:** - Change or remove a professional from a service (`SERVICE-F32`) */
    'service.assignment.update': { input: AssignmentPatchIn; output: AssignmentOut };
    /** **How to call it:** ```js client.api.call('service.catalog.status', {}) ``` With an API key: `GET /service/catalog/status` **In the manual:** - Add a service (`SERVICE-F01`) */
    'service.catalog.status': { input: Record<string, never>; output: CatalogStatusOut };
    /** **How to call it:** ```js client.api.call('service.category.create', {...}) ``` With an API key: `POST /service/categories` **In the manual:** - Create and edit categories (`SERVICE-F07`) */
    'service.category.create': { input: CategoryIn; output: CategoryOut };
    /** **How to call it:** ```js client.api.call('service.category.delete', {...}) ``` With an API key: `POST /service/categories/delete` **In the manual:** - Delete a category (`SERVICE-F08`) */
    'service.category.delete': { input: CategoryRefIn; output: DeletedOut };
    /** **How to call it:** ```js client.api.call('service.category.get', {...}) ``` With an API key: `GET /service/categories/detail` **In the manual:** - Create and edit categories (`SERVICE-F07`) */
    'service.category.get': { input: CategoryRefIn; output: CategoryOut };
    /** **How to call it:** ```js client.api.call('service.category.list', {...}) ``` With an API key: `GET /service/categories` **In the manual:** - Create and edit categories (`SERVICE-F07`) - Delete a category (`SERVICE-F08`) */
    'service.category.list': { input: CategoryListIn; output: Page_CategoryOut_ };
    /** Only the fields sent change; ``parent_id: null`` makes it a root category. **How to call it:** ```js client.api.call('service.category.update', {...}) ``` With an API key: `POST /service/categories/update` **In the manual:** - Create and edit categories (`SERVICE-F07`) */
    'service.category.update': { input: CategoryPatchIn; output: CategoryOut };
    /** **How to call it:** ```js client.api.call('service.grant.adjust', {...}) ``` With an API key: `POST /service/grants/adjust` **In the manual:** - Give sessions, extend the expiry or correct the balance (`SERVICE-F18`) */
    'service.grant.adjust': { input: AdjustIn; output: GrantOut };
    /** **How to call it:** ```js client.api.call('service.grant.adjust_check', {...}) ``` With an API key: `GET /service/grants/adjust_check` **In the manual:** - Give sessions, extend the expiry or correct the balance (`SERVICE-F18`) */
    'service.grant.adjust_check': { input: ByIdIn; output: AdjustCheckOut };
    /** Grants (sells) a voucher of the catalog to a customer (by name or phone), with the amount paid and the sale that charged it (and its line, if the sale charged several): its uses and validity are frozen and its expiry counts from the purchase. Without the sale that charged it at the till, its sessions count for nobody's commission. **How to call it:** ```js client.api.call('service.grant.create', {...}) ``` With an API key: `POST /service/grants` **In the manual:** - Sell a voucher to a customer (`SERVICE-F14`) */
    'service.grant.create': { input: GrantIn; output: GrantOut };
    /** **How to call it:** ```js client.api.call('service.grant.get', {...}) ``` With an API key: `GET /service/grants/detail` **In the manual:** - Void a voucher sold by mistake (`SERVICE-F17`) - Give sessions, extend the expiry or correct the balance (`SERVICE-F18`) - Spend a session outside the checkout (`SERVICE-F21`) - Pay a line with a voucher (`SERVICE-F22`) */
    'service.grant.get': { input: ByIdIn; output: GrantDetailOut };
    /** Links a voucher granted without its sale to the sale (and the line, if it charged several) that charged it: from now on its sessions count for whoever does them, the ones already done stay at 0, and that much of the line stops counting for the seller, on the day of that sale. The voucher's id comes from service.grant.list (by its owner's name or phone, or its package). **How to call it:** ```js client.api.call('service.grant.link', {...}) ``` With an API key: `POST /service/grants/link` **In the manual:** - Say later which sale charged a voucher (`SERVICE-F36`) */
    'service.grant.link': { input: GrantSaleIn; output: GrantOut };
    /** **How to call it:** ```js client.api.call('service.grant.list', {...}) ``` With an API key: `GET /service/grants` **In the manual:** - Look up a customer's vouchers (`SERVICE-F15`) - See who has bought a voucher (`SERVICE-F16`) */
    'service.grant.list': { input: GrantListIn; output: Page_ListedGrantOut_ };
    /** **How to call it:** ```js client.api.call('service.grant.list_orphans', {...}) ``` With an API key: `GET /service/grants/orphans` **In the manual:** - Rescue the vouchers with no customer (`SERVICE-F30`) */
    'service.grant.list_orphans': { input: PageIn; output: Page_OrphanOut_ };
    /** **How to call it:** ```js client.api.call('service.grant.redeem', {...}) ``` With an API key: `POST /service/grants/redeem` **In the manual:** - Spend a session outside the checkout (`SERVICE-F21`) */
    'service.grant.redeem': { input: RedeemIn; output: RedemptionOut };
    /** **How to call it:** ```js client.api.call('service.grant.redeem_check', {...}) ``` With an API key: `GET /service/grants/redeem_check` **In the manual:** - Spend a session outside the checkout (`SERVICE-F21`) */
    'service.grant.redeem_check': { input: RedeemCheckIn; output: RedeemCheckOut };
    /** **How to call it:** ```js client.api.call('service.grant.tender_options', {...}) ``` With an API key: `GET /service/grants/tender_options` **In the manual:** - Pay a line with a voucher (`SERVICE-F22`) */
    'service.grant.tender_options': { input: TenderOptionsIn; output: Page_TenderOptionOut_ };
    /** **How to call it:** ```js client.api.call('service.grant.void', {...}) ``` With an API key: `POST /service/grants/void` **In the manual:** - Void a voucher sold by mistake (`SERVICE-F17`) */
    'service.grant.void': { input: VoidIn; output: GrantOut };
    /** **How to call it:** ```js client.api.call('service.grant.void_check', {...}) ``` With an API key: `GET /service/grants/void_check` **In the manual:** - Void a voucher sold by mistake (`SERVICE-F17`) */
    'service.grant.void_check': { input: ByIdIn; output: VoidCheckOut };
    /** **How to call it:** ```js client.api.call('service.movement.list', {...}) ``` With an API key: `GET /service/movements` **In the manual:** - See a voucher's movements (`SERVICE-F19`) */
    'service.movement.list': { input: MovementListIn; output: Page_MovementOut_ };
    /** **How to call it:** ```js client.api.call('service.package.create', {...}) ``` With an API key: `POST /service/packages` **In the manual:** - Create a voucher (`SERVICE-F12`) */
    'service.package.create': { input: PackageIn; output: PackageOut };
    /** **How to call it:** ```js client.api.call('service.package.delete', {...}) ``` With an API key: `POST /service/packages/delete` **In the manual:** - Edit or delete a voucher (`SERVICE-F13`) */
    'service.package.delete': { input: PackageRefIn; output: DeletedOut };
    /** **How to call it:** ```js client.api.call('service.package.get', {...}) ``` With an API key: `GET /service/packages/detail` **In the manual:** - Edit or delete a voucher (`SERVICE-F13`) */
    'service.package.get': { input: PackageRefIn; output: PackageOut };
    /** **How to call it:** ```js client.api.call('service.package.list', {...}) ``` With an API key: `GET /service/packages` **In the manual:** - Create a voucher (`SERVICE-F12`) - Edit or delete a voucher (`SERVICE-F13`) */
    'service.package.list': { input: PackageListIn; output: Page_PackageOut_ };
    /** Only the fields sent change; ``null`` removes the closed price, the validity or the uses limit. The lines are never changed: delete the package and create a new one. **How to call it:** ```js client.api.call('service.package.update', {...}) ``` With an API key: `POST /service/packages/update` **In the manual:** - Edit or delete a voucher (`SERVICE-F13`) */
    'service.package.update': { input: PackagePatchIn; output: PackageOut };
    /** One record of Sales or Appointments a write of Services names, by its id: exactly one (``service.record.get``). **How to call it:** ```js client.api.call('service.record.get', {...}) ``` With an API key: `GET /service/records/name` **In the manual:** - Sell a voucher to a customer (`SERVICE-F14`) - Spend a session outside the checkout (`SERVICE-F21`) - Pay a line with a voucher (`SERVICE-F22`) - Mark the sessions as spent when charging (`SERVICE-F24`) - Give the session back when the sale is refunded (`SERVICE-F26`) - Give the session back when the sale is voided (`SERVICE-F27`) */
    'service.record.get': { input: RecordRefIn; output: BaseRecordNameOut };
    /** **How to call it:** ```js client.api.call('service.service.archive', {...}) ``` With an API key: `POST /service/services/archive` **In the manual:** - Archive a service (`SERVICE-F04`) */
    'service.service.archive': { input: ServiceRefIn; output: ServiceOut };
    /** **How to call it:** ```js client.api.call('service.service.bulk_create', {...}) ``` With an API key: `POST /service/services/bulk_create` **In the manual:** - Add many services in one go (`SERVICE-F06`) */
    'service.service.bulk_create': { input: ServiceBulkIn; output: ServicesOut };
    /** Create a service of the catalog at its price. What it does not say takes the settings (service.settings.get): its duration, buffer after, online booking and tax category. Every service needs a tax category: when neither the request nor the settings (default_tax_category_key) give one, it is refused. Then, before offering it, give it the tax category the business's other services share (tax_category_key of service.service.list), or ask which one when they have none or differ. **How to call it:** ```js client.api.call('service.service.create', {...}) ``` With an API key: `POST /service/services` **In the manual:** - Add a service (`SERVICE-F01`) - Give a service an open price (`SERVICE-F03`) - Fill in the business's own fields on a service and search by them (`SERVICE-F37`) */
    'service.service.create': { input: ServiceCreateIn; output: ServiceDetailOut };
    /** **How to call it:** ```js client.api.call('service.service.get', {...}) ``` With an API key: `GET /service/services/detail` **In the manual:** - Edit a service (`SERVICE-F02`) - Give the catalogue to Appointments, Sales, Online booking and Price Lists (`SERVICE-F10`) - Fill in the business's own fields on a service and search by them (`SERVICE-F37`) */
    'service.service.get': { input: ServiceRefIn; output: ServiceDetailOut };
    /** **How to call it:** ```js client.api.call('service.service.list', {...}) ``` With an API key: `GET /service/services` **In the manual:** - Add a service (`SERVICE-F01`) - Edit a service (`SERVICE-F02`) - Give a service an open price (`SERVICE-F03`) - Archive a service (`SERVICE-F04`) - See and restore the archived services (`SERVICE-F05`) - Fill in the business's own fields on a service and search by them (`SERVICE-F37`) */
    'service.service.list': { input: ServiceListIn; output: Page_ServiceListRow_ };
    /** **How to call it:** ```js client.api.call('service.service.list_for_sale', {...}) ``` With an API key: `GET /service/services/for_sale` **In the manual:** - Sell a service at the till (`SERVICE-F09`) - Give the catalogue to Appointments, Sales, Online booking and Price Lists (`SERVICE-F10`) - The customer asks about the business on WhatsApp (`WHATSAPP_INBOX-F43`) - The customer asks for the menu or the prices on WhatsApp (`WHATSAPP_INBOX-F44`) */
    'service.service.list_for_sale': { input: ServiceForSaleIn; output: Page_ServiceSaleOut_ };
    /** An archived service, to bring it back: by its name it is found among the archived ones. **How to call it:** ```js client.api.call('service.service.restore', {...}) ``` With an API key: `POST /service/services/restore` **In the manual:** - See and restore the archived services (`SERVICE-F05`) */
    'service.service.restore': { input: ArchivedServiceRefIn; output: ServiceOut };
    /** SERVICE-F34: an image of the library or none; anything else (a photo of its own too, which only its upload writes) is refused before anything changes. The photo of its own it let go is deleted once this is saved. **How to call it:** ```js client.api.call('service.service.set_image', {...}) ``` With an API key: `POST /service/services/image` **In the manual:** - Choose a service's image from the library (`SERVICE-F34`) */
    'service.service.set_image': { input: ServiceImageIn; output: ServiceOut };
    /** Proposes images of ERPlora's shared image library for a service's photo, named by its id or its name: the best matches for its name first, each with its title and its reference (catalog:<folder>/<name>). It sets none: service.service.set_image does, with the reference chosen. **How to call it:** ```js client.api.call('service.service.suggest_image', {...}) ``` With an API key: `GET /service/services/image/suggest` **In the manual:** - Choose a service's image from the library (`SERVICE-F34`) */
    'service.service.suggest_image': { input: ServiceImageSuggestIn; output: ServiceImageSuggestOut };
    /** Only the fields sent change. ``null`` empties the category and the minimum and maximum prices. Archiving and restoring are their own operations: ``is_active`` is not a field. **How to call it:** ```js client.api.call('service.service.update', {...}) ``` With an API key: `POST /service/services/update` **In the manual:** - Edit a service (`SERVICE-F02`) - Give a service an open price (`SERVICE-F03`) - Fill in the business's own fields on a service and search by them (`SERVICE-F37`) */
    'service.service.update': { input: ServicePatchIn; output: ServiceDetailOut };
    /** Keeps a photo of the service, a JPG, PNG or WebP of 2 MB at most, as its image. **How to call it:** ```js client.api.call('service.service.upload_image', {...}) ``` With an API key: `POST /service/services/image/upload` **In the manual:** - Upload the service's own photo (`SERVICE-F35`) */
    'service.service.upload_image': { input: ServiceImageUploadIn; output: ServiceOut };
    /** **How to call it:** ```js client.api.call('service.session.get', {...}) ``` With an API key: `GET /service/sessions/detail` **In the manual:** - Release the session if the line or the check goes away (`SERVICE-F23`) - Mark the sessions as spent when charging (`SERVICE-F24`) - Give the session back when the sale is refunded (`SERVICE-F26`) - Give the session back when the sale is voided (`SERVICE-F27`) */
    'service.session.get': { input: SessionRefIn; output: SessionDetailOut };
    /** **How to call it:** ```js client.api.call('service.settings.get', {}) ``` With an API key: `GET /service/settings` **In the manual:** - Change the Services settings (`SERVICE-F11`) */
    'service.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Only the fields sent change. **How to call it:** ```js client.api.call('service.settings.update', {...}) ``` With an API key: `POST /service/settings` **In the manual:** - Change the Services settings (`SERVICE-F11`) */
    'service.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
