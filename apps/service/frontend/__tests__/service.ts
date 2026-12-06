// Test helper of the service app: a service of the catalog as the server sends it, offered and ready to charge, with
// what a test says over it.
import type { ServiceOut } from '../operations/catalog';

export function aService(over: Partial<ServiceOut> = {}): ServiceOut {
  return {
    id: 's1',
    name: 'Cut',
    description: '',
    short_description: '',
    category_id: 'c1',
    category_name: 'Hair',
    pricing_type: 'fixed',
    price: 2000,
    min_price: null,
    max_price: null,
    cost: 0,
    duration_minutes: 30,
    buffer_after: 0,
    processing_minutes: 0,
    finishing_minutes: 0,
    max_capacity: 1,
    is_bookable: true,
    requires_confirmation: false,
    allow_online_booking: true,
    sort_order: 0,
    is_featured: false,
    sku: '',
    barcode: '',
    notes: '',
    tax_category_id: 't1',
    tax_category_key: 'service.generic',
    tax_category_name: 'Service — generic',
    needs_tax_setup: false,
    status: 'active',
    is_active: true,
    archived_at: null,
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-10-01T10:00:00Z',
    ...over,
  };
}
