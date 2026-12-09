import { forgetAssistant, installAssistant, useAssistant } from '@erplora/ui/components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { business } from '../../../../base/frontend/__tests__/business';
import { memoryStorage } from '../../../../base/frontend/__tests__/mount-base';
import { flush, ionValue, mountReports } from '../__tests__/mount-reports';
import { report } from '../__tests__/fixtures';
import NotebookPage from './NotebookPage.vue';

/** The Hub's answer to a turn of the assistant: `text`, said at once. */
function said(text: string): Response {
  const frames = [
    { type: 'text', text },
    { type: 'done', append: [{ role: 'assistant', content: text }], pending: [], continuation: null },
  ];
  return new Response(frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join(''), {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

const SAVED = report('r1');
const NEW = { ...report('r2'), title: '', saved: false, blocks: [] };

async function openNotebook(opened: typeof SAVED) {
  const m = await mountReports(NotebookPage, {
    props: { id: opened.id },
    stubs: { IonLabel: { template: '<span><slot /></span>' } },
    answers: {
      '/api/reports/reports/detail': [200, opened],
      '/api/reports/blocks/recalculate': [200, opened.blocks[0] ?? {}],
      '/api/reports/tools': [200, { tools: [] }],
    },
  });
  await m.result(await m.live(), 'base.business.get', business());
  await flush();
  return m;
}

type Notebook = Awaited<ReturnType<typeof openNotebook>>;

async function ask(m: Notebook, text: string): Promise<void> {
  await ionValue(m.find('notebook-question').element, text, 'ionInput');
  await m.wrapper.get('[data-testid="notebook-ask"]').trigger('click');
  await vi.waitFor(() => expect(m.wrapper.findAll('.notebook__bubble.is-assistant').length).toBeGreaterThan(0));
}

const conversation = (m: Notebook) => m.wrapper.findAll('.notebook__bubble').map((bubble) => bubble.text());

let config: HTMLScriptElement;
/** The turns the page posted to the Hub: what the assistant heard each time. */
const turns = vi.fn(async (_url: string, init: RequestInit) => {
  const asked = JSON.parse(String(init.body)) as { messages: { content: string }[] };
  return said(`About «${asked.messages.at(-1)?.content}».`);
});

beforeEach(() => {
  config = document.createElement('script');
  config.id = 'spa-config';
  config.type = 'application/json';
  config.textContent = JSON.stringify({ csrfCookieName: 'csrftoken', liveUrl: '/api/live', apiBase: '/api', lang: 'en' });
  document.body.append(config);
  vi.stubGlobal('localStorage', memoryStorage());
  turns.mockClear();
  vi.stubGlobal('fetch', turns);
});

afterEach(() => {
  forgetAssistant();
  installAssistant(undefined);
  config.remove();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe('NotebookPage: each report has its own conversation', () => {
  it('what is asked in one notebook is not in another one, nor in the panel of the assistant', async () => {
    const first = await openNotebook(SAVED);
    await ask(first, 'How much did I sell this month?');
    expect(conversation(first)).toEqual(['How much did I sell this month?', 'About «How much did I sell this month?».']);
    first.wrapper.unmount();

    const second = await openNotebook(NEW);
    expect(conversation(second)).toEqual([]);
    expect(second.find('notebook-suggestion-0').text()).toBe('How much did I sell this month?');
    await ask(second, 'At what hours do I sell most?');
    expect(conversation(second)).toEqual(['At what hours do I sell most?', 'About «At what hours do I sell most?».']);
    second.wrapper.unmount();

    const again = await openNotebook(SAVED);
    expect(conversation(again)).toEqual(['How much did I sell this month?', 'About «How much did I sell this month?».']);
    expect(useAssistant().state.thread.bubbles).toEqual([]);
  });

  it('the question of a notebook reaches the assistant without what was said in another one', async () => {
    const first = await openNotebook(SAVED);
    await ask(first, 'How much did I sell this month?');
    first.wrapper.unmount();
    const second = await openNotebook(NEW);
    await ask(second, 'At what hours do I sell most?');
    const sent = turns.mock.calls.map(([, init]) => JSON.parse(String(init.body)) as { messages: { content: string }[] });
    expect(sent.at(-1)?.messages).toEqual([{ role: 'user', content: 'At what hours do I sell most?' }]);
  });
});
