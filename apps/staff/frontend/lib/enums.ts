// The closed lists of the staff app (schemas.py) as the screens offer them, each value with the tone
// of its pill. Labels are i18n keys built from the value (`staff.memberStatus.<value>`…), so a cell
// and the picker next to it read the same catalogue and never name one value two ways.
import type { StatusPillTone } from '@erplora/ui/components';

import type { DayIn, MemberRowOut, TimeOffOut } from '../../../../frontend/generated/operation-types/staff';

/** What a person can SET (terminated is only reached by «Terminate»), in the order of the pickers. */
export const MEMBER_STATUSES: readonly MemberRowOut['status'][] = Object.freeze(['active', 'on_leave', 'inactive']);
export const LEAVE_TYPES: readonly TimeOffOut['leave_type'][] = Object.freeze(['vacation', 'sick', 'personal', 'training', 'other']);
export const REQUEST_STATUSES: readonly TimeOffOut['status'][] = Object.freeze(['pending', 'approved', 'rejected', 'cancelled']);
/** Monday = 0 … Sunday = 6, as the server counts them. */
export const WEEKDAYS: readonly DayIn['weekday'][] = Object.freeze([0, 1, 2, 3, 4, 5, 6]);

const MEMBER_TONES: Readonly<Record<MemberRowOut['status'], StatusPillTone>> = {
  active: 'success',
  on_leave: 'warning',
  inactive: 'neutral',
};

const REQUEST_TONES: Readonly<Record<TimeOffOut['status'], StatusPillTone>> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  cancelled: 'neutral',
};

export function memberStatusTone(status: MemberRowOut['status']): StatusPillTone {
  return MEMBER_TONES[status] ?? 'neutral';
}

export function requestStatusTone(status: TimeOffOut['status']): StatusPillTone {
  return REQUEST_TONES[status] ?? 'neutral';
}
