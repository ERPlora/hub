// The blocked times the tests of blocking time share: a lunch of Ana's that happens once, and the same lunch repeating
// every day until the end of the month.
import type { BlockedTimeOut } from '../../../../frontend/generated/operation-types/appointment';

export const LUNCH: BlockedTimeOut = {
  id: 'b1',
  title: 'Lunch',
  block_type: 'lunch',
  start: '2026-12-09T14:00:00+01:00',
  end: '2026-12-09T15:00:00+01:00',
  all_day: false,
  staff_id: 's1',
  staff_name: 'Ana López',
  reason: '',
  series_id: null,
  repeat: null,
};

export const REPEATED: BlockedTimeOut = { ...LUNCH, id: 'b2', series_id: 'r1', repeat: { frequency: 'daily', until: '2026-12-31' } };
