// ChatColumn: the frame of the chat page, with the business's logo and name and «Chat» on top and the page's content
// under it: the whole screen on a phone, a reading column in the middle on a computer.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountChat, VISITOR } from '../__tests__/mount-chat';
import ChatColumn from './ChatColumn.vue';

async function column(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const page = defineComponent({
    render: () =>
      h(ChatColumn, { businessName: 'Salón Aurora', logoUrl: '/media/logo.png', ...props }, () =>
        h('p', { 'data-testid': 'inside' }, 'Hola'),
      ),
  });
  return mountChat(page, { session: VISITOR, locale });
}

describe('ChatColumn', () => {
  it('says whose chat it is above what the page holds', async () => {
    const s = await column();
    expect(s.find('chat-door-business-name').text()).toBe('Salón Aurora');
    expect(s.find('chat-door-business-logo').attributes('src')).toBe('/media/logo.png');
    expect(s.find('chat-door-title').text()).toBe('Chat');
    expect(s.find('chat-column').find('[data-testid="inside"]').text()).toBe('Hola');
  });

  it('leaves out a name and a logo the business does not have', async () => {
    const s = await column({ businessName: '', logoUrl: '' });
    expect(s.find('chat-door-business-name').exists()).toBe(false);
    expect(s.find('chat-door-business-logo').exists()).toBe(false);
    expect(s.find('chat-door-title').text()).toBe('Chat');
  });

  it('under the website’s bar, which names the business, «Chat» is the heading; elsewhere a line, with a name or not yet', async () => {
    const header = async (props: Record<string, unknown>) =>
      (await column(props)).find('chat-column').find('.chat-column__header').classes();
    expect(await header({ underSiteBar: true, businessName: '', logoUrl: '' })).toContain('chat-column__header--heading');
    expect(await header({})).not.toContain('chat-column__header--heading');
    expect(await header({ businessName: '', logoUrl: '' })).not.toContain('chat-column__header--heading');
  });
});
