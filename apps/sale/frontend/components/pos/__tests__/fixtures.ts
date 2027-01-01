// Fixtures of the till's tests: what the server answers (a product of Inventory, an open check with its
// lines, a preview, the till settings, a page) and the browser's localStorage the test environment lacks.
import type { SaleComboOut } from '../../../../../../frontend/generated/operation-types/combo';
import type { CategoryOut } from '../../../../../inventory/frontend/operations/categories';
import type { ProductOut } from '../../../../../inventory/frontend/operations/products';
import { item as kitchenDish } from '../../../../../kitchen/frontend/__tests__/kitchen';
import type { ItemOut, TicketOut } from '../../../../../../frontend/generated/operation-types/kitchen';
import type { ServiceSaleOut } from '../../../../../../frontend/generated/operation-types/service';
import type { PreviewOut } from '../../../operations/checkout';
import type { OrderLineOut, OrderOut, OrderRow } from '../../../operations/orders';
import type { SettingsOut } from '../../../operations/settings';

export const product = (over: Partial<ProductOut> = {}): ProductOut => ({
  id: 'p1',
  name: 'Café con leche',
  sku: 'CAF-1',
  ean13: null,
  description: '',
  product_type: 'physical',
  price: 150,
  cost: 40,
  stock: '10.000',
  tracked_stock: '10.000',
  low_stock_threshold: '0.000',
  unit: 'ud',
  price_quantity: '1.000',
  pricing_unit: 'ud',
  tax_category_id: 't1',
  tax_category_key: 'food',
  needs_tax_setup: false,
  track_stock: null,
  tracks_stock: false,
  is_active: true,
  show_on_website: true,
  status: 'active',
  category_ids: [],
  allergens: [],
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-01T10:00:00Z',
  ...over,
});

/** A service of the Services app, as `service.service.list_for_sale` answers it (SALE-F38). */
export const service = (over: Partial<ServiceSaleOut> = {}): ServiceSaleOut => ({
  id: 'sv1',
  name: 'Corte de pelo',
  pricing_type: 'fixed',
  price: 2500,
  min_price: null,
  max_price: null,
  duration_minutes: 45,
  buffer_after: 0,
  is_bookable: true,
  allow_online_booking: true,
  category_id: null,
  category_name: null,
  tax_category_id: 't9',
  tax_category_key: 'service.generic',
  needs_tax_setup: false,
  image: '',
  image_url: '',
  ...over,
});

export const category = (over: Partial<CategoryOut> = {}): CategoryOut => ({
  id: 'c1',
  name: 'Drinks',
  slug: 'drinks',
  description: '',
  icon: '',
  color: '',
  order: 0,
  tax_category_id: null,
  tax_category_key: null,
  product_count: 2,
  ...over,
});

export const line = (over: Partial<OrderLineOut> = {}): OrderLineOut => ({
  id: 'l1',
  position: 1,
  product_id: 'p1',
  department_id: null,
  name: 'Café con leche',
  sku: 'CAF-1',
  is_service: false,
  unit: 'ud',
  quantity: '1.000',
  unit_price: 150,
  price_quantity: '1.000',
  pricing_unit: 'ud',
  tax_category_key: 'food',
  discount_percent: '0.00',
  discount_approved: false,
  is_gift: false,
  gift_reason: '',
  allergens: [],
  allergy: [],
  allergy_in_dish: [],
  notes: '',
  staff_id: null,
  service_id: null,
  paid_by_voucher: false,
  voucher_session_id: null,
  voucher_grant_id: null,
  voucher_name: '',
  voucher_remaining: null,
  voucher_hold_until: null,
  line_total: 150,
  gift_amount: 0,
  round_no: 0,
  fired_at: null,
  modifiers: [],
  modifier_lines: [],
  kitchen_text: '',
  combo: null,
  ...over,
});

export const order = (over: Partial<OrderOut> = {}): OrderOut => {
  const lines = over.lines ?? [line()];
  return {
    id: 'o1',
    status: 'open',
    source: 'pos',
    label: '',
    notes: '',
    appointment_id: null,
    staff_id: null,
    staff_name: '',
    discount_percent: '0.00',
    discount_amount: 0,
    discount_approved: false,
    provisional_total: lines.reduce((sum, l) => sum + l.line_total, 0),
    version: 1,
    lines_count: lines.length,
    created_at: '2026-10-14T09:05:00Z',
    updated_at: '2026-10-14T09:05:00Z',
    merged_into_id: null,
    already: false,
    ...over,
    lines,
  };
};

