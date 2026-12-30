// flow: FLOW-F13 FLOW-F31
// «Try it» says the WhatsApp template a step would send by the text the customer would read, with its data in its
// blanks, never as the action keeps it («{"name":…,"language":…,"variables":[…]}», hub#3340), and what it says fits
// the screen: on a phone a long value (a link in the message) no longer widens the trial and cuts every step on the
// right. The owner of hub `a` has an approved template of erplora.com's state of the number (`pushChannel`) and an
// automation, started by hand, that sends it; in Spanish, at the three sizes. Its automations, the template and the
// number's state go however it ends, and `a`'s photo is put back.
import { expect, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { deleteFlowsNamed, expectInWords, manualFlow, withAppsOn } from './flow-helpers';
import { cleanUp, keepPhoto, pushChannel, restorePhoto, template } from './whatsapp-helpers';

const TAG = 'E2E Ftt';
const TEMPLATE = template('e2e_probar_cita', { variables: 2, body: 'Hola {{1}}, te esperamos el {{2}} en el salón de la calle Mayor.' });
const NOTIFY = {
  id: 's1',
  kind: 'command',
  operation: 'whatsapp_inbox.message.notify',
  params: {
    phone: '+34699001234',
    text: 'Confirma tu cita: https://salon.example.com/citas/confirmar/2f6c1d0a9b8e4f7aa1c3d5e7f9b1c3d5e7f9a1b3',
    template: { name: TEMPLATE.name, language: 'es', variables: ['Ana', 'viernes'] },
  },
};

test.beforeAll(() => {
  keepPhoto();
  deleteFlowsNamed(TAG);
  cleanUp();
  pushChannel({ status: 'connected', templates: [TEMPLATE] });
});
test.afterAll(() => {
  deleteFlowsNamed(TAG);
  cleanUp();
  restorePhoto();
});

for (const size of THREE_SIZES) {
  test(`FLOW-F13: «Try it» says a template by the text the customer would read, at ${size.label}`, async ({ browser }) => {
    await withAppsOn({ browser, viewport: size, apps: ['whatsapp_inbox'], spanish: true }, async (page, context) => {
      const id = await manualFlow(context, `${TAG} ${size.label} ${Date.now().toString(36)}`, [NOTIFY], []);
      await openWhenFree(page, `${A}/flow/automations/${id}?tab=test`);
      const step = shown(page).locator('[data-testid=flow-test-step-s1]');
      const sent = step.locator('.flow-test__value').filter({ has: page.locator('.flow-test__key', { hasText: /^Plantilla$/ }) });
      await expect(sent.locator(':scope > :nth-child(2)')).toHaveText('Hola Ana, te esperamos el viernes en el salón de la calle Mayor.');
      await expect(step).not.toContainText('{');
      await expectInWords(page, context);
      expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
      await capture(page, `FLOW-F13-try-it-template-${size.label}`);
      await saveSessionForTheSweep(context);
    });
  });
}
