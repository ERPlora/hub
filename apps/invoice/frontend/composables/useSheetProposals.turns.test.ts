// What a conversation with a sheet open carries, turn by turn, through the assistant's own chat (INVOICE-F40): beside
// each message of the person, the sheet as it was when they sent it. What a turn proposes is heard from the tool's
// answer in it, never as something that was already there, and no answer kept in the conversation says what still waits.
import { type AssistantDeps, createAssistant, type PendingCall, type TurnBody, type TurnFrame, useAssistantPageTools } from '@erplora/ui/components';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { PAINTING, sheetProposals } from '../__tests__/proposals';
import type { SheetProposals } from './useSheetProposals';

const NOTE = 'No tips in the price.';
const PAINT = { rows: [{ description: 'Paint', price: 45 }] };
const TIPS = { rows: [{ kind: 'note', description: NOTE }] };
const ROW = 'row «Paint»';
const TIPS_NOTE = `note «${NOTE}»`;

beforeEach(() => sessionStorage.clear());

/** A sheet just opened, offering its tool to the chat. */
function openSheet() {
  const { proposals } = sheetProposals(ref(PAINTING.map((row) => ({ ...row }))));
  const page = mount(defineComponent({ setup: () => (useAssistantPageTools(() => [proposals.tool]), () => h('div')) }));
  return { proposals, close: () => page.unmount() };
}

/** The chat of a tab: `ask` sends a message, answered by proposing each of `proposing`, and gives what each round carried. */
function openChat(storage: AssistantDeps['storage'] = undefined) {
  const bodies: TurnBody[] = [];
  let script: TurnFrame[][] = [];
  const chat = createAssistant({
    storage,
    post: async (body, { onFrame }) => {
      bodies.push(JSON.parse(JSON.stringify(body)) as TurnBody);
      script.shift()?.forEach(onFrame);
    },
  });
  chat.forUser('ana');
  let calls = 0;
  const proposes = (args: unknown): TurnFrame[] => {
    const call: PendingCall = { call_id: `p${++calls}`, name: 'invoice_sheet_propose', arguments: JSON.stringify(args) };
    const tool_calls = [{ id: call.call_id, type: 'function' as const, function: { name: call.name, arguments: call.arguments } }];
    return [{ type: 'done', append: [{ role: 'assistant', content: '', tool_calls }], pending: [call], continuation: 'next' }];
  };
  async function ask(text: string, ...proposing: unknown[]) {
    const before = bodies.length;
    script = [...proposing.map(proposes), [{ type: 'done', append: [{ role: 'assistant', content: 'Done.' }], pending: [], continuation: null }]];
    await chat.ask(text);
    return bodies.slice(before);
  }
  return { chat, ask };
}

/** What each round heard of the sheet: what waits, what was accepted and what was undone. */
const heard = (rounds: TurnBody[]) =>
  rounds.map((body) => {
    const now = body.page_now?.invoice_sheet_propose as Record<string, unknown>;
    return [now.waiting_to_be_accepted, now.accepted_by_the_person, now.undone_by_the_person];
  });
const idOf = (proposals: SheetProposals, name: string) => proposals.rows.value.find((row) => proposals.nameOf(row) === name)!.id;

describe('a conversation with a sheet open', () => {
  it('in the turn that proposes, every round hears the sheet as it was before: nothing it proposes was already there', async () => {
    openSheet();
    const { ask } = openChat();
    expect(heard(await ask('Add paint for €45.', PAINT))).toEqual([[[], [], []], [[], [], []]]);
  });

  it('after «Accept» and «Undo», the next message hears each, and that nothing waits', async () => {
    const { proposals } = openSheet();
    const { ask } = openChat();
    await ask('Add paint for €45.', PAINT);
    proposals.accept(idOf(proposals, 'Paint'));
    expect(heard(await ask('Add a note.', TIPS))).toEqual([[[], [ROW], []], [[], [ROW], []]]);
    proposals.undo(idOf(proposals, NOTE));
    expect(heard(await ask('Is anything left to accept?'))).toEqual([[[], [ROW], [TIPS_NOTE]]]);
  });

  it('of several proposed at once, the next message hears the ones that still wait', async () => {
    const { proposals } = openSheet();
    const { ask } = openChat();
    const rounds = await ask('Add paint, gloss and a note.', PAINT, { rows: [{ description: 'Gloss', price: 10 }] }, TIPS);
    expect(heard(rounds)).toEqual(Array(4).fill([[], [], []]));
    proposals.accept(idOf(proposals, 'Paint'));
    expect(heard(await ask('What is left?'))).toEqual([[['row «Gloss»', TIPS_NOTE], [ROW], []]]);
  });

  it('after a reload, the conversation goes on and hears a sheet with nothing waiting', async () => {
    const first = openSheet();
    await openChat(sessionStorage).ask('Add paint for €45.', PAINT);
    first.close();
    openSheet();
    const { ask } = openChat(sessionStorage);
    const [body] = await ask('Is anything left to accept?');
    expect(body.messages.length).toBeGreaterThan(1);
    expect(heard([body])).toEqual([[[], [], []]]);
  });

  it('a new conversation hears the sheet too', async () => {
    const { proposals } = openSheet();
    const { chat, ask } = openChat();
    await ask('Add paint for €45.', PAINT);
    chat.newConversation();
    const [body] = await ask('Is anything left to accept?');
    expect(body.messages).toEqual([{ role: 'user', content: 'Is anything left to accept?' }]);
    expect(heard([body])).toEqual([[[ROW], [], []]]);
    expect(proposals.count.value).toBe(1);
  });

  it('nothing kept in the conversation says what waits, nor what the sheet said of itself', async () => {
    const { proposals } = openSheet();
    const { chat, ask } = openChat();
    await ask('Add a note.', TIPS);
    proposals.undo(idOf(proposals, NOTE));
    await ask('Is anything left to accept?');
    expect(JSON.stringify(chat.state.thread)).not.toMatch(/proposals_waiting|waiting_to_be_accepted|undone_by_the_person/);
  });
});
