// The steps on a WiFi printer's button that make it give out its own network (PRINTING-F27), in their order: told
// when the tablet could not reach the printer and when the photo of its sheet says it is looking for a WiFi.
import { describe, expect, it } from 'vitest';

import { mountPrinting } from '../__tests__/mount-printing';
import PrinterButtonSteps from './PrinterButtonSteps.vue';

const stepsOf = async (locale: 'en' | 'es') => {
  const m = await mountPrinting(PrinterButtonSteps, { locale });
  expect(m.wrapper.find('.ep-prose > ol').exists()).toBe(true);
  return m.wrapper.findAll('ol > li').map((step) => step.text());
};

describe('PrinterButtonSteps', () => {
  it('numbers the five steps in the person’s language', async () => {
    expect(await stepsOf('es')).toEqual([
      'Apaga la impresora.',
      'Enciéndela con FEED pulsado y no lo sueltes: imprime una hoja larga y, justo después, un papel corto. Suéltalo cuando salga el corto.',
      'Pulsa FEED una vez y espera otro papel corto. Está en chino: no hace falta leerlo.',
      'Pulsa FEED una vez más.',
      'Cuando imprima la hoja, pulsa «Configurar» en la tableta.',
    ]);
    expect(await stepsOf('en')).toEqual([
      'Switch the printer off.',
      'Switch it on holding FEED down and keep holding: it prints a long sheet and, right after, a short paper. Let go when the short one comes out.',
      'Press FEED once and wait for another short paper. It is in Chinese: there is no need to read it.',
      'Press FEED once more.',
      'When it prints the sheet, tap “Set up” on the tablet.',
    ]);
  });
});
