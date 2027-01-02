// The window of a rule of the split (TIP-F08, TIP-F09): its name, how it is shared, the roles of its pool with their
// points and its tip-outs to another role, picked among the roles of Staff. «Save» creates it (`tip.rule.create`) or
// changes it whole (`tip.rule.update`); what the server refuses stays inside the window, next to its field.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { click, flush, ionValue, page } from '../../../../base/frontend/__tests__/mount-in-shell';
import { MANAGER, mountTip } from '../__tests__/mount-tip';
import type { RuleOut } from '../../../../frontend/generated/operation-types/tip';
import RuleFormModal from './RuleFormModal.vue';

const ROLES = page([
  { id: 'w', name: 'Waiter' },
  { id: 'b', name: 'Bar' },
  { id: 'k', name: 'Kitchen' },
]);

const FLOOR: RuleOut = {
  id: 'r1',
  name: 'Floor pool',
  split_by: 'equal',
  roles: [{ role_id: 'w', role_name: 'Waiter', points: '1.00' }],
  tip_outs: [{ from_role_id: 'w', from_role_name: 'Waiter', to_role_id: 'old', to_role_name: 'Dishwasher', percent: '2.50', base: 'tips' }],
  created_at: '2026-11-25T09:00:00Z',
  updated_at: '2026-11-25T09:00:00Z',
};

async function setup(rule: RuleOut | null = null, locale: 'en' | 'es' = 'en', roles: unknown = ROLES) {
  const m = await mountTip(RuleFormModal, { props: { open: true, rule }, locale, session: MANAGER });
  await m.live();
  await m.result('staff.role.list', roles);
  const field = (name: string) => m.inDoc(`tip-rule-form-${name}`) as unknown as Record<string, unknown> & Element;
  const type = (name: string, text: string) => ionValue(m.inDoc(`tip-rule-form-${name}`), text, 'ionInput');
  const pick = (name: string, value: string) => ionValue(m.inDoc(`tip-rule-form-${name}`), value);
  const press = (name: string) => click(m.inDoc(`tip-rule-form-${name}`));
  const options = (name: string) =>
    [...(m.inDoc(`tip-rule-form-${name}`)?.querySelectorAll('ion-select-option') ?? [])].map((option) => option.textContent?.trim());
  const submit = () => click(m.inDoc('tip-rule-form-submit'));
  const posted = () => m.sent().filter((call) => call.method === 'POST');
  return { ...m, field, type, pick, press, options, submit, posted };
}