export const orderRow = (over: Partial<OrderRow> = {}): OrderRow => ({
  id: 'o2',
  status: 'open',
  label: 'Ana — terrace',
  provisional_total: 1250,
  lines_count: 3,
  appointment_id: null,
  created_at: '2026-10-14T08:30:00',
  updated_at: '2026-10-14T08:30:00',
  ...over,
});

export const preview = (over: Partial<PreviewOut> = {}): PreviewOut => ({
  order_id: 'o1',
  order_version: 1,
  lines_count: 1,
  tax_included: true,
  subtotal: 136,
  tax_total: 14,
  discount_amount: 0,
  discount_percent: '0.00',
  ticket_discount_amount: 0,
  gift_total: 0,
  total: 150,
  breakdown: [{ rate_pct: '10.00', label: 'IVA', tax_type: 'vat', regime: '01', qualification: 'subject', exempt_reason: '', base: 136, tax: 14 }],
  lines: [],
  cash_limit: 100000,
  ticket_limit: 300000,
  limits_currency: 'EUR',
  ...over,
  operation_total: over.operation_total ?? over.total ?? 150,
});

export const settings = (over: Partial<SettingsOut> = {}): SettingsOut => ({
  allow_cash: true,
  allow_card: true,
  allow_transfer: false,
  show_products: true,
  show_services: true,
  require_customer: false,
  allow_discounts: true,
  max_discount_percent: 100,
  enable_parked_tickets: true,
  default_tax_included: true,
  auto_invoice_with_tax_id: false,
  default_document_type: 'ticket',
  receipt_header: '',
  receipt_footer: '',
  receipt_footer_image: '',
  receipt_marketing_url: '',
  receipt_marketing_text: '',
  enable_receipt_email: false,
  enable_receipt_share: false,
  updated_at: null,
  ...over,
});

/** A page of a list, as every `*.list` answers. */
export const page = <T>(rows: T[], total = rows.length, limit = 100, offset = 0) => ({ rows, total, limit, offset });

/** The browser's localStorage (the test environment has none): `vi.stubGlobal('localStorage', memoryStorage())`. */
export function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
}

/** A promise answered from the test, to see the screen while a write is in flight. */
export function deferred<T = Response>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

/** The server's refusal envelope. */
export const refused = (code: string, message: string, status = 409) => Response.json({ error: { code, message } }, { status });

/** A dish of a menu of Menus on offer in the till (SALE-F12), its product `p-<id>`. */
export const menuDish = (id: string, name: string, price_delta = 0) => ({ id, product_id: `p-${id}`, product_name: name, sku: '', price_delta, allergens: [] });

/** «Menú del día», 13,50 € eaten in, with these courses, as the till's menu sheet gets it. */
export const saleMenu = (groups: SaleComboOut['groups']): SaleComboOut => ({
  id: 'm1',
  name: 'Menú del día',
  kitchen_name: 'MENU',
  price: 1350,
  supply_kind: 'service',
  tax_category_key: null,
  sort_order: 0,
  image: '',
  image_url: '',
  groups,
});

/** A dish of a kitchen ticket, as `kitchen.ticket.by_order` answers it (KITCHEN-F19). */
export const kitchenItem = (over: Partial<ItemOut> = {}): ItemOut => kitchenDish('i1', { product_id: 'p1', ...over });

/** A kitchen ticket of a check (one round), as `kitchen.ticket.by_order` answers it (KITCHEN-F19, F20). */
export const kitchenTicket = (over: Partial<TicketOut> = {}): TicketOut => ({
  id: 't1',
  number: '20261014-0001',
  short_number: '0001',
  label: 'Table 4',
  heading: 'Table 4 · #0001',
  order_type: 'dine_in',
  priority: 'normal',
  status: 'pending',
  round_no: 1,
  waiter: 'Ana',
  online: false,
  notes: '',
  order_id: 'o1',
  received_at: '2026-10-14T11:00:00Z',
  started_at: null,
  ready_at: null,
  served_at: null,
  cancelled_at: null,
  rush_count: 0,
  total: 1200,
  saved: true,
  items: [kitchenItem()],
  print_error: null,
  ...over,
});
