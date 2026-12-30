// The notice of a conversation whose automatic answer is paused because a person of the team has it (WHATSAPP_INBOX-F41).
import { describe, expect, it, vi } from 'vitest';

import { click, mountInbox, settle } from '../__tests__/mount-inbox';
import AutoReplyPaused from './AutoReplyPaused.vue';

const NOW = new Date('2026-10-15T10:00:00Z');

async function setup(until: string | null, locale: 'en' | 'es' = 'en', props: Record<string, unknown> = {}) {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  const m = await mountInbox(AutoReplyPaused, { props: { until, now: NOW, ...props }, locale });
  await settle();
  vi.useRealTimers();
  const button = () => m.inDoc('whatsapp-inbox-auto-reply-resume') as (HTMLElement & { disabled?: boolean }) | null;
  return { ...m, notice: () => m.inDoc('whatsapp-inbox-auto-reply-paused'), button };
}

describe('AutoReplyPaused', () => {
  it.each([
    ['en', 'The automatic answer is paused in this conversation. The pause ends: 4:00 PM.', 'Resume the automatic answer'],
    ['es', 'La respuesta automática está en pausa en esta conversación. Fin de la pausa: 16:00.', 'Reanudar la respuesta automática'],
  ] as const)('says in %s until when, on the business’s clock, with only the icon to resume it', async (locale, text, label) => {
    const s = await setup('2026-10-15T14:00:00Z', locale);
    expect(s.notice()?.textContent?.trim()).toBe(text);
    expect(s.button()?.getAttribute('aria-label')).toBe(label);
    expect(s.button()?.getAttribute('title')).toBe(label);
    expect(s.button()?.textContent?.trim()).toBe('');
  });

  it('says the day too when it ends another day', async () => {
    const s = await setup('2026-10-16T00:30:00Z', 'es');
    expect(s.notice()?.textContent).toContain('16/10/2026, 2:30');
  });

  it.each([null, '2026-10-15T09:59:00Z'])('is not there when nothing is paused (%s)', async (until) => {
    expect((await setup(until)).notice()).toBeNull();
  });

  it('asks to resume it, once', async () => {
    const s = await setup('2026-10-15T14:00:00Z');
    await click(s.button()!);
    expect(s.wrapper.emitted('resume')).toHaveLength(1);
    await s.wrapper.setProps({ pending: true });
    expect(s.button()?.disabled).toBe(true);
  });
});
