// A saved automation as `flow.flow.detail` answers it: paused, with one step whose permission it lacks.
import type { FlowOut } from '../../../../frontend/generated/operation-types/flow';

export const SAVED_FLOW: FlowOut = {
  id: 'f1',
  name: 'Big sale',
  enabled: false,
  trigger: { kind: 'event', event: 'sale.sale.completed', filter: {} },
  trigger_label: 'When a sale is charged',
  steps: [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Thank them' } }],
  grants: [],
  required_grants: ['task.task.create'],
  missing_grants: ['task.task.create'],
  state: 'paused',
  version: 1,
  next_fire_at: null,
  created_at: '2026-10-15T10:00:00+02:00',
  updated_at: '2026-10-15T10:00:00+02:00',
  created_by: '',
  created_by_platform: false,
  updated_by: '',
  updated_by_platform: false,
  last_run: null,
  fixed_by_app: null,
  gallery_card: '',
};
