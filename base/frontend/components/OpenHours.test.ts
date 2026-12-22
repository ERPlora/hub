import { TimeField } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { pick, picked } from '../__tests__/date-time-fields';
import { iconOnly, iconOnlyNamed } from '../__tests__/icon-only';
import { click, mountBase } from '../__tests__/mount-base';
import OpenHours from './OpenHours.vue';

const LABELS = { opensLabel: 'Opens', closesLabel: 'Closes', removeLabel: 'Remove interval' };
const HOOKS = { opensTestid: 'mon-opens', closesTestid: 'mon-closes', removeTestid: 'mon-remove' };

async function row(props: Record<string, unknown> = {}) {
  const { wrapper } = await mountBase(OpenHours, { props: { opens: '09:00', closes: '14:00', ...LABELS, ...HOOKS, ...props } });
  return { wrapper, find: (testid: string) => wrapper.get(`[data-testid=${testid}]`) };
}

describe('OpenHours', () => {
  it('holds when it opens and when it closes, both required, and says which one was picked', async () => {
    const { wrapper, find } = await row();
    expect([picked(find('mon-opens').element), picked(find('mon-closes').element)]).toEqual(['09:00', '14:00']);
    expect(wrapper.findAllComponents(TimeField).map((field) => [field.props('label'), field.props('required')])).toEqual([
      ['Opens', true],
      ['Closes', true],
    ]);
    await pick(find('mon-opens').element, '10:00');
    await pick(find('mon-closes').element, '15:00');
    expect([wrapper.emitted('opens'), wrapper.emitted('closes')]).toEqual([[['10:00']], [['15:00']]]);
  });

  it('is removed with a cross that says so', async () => {
    const { wrapper, find } = await row();
    expect(iconOnly(find('mon-remove'))).toEqual(iconOnlyNamed('Remove interval'));
    await click(find('mon-remove').element);
    expect(wrapper.emitted('remove')).toHaveLength(1);
  });

  it('can stay in place, or be read only', async () => {
    const disabled = async (props: Record<string, unknown>) => {
      const { wrapper, find } = await row(props);
      return [...wrapper.findAllComponents(TimeField).map((field) => field.props('disabled')), (find('mon-remove').element as HTMLElement & { disabled?: boolean }).disabled];
    };
    expect(await disabled({})).toEqual([false, false, false]);
    expect(await disabled({ keep: true })).toEqual([false, false, true]);
    expect(await disabled({ disabled: true })).toEqual([true, true, true]);
  });
});
