// What the person does with a scheduled email (EMAIL_INBOX-F28 to F30): scheduling says when it leaves, on the business
// clock, with «Undo», which makes it a draft again; «Send now» (and «Retry») sends it at once and says «Sent», or why it
// did not leave; «Change the time» moves it; «Cancel the send» makes it a draft again. A refusal says why. What is on
// its way is told per email, so one row's answer never shows on another's.
import { toast, toastError, toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { draftOut } from '../__tests__/draft-out';
import { flush, mountInbox } from '../__tests__/mount-inbox';
import { useScheduledSend } from './useScheduledSend';

type Answer = [number, unknown] | (() => Promise<Response>);
const LATER = draftOut({ status: 'scheduled', send_at: '2026-12-16T07:00:00Z', version: 3 });
const BACK = draftOut({ status: 'draft', version: 4 });
const LEFT = { left: true, message_id: 'd1', conversation_id: 'c1', reason: '' };

let actions: ReturnType<typeof useScheduledSend> | undefined;
const Host = defineComponent({
  setup() {
    actions = useScheduledSend(() => 'Europe/Madrid');
    return () => h('div');
  },
});

async function setup(answers: Record<string, Answer> = {}, locale: 'en' | 'es' = 'es') {
  const m = await mountInbox(Host, {
    locale,
    api: ({ url }) => {
      const path = new URL(url, 'http://a.localhost').pathname;
      const answer = answers[path] ?? [200, path.endsWith('send-now') ? LEFT : path.endsWith('cancel') ? BACK : LATER];
      if (typeof answer === 'function') return answer();
      return Response.json(answer[1], { status: answer[0] });
    },
  });
  const paths = () => m.sent().map((call) => [call.path, call.body]);
  return { ...m, it: actions!, paths };
}

const refusal = (code: string, message: string): Answer => [409, { error: { code, message } }];

describe('useScheduledSend', () => {
  it('says when a scheduled email leaves, on the business clock, with «Undo» that makes it a draft again', async () => {
    const s = await setup();
    const undone = vi.fn();
    s.it.announce(LATER, undone);
    const notice = vi.mocked(toast).mock.calls.at(-1)![0];
    expect([notice.message, notice.tone, notice.action?.label]).toEqual(['Programado para el 16/12 a las 8:00', 'success', 'Deshacer']);
    notice.action!.run();
    await flush();
    expect(s.paths()).toEqual([['/api/email_inbox/drafts/cancel', { id: 'd1' }]]);
    expect(undone).toHaveBeenCalledWith(BACK);
  });

  it('«Undo» that is refused says why and leaves it scheduled', async () => {
    const s = await setup({ '/api/email_inbox/drafts/cancel': refusal('email_inbox.reply_in_progress', 'Ya hay otra respuesta a medias.') });
    const undone = vi.fn();
    s.it.announce(LATER, undone);
    vi.mocked(toast).mock.calls.at(-1)![0].action!.run();
    await flush();
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('Ya hay otra respuesta a medias.');
    expect(undone).not.toHaveBeenCalled();
  });

  it('«Send now» sends the version the person sees and says «Sent»', async () => {
    const s = await setup();
    await s.it.sendNow(LATER);
    expect(s.paths()).toEqual([['/api/email_inbox/drafts/send-now', { id: 'd1', version: 3 }]]);
    expect(vi.mocked(toastSuccess)).toHaveBeenCalledWith('Enviado');
  });

  it('«Send now» that cannot leave says why, and one changed since says so', async () => {
    const why = { left: false, message_id: null, conversation_id: null, reason: 'La cuenta ha dejado de aceptar la contraseña.' };
    const s = await setup({ '/api/email_inbox/drafts/send-now': [200, why] });
    await s.it.sendNow(LATER);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('La cuenta ha dejado de aceptar la contraseña.');
    vi.mocked(toastError).mockClear();
    const stale = await setup({ '/api/email_inbox/drafts/send-now': [200, { ...why, reason: '' }] });
    await stale.it.sendNow(LATER);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('Este borrador ha cambiado en otra pestaña o en otro dispositivo.');
    expect(vi.mocked(toastSuccess)).not.toHaveBeenCalledWith('Enviado');
  });

  it('«Change the time» moves it to the instant picked and says the new one', async () => {
    const s = await setup({ '/api/email_inbox/drafts/schedule': [200, { ...LATER, send_at: '2026-12-16T08:00:00Z', version: 4 }] });
    await s.it.reschedule(LATER, '2026-12-16T08:00:00.000Z');
    expect(s.paths()).toEqual([['/api/email_inbox/drafts/schedule', { id: 'd1', version: 3, send_at: '2026-12-16T08:00:00.000Z' }]]);
    expect(vi.mocked(toastSuccess)).toHaveBeenCalledWith('Programado para el 16/12 a las 9:00');
  });

  it('«Cancel the send» makes it a draft again and says so, unless asked to be quiet', async () => {
    const s = await setup({}, 'en');
    const back = vi.fn();
    await s.it.cancel(LATER, back);
    expect(back).toHaveBeenCalledWith(BACK);
    expect(vi.mocked(toastSuccess)).toHaveBeenCalledWith('Send cancelled: it is a draft again.');
    vi.mocked(toastSuccess).mockClear();
    await s.it.cancel(LATER, back, { quiet: true });
    expect(vi.mocked(toastSuccess)).not.toHaveBeenCalled();
  });

  it('«Take the draft» makes one without its author the person’s, keeping its time', async () => {
    const s = await setup({ '/api/email_inbox/drafts/take': [200, { ...LATER, mine: true }] });
    await s.it.take(LATER);
    expect(s.paths()).toEqual([['/api/email_inbox/drafts/take', { id: 'd1' }]]);
    expect(vi.mocked(toastError)).not.toHaveBeenCalled();
  });

  it('a refusal says why', async () => {
    const s = await setup({ '/api/email_inbox/drafts/cancel': refusal('email_inbox.draft_not_yours', 'Este borrador es de Luis.') });
    await s.it.cancel(LATER, vi.fn());
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('Este borrador es de Luis.');
  });

  it('marks busy only the email on its way, while it is', async () => {
    let answer: (value: Response) => void = () => undefined;
    const held = () => new Promise<Response>((resolve) => (answer = resolve));
    const s = await setup({ '/api/email_inbox/drafts/send-now': held });
    const going = s.it.sendNow(LATER);
    await flush();
    expect([s.it.busy('d1'), s.it.busy('d2')]).toEqual([true, false]);
    answer(Response.json(LEFT));
    await going;
    expect(s.it.busy('d1')).toBe(false);
  });
});
