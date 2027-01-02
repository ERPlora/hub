// TeamConversation (CHAT-F03, F07, F08, F09, F18, F19, F22): a conversation as the team answers it, the piece the
// conversations' screen shows in its window and any other window can show. Above, the customer's email, the link to
// their card for whoever opens the customers, whether they get the answers by email, whether they are blocked, Open /
// Closed and its «⋮» to block or unblock them; below, the thread and the box of `SupportChat` from the team's side,
// with, above the box, how many answers the team may still send, and none sent without one.
import { SupportChat } from '@erplora/ui/components';
import { untitledIconButtons } from '@erplora/ui/testing';
import { PopoverStub } from '@erplora/ui/testing/ionic';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { confirmSpy } from '../__tests__/confirm-spy';
import {
  type BusinessMountOptions,
  click,
  errorFrame,
  ionValue,
  mountTeam,
  settle,
  TEAM,
  writeMessage,
} from '../__tests__/mount-chat';
import { BLOCK, CONVERSATION, conversationRow, message, UNBLOCK } from '../__tests__/team';
import FilePreview from '../../../../base/frontend/components/FilePreview.vue';
import { useUnsentWriting } from '../../../../base/frontend/lib/unsent-writing';
import { chatWriting } from '../lib/writing';
import type { ConversationOut } from '../../../../frontend/generated/operation-types/chat';
import TeamConversation from './TeamConversation.vue';
import source from './TeamConversation.vue?raw';

vi.mock('@erplora/ui/components', async (importOriginal) => (await import('../__tests__/confirm-spy')).componentsWithConfirmSpy(importOriginal));
const toastError = vi.hoisted(() => vi.fn());
vi.mock('@erplora/ui/shell', async (importOriginal) => ({ ...(await importOriginal<object>()), toastError }));
const saveFile = vi.hoisted(() => vi.fn(async () => true));
vi.mock('../../../../base/frontend/lib/download', async (importOriginal) => ({ ...(await importOriginal<object>()), saveFile }));

const GET = 'chat.conversation.get';
const MESSAGES = 'chat.message.list';
const SEND = '/api/chat/messages/send';
const STATUS = '/api/chat/conversations/set_status';
const FILE = '/api/chat/attachments';
const ANSWER = message('m9', { author: 'agent', author_name: 'Marta', text: 'Sí, a las 10' });

async function setup(row: ConversationOut = conversationRow(), options: BusinessMountOptions = {}) {
  const s = await mountTeam(TeamConversation, {
    props: { conversationId: CONVERSATION, unsent: useUnsentWriting(chatWriting) },
    stubs: { IonPopover: PopoverStub },
    ...options,
  });
  s.answerBy({ [SEND]: [200, ANSWER], [STATUS]: [200, row], [BLOCK]: [200, row], [UNBLOCK]: [200, row] });
  await s.live();
  await s.result(GET, row);
  await s.result(MESSAGES, { messages: [message('m1', { text: '¿Tenéis hueco el sábado?' })], has_more: false });
  const text = (testid: string) => s.find(testid).text();
  return { ...s, text };
}

const posted = (s: Awaited<ReturnType<typeof setup>>, path: string) => s.sent().filter((call) => call.path === path);

/** Picks `option` of the conversation's «⋮», which acts once the menu has gone. */
async function pick(s: Awaited<ReturnType<typeof setup>>, option: string): Promise<void> {
  await click(s.inDoc('chat-team-menu'));
  await settle();
  await click(s.inDoc(option));
  s.wrapper.findComponent(PopoverStub).vm.$emit('didDismiss');
  await settle();
}

