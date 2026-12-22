// The refusal a till sheet reads over its buttons: said until what the sheet holds changes, and said again by the next one.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import PosSheetRefusal from './PosSheetRefusal.vue';

const mounted = (props: { error: string | null; holds?: unknown }) => mount(PosSheetRefusal, { props: { testid: 'refusal', ...props } });

describe('PosSheetRefusal', () => {
  it('reads the refusal as an alert, and nothing without one', async () => {
    const m = mounted({ error: 'The check is closed.' });
    const notice = m.get('[data-testid="refusal"]');
    expect(notice.text()).toBe('The check is closed.');
    expect(notice.attributes('role')).toBe('alert');
    await m.setProps({ error: null });
    expect(m.find('[data-testid="refusal"]').exists()).toBe(false);
  });

  it('goes as soon as what the sheet holds changes, and the next refusal is read again', async () => {
    const m = mounted({ error: 'No more than 100 %.', holds: { typed: '5' } });
    await m.setProps({ holds: { typed: '50' } });
    expect(m.find('[data-testid="refusal"]').exists()).toBe(false);
    await m.setProps({ error: null });
    await m.setProps({ error: 'No more than 100 %.' });
    expect(m.get('[data-testid="refusal"]').text()).toBe('No more than 100 %.');
  });

  it('stays while what the sheet holds is the same, handed again', async () => {
    const m = mounted({ error: 'No more than 100 %.', holds: { typed: '5' } });
    await m.setProps({ holds: { typed: '5' } });
    expect(m.find('[data-testid="refusal"]').exists()).toBe(true);
  });
});
