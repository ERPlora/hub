import { type Assistant, createAssistant, installAssistant } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FakeRecognition, microphone } from '../../../../packages/ui/src/components/Assistant/__tests__/speech';
import { flush, ionValue, mountReports } from '../__tests__/mount-reports';
import NotebookComposer from './NotebookComposer.vue';

const SUGGESTIONS = ['How much did I sell this month?', 'At what times do I sell most?'];

let assistant: Assistant;

beforeEach(() => {
  FakeRecognition.created = 0;
  const storage = (): Storage => window.sessionStorage;
  assistant = createAssistant({ storage: storage(), openStorage: storage(), post: async () => undefined });
  assistant.forUser('u1');
  installAssistant(assistant);
});

afterEach(() => {
  installAssistant(undefined);
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  return mountReports(NotebookComposer, {
    locale,
    props: { suggestions: SUGGESTIONS, empty: true, busy: false, voice: microphone(), ...props },
  });
}

type Mounted = Awaited<ReturnType<typeof setup>>;

async function tapMic(m: Mounted) {
  await m.find('notebook-mic').trigger('click');
  for (let i = 0; i < 4; i += 1) await flush();
}

async function settle() {
  for (let i = 0; i < 6; i += 1) await flush();
}

/** The `IonButton` with `testid`: its props say whether it is off. */
const button = (m: Mounted, testid: string) =>
  m.wrapper.findAllComponents(IonButton).find((found) => found.attributes('data-testid') === testid);

const questionOf = (m: Mounted) => (m.find('notebook-question').element as HTMLInputElement & { value: string }).value;

describe('NotebookComposer', () => {
  it('offers suggested questions when the notebook is empty', async () => {
    const m = await setup();
    await m.wrapper.get('[data-testid="notebook-suggestion-0"]').trigger('click');
    expect(m.wrapper.emitted('ask')).toEqual([[SUGGESTIONS[0]]]);
  });

  it('asks the written question', async () => {
    const m = await setup();
    await ionValue(m.find('notebook-question').element, 'Sales by hour', 'ionInput');
    await m.wrapper.get('[data-testid="notebook-ask"]').trigger('click');
    expect(m.wrapper.emitted('ask')).toEqual([['Sales by hour']]);
  });

  it('does not send empty questions or another turn while busy', async () => {
    const m = await setup({ busy: true });
    const send = m.wrapper.get('[data-testid="notebook-ask"]');
    expect(send.attributes('aria-label')).toBe('Ask');
    expect(send.attributes('title')).toBe('Ask');
    expect(button(m, 'notebook-ask')?.props('disabled')).toBe(true);
    await send.trigger('click');
    expect(m.wrapper.emitted('ask')).toBeUndefined();
  });

  it('asks in a few words, so that its hint fits a 320 px phone beside the microphone and «Send»', async () => {
    const m = await setup();
    const question = m.find('notebook-question');
    const hint = (question.element as HTMLElement & { placeholder?: string }).placeholder;
    expect([question.attributes('aria-label'), hint]).toEqual(['What should I show?', 'What should I show?']);
  });

  it('speaks Spanish', async () => {
    const m = await setup({}, 'es');
    expect(m.find('notebook-question').attributes('aria-label')).toBe('¿Qué quieres ver?');
    expect(m.find('notebook-ask').attributes('aria-label')).toBe('Pedir');
  });

  it('the box has the assistant\'s microphone: its icon alone, named for what a tap does', async () => {
    const m = await setup();
    const mic = m.find('notebook-mic');
    expect([mic.attributes('aria-label'), mic.attributes('title'), mic.text()]).toEqual([
      'Dictate by voice',
      'Dictate by voice',
      '',
    ]);
    const es = await setup({}, 'es');
    expect(es.find('notebook-mic').attributes('aria-label')).toBe('Dictar por voz');
  });

  it('what is dictated lands in the box after what was written, and nothing is asked by itself', async () => {
    const m = await setup();
    await ionValue(m.find('notebook-question').element, 'Sales', 'ionInput');
    await tapMic(m);
    FakeRecognition.last.listen();
    await settle();
    expect(m.find('notebook-mic').attributes('aria-label')).toBe('Stop recording');
    FakeRecognition.last.hear('by hour');
    await tapMic(m);
    FakeRecognition.last.end();
    await settle();
    expect(questionOf(m)).toBe('Sales by hour');
    expect(m.wrapper.emitted('ask')).toBeUndefined();
    expect([assistant.state.draft, assistant.state.open]).toEqual(['', false]);
    await m.wrapper.get('[data-testid="notebook-ask"]').trigger('click');
    expect(m.wrapper.emitted('ask')).toEqual([['Sales by hour']]);
  });

  it('a refused microphone is said in a line above the box until the next tap', async () => {
    const m = await setup();
    await tapMic(m);
    FakeRecognition.last.fail('not-allowed');
    FakeRecognition.last.end();
    await settle();
    expect(m.find('notebook-voice-problem').text()).toBe(
      'Microphone access is blocked. Allow it in your browser to dictate.',
    );
    await tapMic(m);
    expect(m.wrapper.find('[data-testid="notebook-voice-problem"]').exists()).toBe(false);
  });

  it('offline a tap says that dictating needs the internet', async () => {
    const m = await setup({}, 'es');
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await tapMic(m);
    expect(m.find('notebook-voice-problem').text()).toBe('Sin conexión: para dictar hace falta internet.');
    expect(FakeRecognition.created).toBe(0);
  });

  it('no microphone where the browser cannot recognise speech', async () => {
    const m = await setup({ voice: {} });
    expect(m.wrapper.find('[data-testid="notebook-mic"]').exists()).toBe(false);
  });

  it('no dictation while the notebook is busy', async () => {
    const m = await setup({ busy: true });
    expect(button(m, 'notebook-mic')?.props('disabled')).toBe(true);
  });
});
