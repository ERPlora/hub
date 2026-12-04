// «Important» and «Other» above the conversations (EMAIL_INBOX-F06, F09), each with its unread conversations.
import { describe, expect, it } from 'vitest';

import { ionValue, markupText, mountInbox } from '../__tests__/mount-inbox';
import ViewSwitch from './ViewSwitch.vue';

describe('ViewSwitch', () => {
  it('names both views with their unread conversations, none when there are none', async () => {
    const { find } = await mountInbox(ViewSwitch, { props: { view: 'important', important: 5, other: 0 } });
    const said = (testid: string) => markupText(find(testid).html());
    expect(said('email-inbox-view-important')).toBe('Important 5');
    expect(said('email-inbox-view-other')).toBe('Other');
  });

  it('asks for the other view when it is chosen', async () => {
    const { find, wrapper } = await mountInbox(ViewSwitch, { props: { view: 'important', important: 1, other: 2 } });
    expect((find('email-inbox-views').element as HTMLElement & { value?: string }).value).toBe('important');
    await ionValue(find('email-inbox-views').element, 'other');
    expect(wrapper.emitted('update:view')).toEqual([['other']]);
  });
});
