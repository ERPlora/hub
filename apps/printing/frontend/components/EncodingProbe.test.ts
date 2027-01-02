// The lettered test of a printer (PRINTING-F05): «Print the lettered test» queues it, says so and asks «Which line shows
// € correctly?» with one answer per line the server printed, in its order, and «None of them». A line chosen leaves the
// printer in text with that line's character set and table and says so; «None of them» leaves it printing as an image
// and says so too. A failure is said beside the button, with the server's reason.
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { click, mountPrinting, settle, words } from '../__tests__/mount-printing';
import { printer } from '../__tests__/printers';
import type { EncodingCandidateOut } from '../../../../frontend/generated/operation-types/printing';
import EncodingProbe from './EncodingProbe.vue';

const TILL = printer('p1');

const LINES: EncodingCandidateOut[] = [
  { label: 'A', encoding: 'cp858', code_table: 19 },
  { label: 'B', encoding: 'cp1252', code_table: 16 },
  { label: 'C', encoding: 'cp858', code_table: 53 },
  { label: 'D', encoding: 'cp1252', code_table: 71 },
  { label: 'E', encoding: 'utf8', code_table: null },
];
const queued = (lines: EncodingCandidateOut[] = LINES) => ({ id: 'j1', kind: 'test_page', waits_for_device: false, encoding_probe: lines });

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountPrinting(EncodingProbe, { props: { printer: TILL }, locale });
  const run = () => click(m.find('printing-probe-run').element);
  const lines = () => m.wrapper.findAll('[data-testid^="printing-probe-line-"]').map((line) => line.text());
  const disabled = (testid: string) => !!(m.find(testid).element as HTMLElement & { disabled?: boolean }).disabled;
  return { ...m, run, lines, disabled };
}

