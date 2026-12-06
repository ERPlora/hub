// SERVICE-F37: «Processing time (min)» splits the duration: while the product acts the professional is free for another
// appointment. «Finishing time (min)» shows only with a processing time; the application is what the two leave.
import { describe, expect, it } from 'vitest';

import { click, ionValue, settle } from '../__tests__/mount-service';
import { CUT, SETTINGS, setup } from '../__tests__/service-form';

const COLOUR = { ...CUT, name: 'Colour', duration_minutes: 60, processing_minutes: 30, finishing_minutes: 15 };

describe('ServiceFormModal: Processing time (min)', () => {
  it('a new service has none until it is typed; then «Finishing time (min)» appears and both are sent', async () => {
    const s = await setup();
    await s.result('service.settings.get', SETTINGS);
    expect([s.field('processing').label, s.field('processing').helperText, s.field('processing').value]).toEqual([
      'Processing time (min)',
      'While the product acts the professional is free for another appointment. Empty: none.',
      '',
    ]);
    expect(s.field('finishing')).toBeNull();
    s.answer(201, COLOUR);
    await ionValue(s.field('name'), 'Colour', 'ionInput');
    await ionValue(s.field('price'), '45', 'ionInput');
    await ionValue(s.field('duration'), '60', 'ionInput');
    await ionValue(s.field('processing'), '30', 'ionInput');
    expect([s.field('finishing').label, s.field('finishing').helperText]).toEqual([
      'Finishing time (min)',
      'What is left after processing. The application is the rest of the duration.',
    ]);
    await ionValue(s.field('finishing'), '15', 'ionInput');
    await click(s.save());
    expect(s.sent()[0].body).toMatchObject({ name: 'Colour', duration_minutes: 60, processing_minutes: 30, finishing_minutes: 15 });
  });

  it('a new service without a processing time sends neither', async () => {
    const s = await setup();
    await s.result('service.settings.get', SETTINGS);
    s.answer(201, CUT);
    await ionValue(s.field('name'), 'Cut', 'ionInput');
    await ionValue(s.field('price'), '20', 'ionInput');
    await click(s.save());
    expect(Object.keys(s.sent()[0].body as object)).not.toContain('processing_minutes');
    expect(Object.keys(s.sent()[0].body as object)).not.toContain('finishing_minutes');
  });

  it('editing shows the service’s, sends only what changed, and emptying it takes it away', async () => {
    const s = await setup(COLOUR);
    expect([s.field('processing').value, s.field('finishing').value]).toEqual(['30', '15']);
    s.answer(200, COLOUR);
    await ionValue(s.field('finishing'), '10', 'ionInput');
    await click(s.save());
    expect(s.sent()[0].body).toEqual({ id: 's1', finishing_minutes: 10 });
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await settle();
    s.answer(200, CUT);
    await ionValue(s.field('processing'), '', 'ionInput');
    expect(s.field('finishing')).toBeNull();
    await click(s.save());
    expect(s.sent()[1].body).toEqual({ id: 's1', processing_minutes: 0 });
  });

  it('a refusal of the server goes under the processing time', async () => {
    const s = await setup(COLOUR);
    const message = 'The processing and finishing time must leave at least one minute of application within the duration.';
    s.answer(422, { error: { code: 'service.phases_too_long', message, fields: { processing_minutes: message } } });
    await ionValue(s.field('duration'), '45', 'ionInput');
    await click(s.save());
    expect(s.field('processing').errorText).toBe(message);
  });

  it('speaks Spanish', async () => {
    const s = await setup(COLOUR, 'es');
    expect([s.field('processing').label, s.field('processing').helperText, s.field('finishing').label, s.field('finishing').helperText]).toEqual([
      'Exposición (min)',
      'Mientras actúa el producto, la profesional queda libre para otra cita. Vacío: sin exposición.',
      'Acabado (min)',
      'Lo que queda tras la exposición. La aplicación es el resto de la duración.',
    ]);
  });
});
