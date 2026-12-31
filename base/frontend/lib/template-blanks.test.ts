// A WhatsApp template's text with its data in its blanks: what the customer reads, in the inbox when it is sent and in
// «Try it» of Automations when an automation would send it.
import { describe, expect, it } from 'vitest';

import { renderTemplate } from './template-blanks';

describe('renderTemplate', () => {
  it('puts each variable in its {{n}} and leaves the empty ones visible', () => {
    expect(renderTemplate('Hola {{1}}, te esperamos el {{2}}.', ['Ana', 'viernes'])).toBe('Hola Ana, te esperamos el viernes.');
    expect(renderTemplate('Hola {{1}}, te esperamos el {{2}}.', ['Ana'])).toBe('Hola Ana, te esperamos el {{2}}.');
    expect(renderTemplate('Hola {{ 1 }}', ['Ana'])).toBe('Hola Ana');
  });
});
