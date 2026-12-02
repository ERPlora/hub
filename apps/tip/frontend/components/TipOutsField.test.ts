// «Tip-outs to another role» in the window of a rule (TIP-F09): a line per tip-out — the role that gives, the one that
// receives, the % and of what — with «Add a tip-out to another role» and a way to take one out. It edits a copy: every
// change gives the lines back whole; the server's reasons are said under their field and the list's above it.
import { describe, expect, it } from 'vitest';

import { click, ionValue } from '../../../../base/frontend/__tests__/mount-in-shell';
import { MANAGER, mountTip } from '../__tests__/mount-tip';
import type { TipOutLine } from '../lib/split';
import TipOutsField from './TipOutsField.vue';

const OPTIONS = [
  { id: 'b', name: 'Bar' },
  { id: 'w', name: 'Waiter' },
];
const LINE: TipOutLine = { fromRoleId: 'w', toRoleId: 'b', percent: '2', base: 'sales' };

async function setup(errors: Record<string, string> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountTip(TipOutsField, { props: { lines: [LINE], options: OPTIONS, errors }, locale, session: MANAGER });
  const field = (name: string) => m.inDoc(`tip-rule-form-${name}`) as unknown as Record<string, unknown> & Element;
  const given = () => m.wrapper.emitted('update:lines')?.at(-1)?.[0];
  return { ...m, field, given };
}

describe('TipOutsField', () => {
  it('paints each tip-out with its roles, its % and of what', async () => {
    const s = await setup();
    expect([s.field('from-0').value, s.field('to-0').value, s.field('percent-0').value, s.field('base-0').value]).toEqual(['w', 'b', '2', 'sales']);
    expect([s.field('from-0').label, s.field('to-0').label, s.field('percent-0').label, s.field('base-0').label]).toEqual([
      'Role that gives',
      'Role that receives',
      '%',
      'Of',
    ]);
    const bases = [...(s.inDoc('tip-rule-form-base-0')?.querySelectorAll('ion-select-option') ?? [])].map((option) => option.textContent?.trim());
    expect(bases).toEqual(['Their sales without VAT', 'Their tips']);
  });

  it('gives the lines back whole on every change', async () => {
    const s = await setup();
    await ionValue(s.inDoc('tip-rule-form-to-0'), 'w');
    expect(s.given()).toEqual([{ ...LINE, toRoleId: 'w' }]);
    await ionValue(s.inDoc('tip-rule-form-percent-0'), '3,5', 'ionInput');
    expect(s.given()).toEqual([{ ...LINE, percent: '3,5' }]);
    await ionValue(s.inDoc('tip-rule-form-base-0'), 'tips');
    expect(s.given()).toEqual([{ ...LINE, base: 'tips' }]);
  });

  it('adds an empty tip-out of sales, and takes one out', async () => {
    const s = await setup();
    await click(s.inDoc('tip-rule-form-add-tip-out'));
    expect(s.given()).toEqual([LINE, { fromRoleId: '', toRoleId: '', percent: '', base: 'sales' }]);
    await click(s.inDoc('tip-rule-form-remove-tip-out-0'));
    expect(s.given()).toEqual([]);
  });

  it('says the server’s reasons under their field, and the list’s above it', async () => {
    const s = await setup({ 'tip_outs.0.percent': 'Too high.', 'tip_outs.0': 'Say the role.', tip_outs: 'A role cannot give and receive.' });
    expect(s.field('percent-0').errorText).toBe('Too high.');
    expect(s.field('from-0').errorText).toBe('Say the role.');
    expect(s.inDoc('tip-rule-form-tip-outs-error')?.textContent).toContain('A role cannot give and receive.');
  });

  it('speaks Spanish, its buttons as icons named for the screen reader', async () => {
    const s = await setup({}, 'es');
    expect(s.field('from-0').label).toBe('Puesto que da');
    const add = s.field('add-tip-out');
    expect([add.textContent?.trim(), add.getAttribute('aria-label'), add.getAttribute('title')]).toEqual([
      '',
      'Añadir reparto a otro puesto',
      'Añadir reparto a otro puesto',
    ]);
  });
});
