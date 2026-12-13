// Every number a step's form asks for («Wait», «Seconds to wait», «How long to wait for the answer», «Turns at most»)
// is kept as it is typed, also out of its range or with a comma: the server refuses it next to its field and nothing
// is saved. So a field never shows a number other than the one the automation keeps, which is what it shows once
// opened again (hub#3442: a 0 was dropped and «Saved.» kept the wait of before, a 9999 became 720; hub#3474: «2,5»
// became 25 hours). This walks every kind of step and every figure field it draws, a text field with the number or
// the decimal keyboard and never a number field, so a field added later is held to the same.
import { describe, expect, it } from 'vitest';

import { addStep, emptyDocument } from '../lib/document';
import type { CatalogOut } from '../operations/catalog';
import type { Step, StepKind } from '../operations/document';
import { ionValue, mountFlow } from '../__tests__/mount-flow';
import StepNode from './StepNode.vue';

const CATALOG = { events: [], actions: [] } as unknown as CatalogOut;
/** Every kind of step: one added later does not compile until it is listed here, so its form is walked too. */
const EVERY_KIND: Record<StepKind, true> = { command: true, query: true, condition: true, delay: true, http: true, ask: true, assistant: true };
const KINDS = Object.keys(EVERY_KIND) as StepKind[];
/** The kinds whose form asks for a number: the walk below must find their fields, or it proves nothing. */
const WITH_NUMBERS: readonly StepKind[] = ['delay', 'http', 'ask', 'assistant'];
/** Below the least, negative, above the most, above it again (a field already at its most must not stay put), and
 *  with the comma of Spanish. */
const TYPED = ['0', '-2', '100000', '200000', '1,5'];

type NumberField = Element & { type?: string; inputmode?: string; value?: unknown };

/** A figure as a number, whatever its decimal mark. */
const figure = (value: unknown): number => Number(String(value).replace(',', '.'));

async function opened(step: Step) {
  const m = await mountFlow(StepNode, {
    props: { step, index: 0, steps: [step], catalog: CATALOG, open: true, errors: {}, choices: [], pick: async () => null },
  });
  // Vue hands `type` and `inputmode` to Ionic's field as properties, not as attributes a selector could match.
  const fields = () =>
    m.wrapper
      .findAll('ion-input')
      .map((field) => field.element as unknown as NumberField)
      .filter((field) => field.type === 'number' || field.inputmode === 'numeric' || field.inputmode === 'decimal');
  return { ...m, fields };
}

/** What `step`'s field number `at` shows once the step is opened again, as after a reload. */
async function shownAfresh(step: Step, at: number): Promise<number> {
  const again = await opened(step);
  return figure(again.fields()[at].value);
}

describe('a step keeps the number its field shows (hub#3442)', () => {
  it.each(WITH_NUMBERS)('the form of «%s» has a figure field to walk, a text field and never a number field', async (kind) => {
    const { fields } = await opened(addStep(emptyDocument(), kind).steps[0]);
    expect(fields().length).toBeGreaterThan(0);
    expect(fields().map((field) => field.type)).toEqual(fields().map(() => 'text'));
  });

  it.each(KINDS)('every number field of «%s» keeps what is typed, in range or not', async (kind) => {
    let kept = addStep(emptyDocument(), kind).steps[0];
    const s = await opened(kept);
    for (let at = 0; at < s.fields().length; at += 1) {
      for (const typed of TYPED) {
        await ionValue(s.fields()[at], typed, 'ionInput');
        kept = (s.wrapper.emitted('update:step')?.at(-1)?.[0] as Step | undefined) ?? kept;
        await s.wrapper.setProps({ step: kept, steps: [kept] });
        expect({ kind, at, typed, shown: figure(s.fields()[at].value) }).toEqual({ kind, at, typed, shown: figure(typed) });
        expect({ kind, at, typed, kept: await shownAfresh(kept, at) }).toEqual({ kind, at, typed, kept: figure(typed) });
      }
    }
  });
});
