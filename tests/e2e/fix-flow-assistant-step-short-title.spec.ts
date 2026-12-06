// flow: FLOW-F37 FLOW-F11
// hub#2850: closed, an «Ask the assistant» step carried all it asks as its title, in bold. What a WhatsApp reply that
// books appointments asks runs to several paragraphs, and the step took more than three screens on a phone. Closed, it
// is named by its kind with the start of what it asks beneath, two lines at most, so the step after it is on the first
// screen; open, its form has the whole of it. In English and in Spanish, at the three sizes.
import { expect, test } from '@playwright/test';

import { deleteFlowsNamed, manualFlow, onAutomations } from './flow-helpers';
import { capture } from './captures';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';
import { VIEWPORTS } from './schedule-helpers';

const TAG = 'E2E FlowShortTitle';
const PARAGRAPH =
  'A customer wrote to the salon on WhatsApp asking for an appointment. Look up the free slots of the next days for the ' +
  'service they name, offer two of them in their language and, once they choose one, book it under their name.';
const PROMPT = [PARAGRAPH, PARAGRAPH, PARAGRAPH, PARAGRAPH].join('\n\n');
const STEPS = [
  { id: 's1', kind: 'assistant', prompt: PROMPT, tools: [], mode: 'ask', max_rounds: 6 },
  { id: 's2', kind: 'command', operation: 'task.task.create', params: { title: '{{steps.s1.text}}' } },
];
const LANGUAGES = [
  { code: 'en', kind: 'Ask the assistant' },
  { code: 'es', kind: 'Pedírselo al asistente' },
];

test.afterAll(() => deleteFlowsNamed(TAG));

for (const language of LANGUAGES) {
  for (const viewport of VIEWPORTS) {
    test(`FLOW-F37: closed, «Ask the assistant» says its kind and two lines of what it asks, in ${language.code} at ${viewport.label}`, async ({ browser }) => {
      await onAutomations(browser, viewport, TAG, async ({ context, page, name }) => {
        const id = await manualFlow(context, name, STEPS, ['task.task.create']);
        await context.addCookies([{ name: 'django_language', value: language.code, domain: new URL(A).hostname, path: '/' }]);
        await page.goto(`${A}/flow/automations/${id}`);
        const editor = shown(page);
        const closed = editor.locator('[data-testid=flow-step-open-s1]');
        await expect(closed.locator('.flow-card__title')).toHaveText(language.kind);
        const excerpt = closed.locator('[data-testid=flow-step-prompt]');
        await expect(excerpt).toContainText(PARAGRAPH.slice(0, 40));
        const cut = await excerpt.evaluate((el) => ({
          lines: el.clientHeight / parseFloat(getComputedStyle(el).lineHeight),
          hidden: el.scrollHeight > el.clientHeight,
        }));
        expect(cut.lines, 'two lines at most').toBeLessThanOrEqual(2.05);
        expect(cut.hidden, 'the rest is cut, not painted').toBe(true);
        await expect(editor.locator('[data-testid=flow-step-open-s2]')).toBeInViewport();
        expect(await horizontalOverflow(page), `no sideways scroll at ${viewport.label}`).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-F37-closed-assistant-${language.code}-${viewport.label}`);

        await closed.click();
        await expect(closed).toHaveText(language.kind);
        expect(await editor.locator('[data-testid=flow-assistant-prompt-s1-text-0]').inputValue()).toContain(PARAGRAPH);
      });
    });
  }
}