describe('TeamConversation', () => {
  it('says the day and the hour of each message on the business\'s clock, as the list of conversations does', async () => {
    const s = await setup(conversationRow(), { locale: 'es' });
    await s.result(MESSAGES, { messages: [message('m1', { created_at: '2026-11-30T23:30:00Z' })], has_more: false }, {}, 2);
    const said = () => [s.text('support-chat-day'), s.find('support-chat-message').get('time').text()];

    await s.result('base.business.get', { timezone: 'America/Los_Angeles' });
    expect(said()).toEqual(['30 de noviembre de 2026', '15:30']);
    await s.result('base.business.get', { timezone: 'Europe/Madrid' }, {}, 2);
    expect(said()).toEqual(['1 de diciembre de 2026', '0:30']);
  });

  it('says the customer’s email above the thread and links their card for whoever opens the customers', async () => {
    const s = await setup(conversationRow(), { session: { ...TEAM, permissions: ['chat.reply', 'customer.view'] } });
    expect(s.text('chat-team-email')).toBe('carmen@correo.example');
    expect(s.find('chat-team-card').attributes('href')).toBe('/customer/customers/01a16000-0000-7000-8000-0000000000d1');
    expect(s.find('chat-team-no-emails').exists()).toBe(false);
  });

  it('no card link for whoever does not open the customers, nor without a card; no email when it is the name', async () => {
    expect((await setup()).find('chat-team-card').exists()).toBe(false);
    const bare = await setup(conversationRow({ customer_id: null, customer_name: '', display_name: 'carmen@correo.example' }), {
      session: { ...TEAM, permissions: ['chat.reply', 'customer.view'] },
    });
    expect(bare.find('chat-team-card').exists()).toBe(false);
    expect(bare.find('chat-team-email').exists()).toBe(false);
  });

  it('says when the customer gets no emails of this conversation (CHAT-F18)', async () => {
    const s = await setup(conversationRow({ emails: false }));
    expect(s.text('chat-team-no-emails')).toBe('Gets no emails from this conversation');
  });

  it('tells the window that shows it who the conversation is with', async () => {
    const s = await setup();
    expect(s.wrapper.emitted('named')?.at(-1)).toEqual(['Carmen Ruiz']);
  });

  it('paints the thread from the team’s side, its answers on the right', async () => {
    const s = await setup();
    const chat = s.wrapper.findComponent(SupportChat);
    expect(chat.props('side')).toBe('agent');
    expect(chat.props('customerName')).toBe('Carmen Ruiz');
    expect(chat.props('messages').map((m: { id: string }) => m.id)).toEqual(['m1']);
  });

  it('says above the box how many answers the team may still send (CHAT-F19)', async () => {
    expect((await setup()).text('chat-team-replies-left')).toBe('The team can send 3 more messages until the customer answers.');
    expect((await setup(conversationRow({ replies_left: 1 }))).text('chat-team-replies-left')).toBe(
      'The team can send 1 more message until the customer answers.',
    );
  });

  it('answers from the box, and the answer shows in the thread', async () => {
    const s = await setup();
    await writeMessage(s, 'Sí, a las 10');
    expect(posted(s, SEND).map((call) => call.body)).toEqual([
      expect.objectContaining({ conversation_id: CONVERSATION, text: 'Sí, a las 10', attachments: [] }),
    ]);
    expect(s.wrapper.findComponent(SupportChat).props('messages').map((m: { id: string }) => m.id)).toEqual(['m1', 'm9']);
  });

  it('a file of the thread that cannot be brought says why in a toast', async () => {
    const s = await setup();
    const zip = { id: 'a9', name: 'fotos.zip', content_type: 'application/zip', size: 2048 };
    const opening = new MouseEvent('click', { cancelable: true });
    s.wrapper.findComponent(SupportChat).vm.$emit('openAttachment', zip, opening);
    await settle();
    expect(opening.defaultPrevented).toBe(true);
    expect(toastError).toHaveBeenCalledTimes(1);
  });

  it('a PDF of the thread opens in the viewer under its name, saved from there under that name without bringing it again', async () => {
    const s = await setup();
    const pdf = { id: 'a7', name: 'justificante-cita.pdf', content_type: 'application/pdf', size: 86016 };
    s.answerBy({ [FILE]: [200, { filename: 'justificante-cita.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF') }] });
    const opening = new MouseEvent('click', { cancelable: true });
    s.wrapper.findComponent(SupportChat).vm.$emit('openAttachment', pdf, opening);
    await settle();
    expect(opening.defaultPrevented).toBe(true);
    const viewer = s.wrapper.findComponent(FilePreview);
    expect(viewer.props()).toMatchObject({ open: true, file: { name: 'justificante-cita.pdf', preview: 'pdf' } });
    expect(await (viewer.props('blob') as Blob).text()).toBe('%PDF');
    saveFile.mockClear();
    viewer.vm.$emit('download');
    await settle();
    expect(saveFile.mock.calls.map((call) => call.slice(0, 2))).toEqual([['justificante-cita.pdf', expect.any(Blob)]]);
    expect(s.sent().filter((call) => call.path === FILE)).toHaveLength(1);
    saveFile.mockClear();
  });

  describe('a photo of the thread', () => {
    const PHOTO = { id: 'a1', name: 'color.jpg', content_type: 'image/jpeg', size: 1200 };
    const CAME: [number, unknown] = [200, { filename: 'color.jpg', content_type: 'image/jpeg', content_base64: 'AAEC' }];

    async function withPhoto() {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:hub/1');
      const s = await setup();
      s.answerBy({ [FILE]: CAME });
      await s.result(MESSAGES, { messages: [message('m2', { attachments: [PHOTO] })], has_more: false }, {}, 2);
      await settle();
      const viewer = () => s.wrapper.findComponent(FilePreview);
      const pressed = new MouseEvent('click', { bubbles: true, cancelable: true });
      s.find('support-chat-image').element.dispatchEvent(pressed);
      await settle();
      return { ...s, viewer, pressed };
    }

    it('opens in the viewer over the page, which its link never leaves', async () => {
      const s = await withPhoto();
      expect(s.pressed.defaultPrevented).toBe(true);
      expect(s.viewer().props()).toMatchObject({ open: true, url: 'blob:hub/1', file: { name: 'color.jpg', preview: 'image' } });
      s.viewer().vm.$emit('close');
      await settle();
      expect(s.viewer().props('open')).toBe(false);
      expect(s.find('support-chat').exists()).toBe(true);
    });

    it('and a video the thread could not play opens there as a video', async () => {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:hub/2');
      const s = await setup();
      const video = { id: 'a2', name: 'pelo.mp4', content_type: 'video/mp4', size: 9000 };
      s.answerBy({ [FILE]: [200, { filename: 'pelo.mp4', content_type: 'video/mp4', content_base64: 'AAEC' }] });
      await s.result(MESSAGES, { messages: [message('m2', { attachments: [video] })], has_more: false }, {}, 2);
      await settle();
      s.wrapper.findComponent(SupportChat).vm.$emit('openAttachment', video, new MouseEvent('click', { cancelable: true }));
      await settle();
      expect(s.wrapper.findComponent(FilePreview).props()).toMatchObject({ open: true, url: 'blob:hub/2', file: { preview: 'video' } });
    });

    it('is saved from the viewer with its name', async () => {
      const s = await withPhoto();
      s.viewer().vm.$emit('download');
      await settle();
      expect(saveFile).toHaveBeenCalledTimes(1);
      expect(saveFile.mock.calls[0].slice(0, 2)).toEqual(['color.jpg', expect.any(Blob)]);
    });

    it('that cannot be saved says why in a toast', async () => {
      const s = await withPhoto();
      toastError.mockClear();
      s.answerBy({ [FILE]: [404, { code: 'chat.attachment_gone', message: 'This file is no longer available.' }] });
      s.viewer().vm.$emit('download');
      await settle();
      expect(toastError).toHaveBeenCalledTimes(1);
    });
  });

  it('with no answer left, says so above the box and sends nothing, keeping what was written', async () => {
    const s = await setup(conversationRow({ replies_left: 0 }));
    expect(s.text('chat-team-no-replies-left')).toBe(
      'The team has sent 3 messages in a row. You can write again when the customer answers.',
    );
    expect(s.find('chat-team-replies-left').exists()).toBe(false);
    expect(s.wrapper.findComponent(SupportChat).props('canSend')).toBe(false);
    await writeMessage(s, 'Otra cosa');
    expect((s.inDoc('support-chat-send') as HTMLButtonElement).disabled).toBe(true);
    expect(posted(s, SEND)).toEqual([]);
    expect((s.inDoc('support-chat-input') as HTMLElement & { value?: string }).value).toBe('Otra cosa');
  });

  it('the customer writing again lets the team send what was waiting in the box', async () => {
    const s = await setup(conversationRow({ replies_left: 0 }));
    await writeMessage(s, 'Otra cosa');
    await s.result(GET, conversationRow({ replies_left: 3 }), {}, 2);
    expect(s.wrapper.findComponent(SupportChat).props('canSend')).toBe(true);
    await click(s.inDoc('support-chat-send'));
    await settle();
    expect(posted(s, SEND).map((call) => call.body)).toEqual([expect.objectContaining({ text: 'Otra cosa' })]);
  });

  it('closes and reopens it with Open / Closed', async () => {
    const s = await setup();
    expect((s.inDoc('chat-team-status') as HTMLElement & { value?: string }).value).toBe('open');
    await ionValue(s.inDoc('chat-team-status'), 'closed');
    await settle();
    expect(posted(s, STATUS).map((call) => call.body)).toEqual([{ conversation_id: CONVERSATION, status: 'closed' }]);
  });

  it('a status that cannot change says why inside it', async () => {
    const s = await setup();
    s.answerBy({ [STATUS]: [503, { error: { code: 'internal_error', message: 'The chat is not reachable.' } }] });
    await ionValue(s.inDoc('chat-team-status'), 'closed');
    await settle();
    expect(s.text('chat-team-status-error')).toBe('The chat is not reachable.');
    expect((s.inDoc('chat-team-status') as HTMLElement & { value?: string }).value).toBe('open');
  });

  it('says «Blocked» beside the email of a blocked visitor (CHAT-F22)', async () => {
    expect((await setup(conversationRow({ blocked: true }))).text('chat-team-blocked')).toBe('Blocked');
    expect((await setup()).find('chat-team-blocked').exists()).toBe(false);
  });

  it('blocks the visitor from its «⋮» once the person says yes, and unblocks a blocked one at once', async () => {
    confirmSpy.mockReset().mockResolvedValue(true);
    const s = await setup();
    await pick(s, 'chat-team-block');
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(posted(s, BLOCK).map((call) => call.body)).toEqual([{ conversation_id: CONVERSATION }]);
    await s.result(GET, conversationRow({ blocked: true }), {}, 2);
    expect(s.text('chat-team-blocked')).toBe('Blocked');
    await pick(s, 'chat-team-unblock');
    expect(posted(s, UNBLOCK).map((call) => call.body)).toEqual([{ conversation_id: CONVERSATION }]);
    expect(confirmSpy).toHaveBeenCalledTimes(1);
  });

  it('a block that cannot be done says why inside it', async () => {
    confirmSpy.mockReset().mockResolvedValue(true);
    const s = await setup();
    s.answerBy({ [BLOCK]: [503, { error: { code: 'internal_error', message: 'The chat is not reachable.' } }] });
    await pick(s, 'chat-team-block');
    expect(s.text('chat-team-block-error')).toBe('The chat is not reachable.');
  });

  it('a conversation that no longer exists says so instead of its thread', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(GET), 'chat.conversation_not_found'));
    await settle();
    expect(s.text('chat-team-gone')).toBe('msg chat.conversation_not_found');
    expect(s.wrapper.findComponent(SupportChat).exists()).toBe(false);
  });

  it('puts what its window gives at the start of its head (the topbar’s «Back»), also once the conversation is gone', async () => {
    const Host = defineComponent(() => () =>
      h(TeamConversation, { conversationId: CONVERSATION, unsent: useUnsentWriting(chatWriting) }, { lead: () => h('button', { 'data-testid': 'lead' }, 'Back') }),
    );
    const s = await mountTeam(Host);
    await s.live();
    await s.result(GET, conversationRow());
    const head = () => s.find('chat-team-head');
    expect(head().find('[data-testid=lead]').exists()).toBe(true);
    expect(head().element.firstElementChild?.getAttribute('data-testid')).toBe('lead');
    s.net.lastStream().push(errorFrame(s.subId(GET), 'chat.conversation_not_found'));
    await settle();
    expect(s.find('chat-team-gone').exists()).toBe(true);
    expect(head().find('[data-testid=lead]').exists()).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await setup(conversationRow({ emails: false, replies_left: 2 }), { locale: 'es' });
    expect(s.text('chat-team-no-emails')).toBe('No recibe correos de esta conversación');
    expect((await setup(conversationRow({ blocked: true }), { locale: 'es' })).text('chat-team-blocked')).toBe('Bloqueado');
    expect(s.text('chat-team-replies-left')).toBe('El equipo puede mandar 2 mensajes más hasta que el cliente conteste.');
    // Ionic's segment hosts answer no textContent in happy-dom: their words are read from their markup.
    expect(s.find('chat-team-status').element.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).toBe('Abierta Cerrada');
    const none = await setup(conversationRow({ replies_left: 0 }), { locale: 'es' });
    expect(none.text('chat-team-no-replies-left')).toBe(
      'El equipo ha mandado 3 mensajes seguidos. Podrás escribir de nuevo cuando el cliente conteste.',
    );
  });

  it('every button that is only an icon says what it does', () => {
    expect(untitledIconButtons(source)).toEqual([]);
  });
});
