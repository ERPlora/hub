// The question a change of a repeating date asks first (APPOINTMENT-F14, F16): that date alone, or it and every
// following one. The page names it and says what each answer is called.
import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { click, mountAppointment, settle } from '../__tests__/mount-appointment';
import ScopeDialog from './ScopeDialog.vue';

async function setup() {
  const m = await mountAppointment(ScopeDialog, {
    props: {
      open: true,
      testid: 'block-scope',
      title: 'Change repeating block',
      message: 'This block repeats.',
      thisLabel: 'This one only',
      followingLabel: 'This and the following ones',
    },
  });
  await settle();
  return m;
}

describe('ScopeDialog', () => {
  it('asks with the page’s words and answers «one»', async () => {
    const s = await setup();
    expect(s.wrapper.getComponent(FormModal).props('title')).toBe('Change repeating block');
    expect(s.inDoc('block-scope')?.textContent).toContain('This block repeats.');
    expect(s.inDoc('block-scope-this')?.textContent).toContain('This one only');
    await click(s.inDoc('block-scope-this'));
    expect(s.wrapper.emitted('choose')).toEqual([['one']]);
  });

  it('answers «following»', async () => {
    const s = await setup();
    expect(s.inDoc('block-scope-following')?.textContent).toContain('This and the following ones');
    await click(s.inDoc('block-scope-following'));
    expect(s.wrapper.emitted('choose')).toEqual([['following']]);
  });

  it('while the answer runs, neither can be pressed again', async () => {
    const s = await setup();
    await s.wrapper.setProps({ pending: true });
    await settle();
    expect((s.inDoc('block-scope-this') as HTMLButtonElement).disabled).toBe(true);
    expect((s.inDoc('block-scope-following') as HTMLButtonElement).disabled).toBe(true);
  });
});
