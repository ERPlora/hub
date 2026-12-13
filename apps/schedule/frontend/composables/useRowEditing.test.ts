// `useRowEditing`: what Schedule's two lists, special days and temporary changes, do alike with their rows — who may
// add, correct and delete (the session's permissions), the row actions that follow, the form for a new row or the one
// being corrected, and the delete asked first, whose refusal is said above the table.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { EMPLOYEE, flush, mountSchedule, settle } from '../__tests__/mount-schedule';
import type { OverrideOut } from '../operations';
import { useRowEditing } from './useRowEditing';

const EASTER: OverrideOut = { id: 'o1', start_date: '2026-04-01', end_date: '2026-04-05', reason: 'Easter', is_closed: true, intervals: [] };

/** What the host component made (its refs, not the component's unwrapped proxy). */
let captured: ReturnType<typeof useRowEditing<OverrideOut>> | undefined;

const Host = defineComponent({
  setup() {
    captured = useRowEditing<OverrideOut>('schedule.override.delete');
    return () => h('div');
  },
});

async function setup(options: Parameters<typeof mountSchedule>[1] = {}) {
  const m = await mountSchedule(Host, options);
  return { ...m, rows: captured! };
}

describe('useRowEditing', () => {
  it('offers «Edit» and «Delete» to whoever may change and delete', async () => {
    const { rows } = await setup();
    expect(rows.actions.value.map((a) => [a.id, a.label])).toEqual([['edit', 'Edit'], ['delete', 'Delete']]);
    expect([rows.canAdd.value, rows.canChange.value, rows.canDelete.value]).toEqual([true, true, true]);
  });

  it('opens the form empty to add, or with the row to correct, from «+», the row or «Edit»', async () => {
    const { rows } = await setup();
    rows.openForm(null);
    expect([rows.formOpen.value, rows.editing.value]).toEqual([true, null]);
    rows.formOpen.value = false;
    rows.onAction({ actionId: 'edit', row: EASTER });
    expect([rows.formOpen.value, rows.editing.value]).toEqual([true, EASTER]);
  });

  it('asks before deleting, then sends the delete of its list and closes the question', async () => {
    const s = await setup();
    s.answer(200, { id: 'o1' });
    s.rows.onAction({ actionId: 'delete', row: EASTER });
    expect([s.rows.deleteOpen.value, s.rows.deleting.value]).toEqual([true, EASTER]);
    await s.rows.remove();
    await settle();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/schedule/overrides/delete', query: {}, body: { id: 'o1' } }]);
    expect([s.rows.deleteOpen.value, s.rows.pageError.value]).toEqual([false, '']);
  });

  it('keeps a refused delete to say it above the table, and forgets it on the next action', async () => {
    const s = await setup();
    s.answer(404, { error: { code: 'not_found', message: 'That temporary change does not exist in this business.' } });
    s.rows.onAction({ actionId: 'delete', row: EASTER });
    await s.rows.remove();
    await flush();
    expect(s.rows.pageError.value).toContain('That temporary change does not exist in this business.');
    expect(s.rows.deleteOpen.value).toBe(false);
    s.rows.openForm(EASTER);
    expect(s.rows.pageError.value).toBe('');
  });

  it('leaves an employee only reading: no actions, no form, no question', async () => {
    const { rows } = await setup({ session: EMPLOYEE });
    expect(rows.actions.value).toEqual([]);
    rows.openForm(null);
    rows.onAction({ actionId: 'edit', row: EASTER });
    rows.onAction({ actionId: 'delete', row: EASTER });
    expect([rows.formOpen.value, rows.deleteOpen.value]).toEqual([false, false]);
  });
});
