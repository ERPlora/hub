// ChatPrivacy (CHAT-F06): under the box of a conversation not started yet, who uses the customer's details, linking the
// privacy policy, which opens outside the page.
import { describe, expect, it, vi } from 'vitest';

import { mountChat, VISITOR } from '../__tests__/mount-chat';
import ChatPrivacy from './ChatPrivacy.vue';

const openExternalLink = vi.hoisted(() => vi.fn((_url: string, event: Event) => event.preventDefault()));
vi.mock('@erplora/ui/shell', async (original) => ({ ...(await original<object>()), openExternalLink }));

const PRIVACY = 'https://erplora.com/legal/privacy/';

async function privacy(locale: 'en' | 'es' = 'en') {
  return mountChat(ChatPrivacy, { props: { businessName: 'Salón Aurora', privacyPolicyUrl: PRIVACY }, session: VISITOR, locale });
}

const said = (text: string) => text.replace(/\s+/g, ' ').trim();

describe('ChatPrivacy', () => {
  it('says who uses the details, and opens the privacy policy outside the page', async () => {
    const s = await privacy();
    expect(said(s.find('chat-privacy').text())).toBe(
      'Your details will be used by Salón Aurora to answer you, and ERPlora will process them on behalf of Salón Aurora. ' +
        'Read the privacy policy.',
    );
    const link = s.find('chat-privacy').get('a');
    expect(link.attributes('href')).toBe(PRIVACY);
    link.element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(openExternalLink).toHaveBeenCalledWith(PRIVACY, expect.any(MouseEvent));
  });

  it('speaks Spanish', async () => {
    const s = await privacy('es');
    expect(said(s.find('chat-privacy').text())).toBe(
      'Tus datos los usará Salón Aurora para contestarte, y ERPlora los tratará por encargo de Salón Aurora. Lee la ' +
        'política de privacidad.',
    );
  });
});