describe('RuleFormModal: a new rule', () => {
  it('is «New rule»: by clocked hours, one role of the pool at one point, the active roles of Staff to pick', async () => {
    const s = await setup();
    expect(s.params('staff.role.list')).toEqual([{ is_active: true, limit: 100 }]);
    expect(s.inDoc('tip-rule-form')?.getAttribute('aria-label')).toBe('New rule');
    expect([s.field('name').label, s.field('name').fill, s.field('name').getAttribute('mode')]).toEqual(['Name', 'outline', 'md']);
    expect(s.field('split-hours').getAttribute('aria-pressed')).toBe('true');
    expect(s.field('split-equal').getAttribute('aria-pressed')).toBe('false');
    expect([s.field('role-0').value, s.field('points-0').value]).toEqual(['', '1']);
    expect(s.options('role-0')).toEqual(['Bar', 'Kitchen', 'Waiter']);
    expect(s.inDoc('tip-rule-form-from-0')).toBeNull();
  });

  it('creates the rule with what was written, says «Rule created.» and closes', async () => {
    const s = await setup();
    s.answer(201, FLOOR);
    await s.type('name', 'Floor pool');
    await s.press('split-equal');
    await s.pick('role-0', 'w');
    await s.press('add-role');
    await s.pick('role-1', 'k');
    await s.type('points-1', '0,5');
    await s.press('add-tip-out');
    await s.pick('from-0', 'w');
    await s.pick('to-0', 'b');
    await s.type('percent-0', '2');
    await s.pick('base-0', 'tips');
    await s.submit();
    expect(s.posted()).toEqual([
      {
        method: 'POST',
        path: '/api/tip/rules',
        query: {},
        body: {
          name: 'Floor pool',
          split_by: 'equal',
          roles: [
            { role_id: 'w', points: '1' },
            { role_id: 'k', points: '0.5' },
          ],
          tip_outs: [{ from_role_id: 'w', to_role_id: 'b', percent: '2', base: 'tips' }],
        },
      },
    ]);
    expect(toastSuccess).toHaveBeenCalledWith('Rule created.');
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('a role or a tip-out taken out is not sent', async () => {
    const s = await setup();
    s.answer(201, FLOOR);
    await s.type('name', 'Only tip-outs');
    await s.press('add-tip-out');
    await s.pick('from-0', 'w');
    await s.pick('to-0', 'k');
    await s.type('percent-0', '3');
    await s.press('remove-role-0');
    expect(s.inDoc('tip-rule-form-role-0')).toBeNull();
    await s.press('add-tip-out');
    await s.press('remove-tip-out-1');
    await s.submit();
    expect(s.posted().map((call) => call.body)).toEqual([
      { name: 'Only tip-outs', split_by: 'hours', roles: [], tip_outs: [{ from_role_id: 'w', to_role_id: 'k', percent: '3', base: 'sales' }] },
    ]);
  });

  it('without roles in Staff, says where to create them', async () => {
    const s = await setup(null, 'en', page([]));
    expect(s.inDoc('tip-rule-form-no-roles')?.textContent?.trim()).toBe('Staff has no roles yet: create them in Staff → Roles.');
  });
});

describe('RuleFormModal: a rule to change', () => {
  it('is «Edit rule» with the rule’s figures, a retired role still named', async () => {
    const s = await setup(FLOOR);
    expect(s.inDoc('tip-rule-form')?.getAttribute('aria-label')).toBe('Edit rule');
    expect(s.field('name').value).toBe('Floor pool');
    expect(s.field('split-equal').getAttribute('aria-pressed')).toBe('true');
    expect([s.field('role-0').value, s.field('points-0').value]).toEqual(['w', '1']);
    expect([s.field('from-0').value, s.field('to-0').value, s.field('percent-0').value, s.field('base-0').value]).toEqual(['w', 'old', '2.5', 'tips']);
    expect(s.options('to-0')).toEqual(['Bar', 'Dishwasher', 'Kitchen', 'Waiter']);
  });

  it('saves the whole rule by its id and says «Rule saved.»', async () => {
    const s = await setup(FLOOR);
    s.answer(200, FLOOR);
    await s.type('points-0', '2');
    await s.submit();
    expect(s.posted()).toEqual([
      {
        method: 'POST',
        path: '/api/tip/rules/update',
        query: {},
        body: {
          id: 'r1',
          name: 'Floor pool',
          split_by: 'equal',
          roles: [{ role_id: 'w', points: '2' }],
          tip_outs: [{ from_role_id: 'w', to_role_id: 'old', percent: '2.5', base: 'tips' }],
        },
      },
    ]);
    expect(toastSuccess).toHaveBeenCalledWith('Rule saved.');
  });
});

describe('RuleFormModal: what the server refuses', () => {
  const TAKEN = 'There is already a rule with that name.';
  const NAME_TAKEN = { error: { code: 'tip.rule_name_taken', message: TAKEN, fields: { name: TAKEN } } };

  it('a name another rule has is said under the name, in the window that stays open, until it is corrected', async () => {
    const s = await setup();
    s.answer(409, NAME_TAKEN);
    await s.type('name', 'Bar');
    await s.pick('role-0', 'b');
    await s.submit();
    const name = s.inDoc('tip-rule-form-name') as HTMLElement & { errorText?: string };
    expect([name.errorText, s.inDoc('tip-rule-form-error')?.textContent ?? null]).toEqual([TAKEN, null]);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
    name.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
    expect([name.errorText || '', s.inDoc('tip-rule-form-error')?.textContent ?? null]).toEqual(['', null]);
  });

  it('opened again, no longer says what the server refused the last time', async () => {
    const s = await setup();
    s.answer(409, NAME_TAKEN);
    await s.type('name', 'Bar');
    await s.submit();
    const said = () => (s.inDoc('tip-rule-form-name') as HTMLElement & { errorText?: string }).errorText || '';
    expect(said()).toBe(TAKEN);
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await flush();
    expect([said(), s.inDoc('tip-rule-form-error')?.textContent ?? null]).toEqual(['', null]);
  });

  it('a figure of a line is said under its field, and a list’s reason under its list', async () => {
    const s = await setup(FLOOR);
    s.answer(422, {
      error: {
        code: 'invalid_payload',
        message: 'Check the highlighted details.',
        fields: { 'roles.0.points': 'Enter a valid number.', 'tip_outs.0.percent': 'Too high.', tip_outs: 'A role cannot give and receive in the same tip-out.' },
      },
    });
    await s.submit();
    expect(s.field('points-0').errorText).toBe('Enter a valid number.');
    expect(s.field('percent-0').errorText).toBe('Too high.');
    expect(s.inDoc('tip-rule-form-tip-outs-error')?.textContent).toContain('A role cannot give and receive in the same tip-out.');
  });

  it('a list’s reason goes once the person changes that list, and a field’s once that field changes', async () => {
    const s = await setup(FLOOR);
    s.answer(422, {
      error: {
        code: 'invalid_payload',
        message: 'Check the highlighted details.',
        fields: { roles: 'Some role of the pool has to have points.', tip_outs: 'A role cannot give and receive.', 'roles.0.points': 'Too many.' },
      },
    });
    await s.submit();
    expect([s.field('role-0').name, s.field('points-0').name, s.field('percent-0').name]).toEqual(['roles.0.role_id', 'roles.0.points', 'tip_outs.0.percent']);
    // A keystroke, as a person makes it: the native `input` bubbling out of the field, then Ionic's `ionInput`.
    s.field('points-0').dispatchEvent(new Event('input', { bubbles: true }));
    await s.type('points-0', '2');
    expect(s.field('points-0').errorText).toBeFalsy();
    expect(s.inDoc('tip-rule-form-roles-error')).toBeNull();
    expect(s.inDoc('tip-rule-form-tip-outs-error')).not.toBeNull();
    await s.type('percent-0', '3');
    expect(s.inDoc('tip-rule-form-tip-outs-error')).toBeNull();
  });

  it('a role already in a pool is said under its role, and choosing another role takes it away without saving again', async () => {
    const s = await setup(FLOOR);
    const inAPool = 'That role is already in a pool.';
    s.answer(409, { error: { code: 'tip.role_in_a_pool', message: inAPool, fields: { 'roles.1.role_id': inAPool } } });
    await s.press('add-role');
    await s.pick('role-1', 'w');
    await s.submit();
    const shown = () => [s.field('role-0').errorText || '', s.field('role-1').errorText || '', s.inDoc('tip-rule-form-error')?.textContent ?? null];
    expect(shown()).toEqual(['', inAPool, null]);
    await s.pick('role-1', 'b');
    expect(shown()).toEqual(['', '', null]);
    expect(s.posted()).toHaveLength(1);
  });

  it('a role Staff no longer offers is said at the top: no field of the window names it', async () => {
    const s = await setup(FLOOR);
    const gone = 'That role is retired or does not exist.';
    s.answer(422, { error: { code: 'invalid_payload', message: gone, fields: { role_id: gone } } });
    await s.submit();
    expect(s.inDoc('tip-rule-form-error')?.textContent).toContain(gone);
  });
});

describe('RuleFormModal: in Spanish', () => {
  it('speaks Spanish', async () => {
    const s = await setup(null, 'es');
    await flush();
    expect(s.inDoc('tip-rule-form')?.getAttribute('aria-label')).toBe('Nueva regla');
    expect([s.field('name').label, s.field('role-0').label, s.field('points-0').label]).toEqual(['Nombre', 'Puesto', 'Puntos']);
    expect(s.field('split-hours').textContent?.trim()).toBe('Por horas fichadas');
    const remove = s.field('remove-role-0');
    expect([remove.textContent?.trim(), remove.getAttribute('aria-label'), remove.getAttribute('title')]).toEqual(['', 'Quitar puesto', 'Quitar puesto']);
  });
});
