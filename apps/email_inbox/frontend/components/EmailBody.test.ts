// The body of an email in the thread (EMAIL_INBOX-F09): a formatted email with its formatting, drawn element by element
// (never HTML painted) and without images from outside; a plain one as its text, line by line; what it quotes of the
// earlier emails folded under «View quoted text»; a link opens apart from the Hub.
import { describe, expect, it, vi } from 'vitest';

import { mountInbox } from '../__tests__/mount-inbox';
import EmailBody from './EmailBody.vue';

// Reading a formatted email loads its parser first, which takes as long as the machine needs: here it is always slow,
// so a test that waits a fixed number of turns instead of for what the body draws fails every time, not once in a while.
vi.mock('../lib/mailHtml', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/mailHtml')>();
  return {
    ...real,
    mailNodes: async (html: string) => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return real.mailNodes(html);
    },
  };
});

async function mountBody(props: Record<string, unknown>) {
  const m = await mountInbox(EmailBody, { props: { html: '', text: '', quoted: '', ...props } });
  await vi.waitFor(() => expect(m.find('email-inbox-body').text()).not.toBe(''));
  return m;
}

describe('EmailBody', () => {
  it('draws a formatted email with its formatting, never as HTML', async () => {
    const { find } = await mountBody({ html: '<div>Hola, <b>Marta</b></div><img src="cid:x"><p>Gracias</p>', text: 'Hola, Marta' });
    const body = find('email-inbox-body');
    expect(body.find('div b').text()).toBe('Marta');
    expect(body.find('p').text()).toBe('Gracias');
    expect(body.find('img').exists()).toBe(false);
  });

  it('folds what a formatted email quotes under «View quoted text»', async () => {
    const { find } = await mountBody({ html: '<p>Sí</p><blockquote>El lunes escribiste</blockquote>' });
    const folded = find('email-inbox-body').find('details');
    expect(folded.find('summary').text()).toBe('View quoted text');
    expect(folded.attributes('open')).toBeUndefined();
    expect(folded.find('blockquote').text()).toBe('El lunes escribiste');
  });

  it('opens a link of the email in a new tab, apart from the Hub', async () => {
    const { find } = await mountBody({ html: '<a href="https://salon.example">web</a>' });
    const link = find('email-inbox-body').find('a');
    expect(link.attributes()).toMatchObject({ href: 'https://salon.example', target: '_blank', rel: 'noopener noreferrer' });
  });

  it('shows a plain email as its text, and folds what it quotes', async () => {
    const { find } = await mountBody({ text: 'Hola:\n\n¿Podría ser el sábado?', quoted: '> El viernes no puedo' });
    expect(find('email-inbox-text').text()).toBe('Hola:\n\n¿Podría ser el sábado?');
    const folded = find('email-inbox-body').find('details');
    expect(folded.find('summary').text()).toBe('View quoted text');
    expect(folded.find('pre, .ei-body__quoted').text()).toBe('> El viernes no puedo');
  });

  it('folds nothing when the email quotes nothing', async () => {
    const { find } = await mountBody({ text: 'Hola' });
    expect(find('email-inbox-body').find('details').exists()).toBe(false);
  });
});
