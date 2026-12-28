import { unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itKeepsWhatIsTypedWhileSaving } from '../../../../base/frontend/__tests__/typed-while-saving';
import { click, ionValue, mountFlow, settle } from '../__tests__/mount-flow';
import { SAVED_FLOW as FLOW } from '../__tests__/saved-flow';
import { emptyDocument, fromFlow } from '../lib/document';
import FlowEditor from './FlowEditor.vue';

const CATALOG = { events: [], actions: [], off_apps: [] };

async function setup(props: Record<string, unknown>) {
  const s = await mountFlow(FlowEditor, { props: { tab: 'steps', draft: null, ...props }, answers: { '/api/flow/catalog': [200, CATALOG] } });
  await settle();
  const name = () => s.find('flow-editor-name').element as HTMLElement & { value: string };
  const save = () => click(s.find('flow-editor-save').element);
  return { ...s, name, save };
}

describe('FlowEditor: what is typed while it saves', () => {
  itKeepsWhatIsTypedWhileSaving(async () => {
    const s = await setup({ flow: FLOW, initial: fromFlow(FLOW) });
    await ionValue(s.name(), 'Bigger sale', 'ionInput');
    const saved = { ...FLOW, name: 'Bigger sale', version: 2 };
    return {
      ...s,
      answer: saved,
      type: () => ionValue(s.name(), 'Bigger sale of the day', 'ionInput'),
      live: () => s.wrapper.setProps({ flow: saved }),
      shown: () => s.name().value,
      typed: 'Bigger sale of the day',
    };
  });

  it('a new automation hands what was typed meanwhile to the page it goes on in, and nothing when nothing was', async () => {
    for (const typed of [null, 'Big sale of the day']) {
      const s = await setup({ flow: null, initial: emptyDocument() });
      let answer!: (response: Response) => void;
      s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
      await ionValue(s.name(), 'Big sale', 'ionInput');
      await s.save();
      if (typed) await ionValue(s.name(), typed, 'ionInput');
      answer(Response.json(FLOW));
      await settle();
      const [flow, left] = s.wrapper.emitted('saved')![0] as [unknown, { written: () => { name: string } | null }];
      expect([flow, left.written()?.name ?? null]).toEqual([FLOW, typed]);
      // The address changes to the automation's own by itself: nothing is left behind to ask about.
      const page = s.wrapper.element.parentElement as Element;
      page.classList.add('ion-page');
      expect(unsavedOn(page)).toBe(false);
    }
  });

  it('Save waits for what each step takes: it is off while the catalog is on its way, so a figure is never saved unchecked', async () => {
    let answer!: (response: Response) => void;
    const s = await mountFlow(FlowEditor, {
      props: { tab: 'steps', draft: null, flow: FLOW, initial: fromFlow(FLOW) },
      answers: { '/api/flow/catalog': () => new Promise<Response>((resolve) => (answer = resolve)) },
    });
    await settle();
    const save = s.find('flow-editor-save').element as HTMLElement & { disabled?: boolean };
    expect(save.disabled).toBe(true);
    answer(Response.json(CATALOG));
    await settle();
    expect(save.disabled).toBe(false);
  });

  it('opened with what was typed while it was created, it shows it, unsaved', async () => {
    const flow = { ...FLOW, enabled: true };
    const s = await setup({ flow, initial: fromFlow(flow), written: { ...fromFlow(flow), name: 'Big sale of the day' } });
    const run = s.find('flow-editor-run').element as HTMLElement & { disabled?: boolean };
    expect([s.name().value, run.disabled]).toEqual(['Big sale of the day', true]);
  });
});
