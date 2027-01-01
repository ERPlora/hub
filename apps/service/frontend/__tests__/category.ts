// A service category as `service.category.list` and `service.category.get` give it, for the tests of its screens.
import type { CategoryOut } from '../../../../frontend/generated/operation-types/service';

export const category = (id: string, over: Partial<CategoryOut> = {}): CategoryOut => ({
  id,
  name: 'Hair',
  description: '',
  parent_id: null,
  parent_name: null,
  icon: '',
  color: '',
  sort_order: 1,
  service_count: 3,
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-01T10:00:00Z',
  ...over,
});
