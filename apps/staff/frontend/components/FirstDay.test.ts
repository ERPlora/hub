// The first day of a time off in its list: the day and, for several days with hours, those of each day on a quieter line.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import FirstDay from './FirstDay.vue';

describe('FirstDay', () => {
  it('is the day alone without hours apart', () => {
    const cell = mount(FirstDay, { props: { day: '10/11/2026 9:00', hours: null } });
    expect(cell.text()).toBe('10/11/2026 9:00');
    expect(cell.find('[data-testid="staff-time-off-daily-hours"]').exists()).toBe(false);
  });

  it('says the hours of each day under the day, apart for a screen reader too', () => {
    const cell = mount(FirstDay, { props: { day: '28/12/2026', hours: '11:00–14:00 cada día' } });
    expect(cell.element.textContent?.trim().replace(/\s+/g, ' ')).toBe('28/12/2026 11:00–14:00 cada día');
    expect(cell.get('[data-testid="staff-time-off-daily-hours"]').text()).toBe('11:00–14:00 cada día');
  });
});
