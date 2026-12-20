import { IonButton } from '@ionic/vue';
import { describe, expect, it } from 'vitest';

import { ionValue, mountReports } from '../__tests__/mount-reports';
import NotebookComposer from './NotebookComposer.vue';

const SUGGESTIONS = ['How much did I sell this month?', 'At what times do I sell most?'];

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  return mountReports(NotebookComposer, {
    locale,
    props: { suggestions: SUGGESTIONS, empty: true, busy: false, ...props },
  });
}

type Mounted = Awaited<ReturnType<typeof setup>>;

/** The `IonButton` with `testid`: its props say whether it is off. */
const button = (m: Mounted, testid: string) =>
  m.wrapper.findAllComponents(IonButton).find((found) => found.attributes('data-testid') === testid);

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

  it('asks in a few words, so that its hint fits a 320 px phone beside «Send»', async () => {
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
});