describe('EncodingProbe', () => {
  it('prints the lettered test, says so and asks which line shows € right, one answer per line in its order', async () => {
    const s = await setup();
    expect(s.find('printing-probe-run').text()).toBe('Print the lettered test');
    expect(s.find('printing-probe-question').exists()).toBe(false);
    s.answer(201, queued([LINES[2], LINES[0], LINES[4]]));
    await s.run();
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/printing/printers/test', query: {}, body: { printer_id: 'p1', encoding_probe: true } },
    ]);
    expect(toastSuccess).toHaveBeenCalledWith('Lettered test sent to the queue of Till: look at the paper.');
    expect(words(s.find('printing-probe-question').element)).toBe(
      'Which line shows € correctly? Line C Line A Line E None of them Leaves it printing as an image.',
    );
    expect(s.lines()).toEqual(['Line C', 'Line A', 'Line E']);
    // One group named by the question, for a screen reader, with nothing chosen yet.
    expect(s.find('printing-probe-question').find('[role="group"]').attributes('aria-label')).toBe('Which line shows € correctly?');
    expect(s.wrapper.findAll('[data-testid^="printing-probe-"][aria-pressed="true"]')).toHaveLength(0);
  });

  it('a line chosen leaves the printer in text with that line’s character set and table, and says so', async () => {
    const s = await setup();
    s.answer(201, queued());
    await s.run();
    const saved = { ...TILL, print_mode: 'text', encoding: 'cp1252', code_table: 16 };
    s.answer(200, saved);
    await click(s.find('printing-probe-line-B').element);
    expect(s.sent()[1]).toEqual({
      method: 'POST',
      path: '/api/printing/printers/update',
      query: {},
      body: { printer_id: 'p1', print_mode: 'text', encoding: 'cp1252', code_table: 16 },
    });
    expect(toastSuccess).toHaveBeenLastCalledWith('The printer prints as text with line B.');
    expect(s.wrapper.emitted('chosen')).toEqual([[saved]]);
    expect(s.find('printing-probe-question').exists()).toBe(false);
  });

  it('a line with no table sends none', async () => {
    const s = await setup();
    s.answer(201, queued());
    await s.run();
    s.answer(200, { ...TILL, print_mode: 'text', encoding: 'utf8', code_table: null });
    await click(s.find('printing-probe-line-E').element);
    expect(s.sent()[1].body).toEqual({ printer_id: 'p1', print_mode: 'text', encoding: 'utf8', code_table: null });
  });

  it('«None of them» puts a printer that printed as text back to printing as an image, and says so', async () => {
    const s = await setup();
    s.answer(201, queued());
    await s.run();
    const saved = { ...TILL, print_mode: 'graphic' };
    s.answer(200, saved);
    await click(s.find('printing-probe-none').element);
    expect(s.sent()[1]).toEqual({
      method: 'POST',
      path: '/api/printing/printers/update',
      query: {},
      body: { printer_id: 'p1', print_mode: 'graphic' },
    });
    expect(toastSuccess).toHaveBeenLastCalledWith('The printer prints as an image.');
    expect(s.wrapper.emitted('chosen')).toEqual([[saved]]);
    expect(s.find('printing-probe-question').exists()).toBe(false);
  });

  it('while «None of them» is saved no other answer is taken', async () => {
    const s = await setup();
    s.answer(201, queued());
    await s.run();
    let release: (response: Response) => void = () => undefined;
    s.net.onApi(() => new Promise<Response>((resolve) => (release = resolve)));
    await click(s.find('printing-probe-none').element);
    expect(s.find('printing-probe-none').attributes('aria-pressed')).toBe('true');
    expect(['printing-probe-line-A', 'printing-probe-none'].map(s.disabled)).toEqual([true, true]);
    await click(s.find('printing-probe-line-A').element);
    expect(s.sent()).toHaveLength(2);
    release(Response.json({ ...TILL, print_mode: 'graphic' }));
  });

  it('a refused test is said beside the button, with the server’s reason, and asks nothing', async () => {
    const s = await setup();
    const reason = 'That printer is inactive: activate it to test it.';
    s.answer(409, { error: { code: 'printing.printer_inactive', message: reason } });
    await s.run();
    expect(words(s.find('printing-probe-error').element)).toBe(`Could not print the lettered test. ${reason}`);
    expect(s.find('printing-probe-question').exists()).toBe(false);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
    // Printed again, the notice goes.
    s.answer(201, queued());
    await s.run();
    expect(s.find('printing-probe-error').exists()).toBe(false);
  });

  it('a failure the server did not word says only that it could not print', async () => {
    const s = await setup();
    s.answer(500, { error: { code: 'internal_error', message: 'Traceback' } });
    await s.run();
    expect(words(s.find('printing-probe-error').element)).toBe('Could not print the lettered test.');
  });

  it.each(['printing-probe-line-A', 'printing-probe-none'])('an answer (%s) that cannot be saved keeps the question, says why and changes nothing', async (answer) => {
    const s = await setup();
    s.answer(201, queued());
    await s.run();
    const reason = 'No printer with that name or id.';
    s.answer(404, { error: { code: 'printing.printer_not_found', message: reason } });
    await click(s.find(answer).element);
    expect(words(s.find('printing-probe-error').element)).toBe(`Could not save the printer. ${reason}`);
    expect(s.lines()).toEqual(['Line A', 'Line B', 'Line C', 'Line D', 'Line E']);
    expect(s.wrapper.emitted('chosen')).toBeUndefined();
    expect(toastSuccess).toHaveBeenCalledTimes(1);
  });

  it('while the test is on its way its button waits, and while a line is saved no other answer is taken', async () => {
    const s = await setup();
    let release: (response: Response) => void = () => undefined;
    s.net.onApi(() => new Promise<Response>((resolve) => (release = resolve)));
    await s.run();
    expect(s.disabled('printing-probe-run')).toBe(true);
    await s.run();
    expect(s.sent()).toHaveLength(1);
    release(Response.json(queued(), { status: 201 }));
    await settle();
    expect(s.disabled('printing-probe-run')).toBe(false);

    await click(s.find('printing-probe-line-A').element);
    expect(['printing-probe-line-B', 'printing-probe-none'].map(s.disabled)).toEqual([true, true]);
    expect(s.find('printing-probe-line-A').attributes('aria-pressed')).toBe('true');
    await click(s.find('printing-probe-line-B').element);
    expect(s.sent()).toHaveLength(2);
    release(Response.json({ ...TILL, print_mode: 'text', encoding: 'cp858', code_table: 19 }));
  });

  it('asks in Spanish', async () => {
    const s = await setup('es');
    s.answer(201, queued(LINES.slice(0, 2)));
    await s.run();
    expect(words(s.find('printing-probe-question').element)).toBe(
      '¿Qué línea muestra bien el €? Línea A Línea B Ninguna La deja imprimiendo como imagen.',
    );
  });
});
