// The «Block time» dialog's form (APPOINTMENT-F16) and the commands it becomes. Times are the business's wall clock,
// as the server reads them; a whole-day block is stored up to the midnight after its last day.
import type { ComboOption } from '@erplora/ui/components';

import type {
  BlockedTimeCreateIn,
  BlockedTimeOut,
  BlockedTimeUpdateIn,
  RecurringOut,
} from '../../../../frontend/generated/operation-types/appointment';
import { addDays, dayOf, timeOf, wallInput } from './clock';

/** What the dialog offers; a holiday and a vacation belong to Schedules and Staff, and only a block that already has
 *  one keeps it. */
const KINDS: readonly BlockedTimeOut['block_type'][] = ['break', 'lunch', 'meeting', 'maintenance', 'other'];
const NEW_LENGTH_MINUTES = 60;
const LAST_MINUTE = '23:59';

export interface BlockDraft {
  title: string;
  blockType: BlockedTimeOut['block_type'];
  /** `null`: the whole business. */
  staff: ComboOption | null;
  day: string;
  /** The day it ends: a whole-day block's last day, or the end's day of one with hours that runs past midnight. */
  lastDay: string;
  start: string;
  end: string;
  allDay: boolean;
  /** `''`: once. */
  repeats: RecurringOut['frequency'] | '';
  until: string;
}

export interface BlockPreset {
  day: string;
  time?: string;
  staffId?: string | null;
  staffName?: string;
}

export type BlockScope = 'one' | 'following';

function anHourLater(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  const total = hours * 60 + minutes + NEW_LENGTH_MINUTES;
  if (total >= 24 * 60) return LAST_MINUTE;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function newDraft(preset: BlockPreset): BlockDraft {
  const start = preset.time ?? '';
  return {
    title: '',
    blockType: 'break',
    staff: preset.staffId ? { id: preset.staffId, label: preset.staffName ?? '' } : null,
    day: preset.day,
    lastDay: preset.day,
    start,
    end: start ? anHourLater(start) : '',
    allDay: false,
    repeats: '',
    until: '',
  };
}

const daysBetween = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** The form moved to `day`: it keeps as many days as it spanned. */
export function onDay(draft: BlockDraft, day: string): BlockDraft {
  const span = daysBetween(draft.day, draft.lastDay);
  return { ...draft, day, lastDay: addDays(day, Number.isFinite(span) && span > 0 ? span : 0) };
}

export function draftOf(block: BlockedTimeOut): BlockDraft {
  const day = dayOf(block.start);
  return {
    title: block.title,
    blockType: block.block_type,
    staff: block.staff_id ? { id: block.staff_id, label: block.staff_name } : null,
    day,
    lastDay: block.all_day ? addDays(dayOf(block.end), -1) : dayOf(block.end),
    start: block.all_day ? '' : timeOf(block.start),
    end: block.all_day ? '' : timeOf(block.end),
    allDay: block.all_day,
    repeats: block.repeat?.frequency ?? '',
    until: block.repeat?.until ?? '',
  };
}

/** The form as it is sent: an untitled block takes its type's name (`typeLabel`). */
export function withTitle(draft: BlockDraft, typeLabel: string): BlockDraft {
  return { ...draft, title: draft.title.trim() || typeLabel };
}

/** The title, the type, when and for whom: what a new block and a change both send. */
function common(draft: BlockDraft) {
  return {
    title: draft.title.trim(),
    block_type: draft.blockType,
    start: draft.allDay ? wallInput(draft.day, '00:00') : wallInput(draft.day, draft.start),
    end: wallInput(draft.lastDay, draft.allDay ? '00:00' : draft.end),
    all_day: draft.allDay,
    staff_id: draft.staff?.id ?? null,
  };
}

const repeatOf = (draft: BlockDraft) => (draft.repeats ? { frequency: draft.repeats, until: draft.until } : null);

export function createInput(draft: BlockDraft): BlockedTimeCreateIn {
  return { ...common(draft), repeat: repeatOf(draft) };
}

/** A change of `block`: of its date alone, or of it and the dates that follow it with their repetition. */
export function changeInput(block: BlockedTimeOut, draft: BlockDraft, scope: BlockScope): BlockedTimeUpdateIn {
  const change: BlockedTimeUpdateIn = { id: block.id, ...common(draft), scope };
  if (scope === 'following') change.repeat = repeatOf(draft);
  return change;
}

/** The form no longer repeats as the block does: the change can only apply from its date on. */
export function repeatChanged(block: BlockedTimeOut, draft: BlockDraft): boolean {
  if (!block.repeat) return false;
  return draft.repeats !== block.repeat.frequency || draft.until !== block.repeat.until;
}

export function blockKinds(block: BlockedTimeOut | null): BlockedTimeOut['block_type'][] {
  return block && !KINDS.includes(block.block_type) ? [...KINDS, block.block_type] : [...KINDS];
}
