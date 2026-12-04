// The filters applied to the inbox's list (EMAIL_INBOX-F11), each in its chip with the cross that takes it off, and
// «Clear filters»; nothing without filters.
import { describe, expect, it } from 'vitest';

import { click, mountInbox } from '../__tests__/mount-inbox';
import FilterChips from './FilterChips.vue';

const CHIPS = [
  { key: 'status', label: 'Status: Open' },
  { key: 'assigned', label: 'Assigned to: Unassigned' },
];

describe('FilterChips', () => {
  it('names each filter applied, with the cross that takes it off', async () => {
    const { find, wrapper } = await mountInbox(FilterChips, { props: { chips: CHIPS } });
    expect(find('email-inbox-chip-status').text()).toContain('Status: Open');
    const cross = find('email-inbox-chip-status-remove');
    expect(cross.attributes('aria-label')).toBe('Remove the filter Status: Open');
    expect(cross.attributes('title')).toBe('Remove the filter Status: Open');
    await click(cross.element);
    expect(wrapper.emitted('remove')).toEqual([['status']]);
  });

  it('clears them all', async () => {
    const { find, wrapper } = await mountInbox(FilterChips, { props: { chips: CHIPS } });
    expect(find('email-inbox-chips-clear').text()).toBe('Clear filters');
    await click(find('email-inbox-chips-clear').element);
    expect(wrapper.emitted('clear')).toHaveLength(1);
  });

  it('paints nothing without filters', async () => {
    const { find } = await mountInbox(FilterChips, { props: { chips: [] } });
    expect(find('email-inbox-chips').exists()).toBe(false);
  });
});
