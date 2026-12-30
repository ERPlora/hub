// ERPlora's own business has no plan (`hub-home.platform`): when its month of the assistant is spent, the panel says the
// numbers and that it has no plan, and neither offers «Upgrade plan» nor asks anybody to upgrade it. Any other business
// keeps the owner's «Upgrade plan» on the web and the note that asks the owner for whoever is not the owner; the owner
// where the plan is not sold (the installed app, or a till entered with a PIN, whose page gives no plan's address) is
// told only the numbers, never to ask the owner.
import { AssistantPanel, configureAssistant, createAssistant, installAssistant, type TurnFrame } from '@erplora/ui/components';
import { applySurface } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';

import { assistantPage } from '../__tests__/assistant-page';
import { EMPLOYEE, flush, memoryStorage, mountBase, OWNER } from '../__tests__/mount-base';
import { spaDocument } from '../__tests__/spa-document';
import { HUB_ASSISTANT, hubAssistant } from './assistant-hub';

const SPENT: TurnFrame = { type: 'error', code: 'assistant.quota_exceeded', used: 30, limit: 30, resets_at: null, demo: false } as TurnFrame;

/** The page of a business, ERPlora's own or not, with the Home's block the server embeds in it. */
function pageOf(home: Record<string, unknown>): Document {
  const doc = spaDocument('en');
  doc.body.insertAdjacentHTML('beforeend', `<script id="hub-home" type="application/json">${JSON.stringify(home)}</script>`);
  return doc;
}

/** The panel's failure after a question in a spent month, as `session` sees it in the business of `home`. */
async function spentAnswer(home: Record<string, unknown>, session = OWNER) {
  document.body.insertAdjacentHTML('beforeend', `<script id="hub-home" type="application/json">${JSON.stringify(home)}</script>`);
  configureAssistant(hubAssistant(pageOf(home), assistantPage()));
  const post = async (_body: unknown, options: { onFrame: (frame: TurnFrame) => void }) => options.onFrame(SPENT);
  const assistant = createAssistant({ post, storage: memoryStorage(), openStorage: memoryStorage() });
  installAssistant(assistant);
  const m = await mountBase(AssistantPanel, {
    session,
    stubs: { AssistantConfirm: true, AssistantReport: true },
    onApi: () => Response.json({ used: 3, limit: 30, resets_at: null, demo: false }),
  });
  assistant.setOpen(true);
  await assistant.ask('Hola');
  for (let i = 0; i < 3; i += 1) await flush();
  return m.wrapper.get('[data-testid="assistant-failure"]');
}

const ASK_OWNER = "Ask the business's owner to upgrade the plan.";

afterEach(() => {
  applySurface('web');
  installAssistant(undefined);
  configureAssistant(HUB_ASSISTANT);
  document.body.innerHTML = '';
});

describe("a spent month in ERPlora's own business, which has no plan", () => {
  it.each([
    ['the owner', OWNER],
    ['an employee', EMPLOYEE],
  ])('%s is told it has no plan, with no «Upgrade plan» and nobody to ask', async (_who, session) => {
    const failure = await spentAnswer({ platform: true, plan_url: '' }, session);

    expect(failure.text()).toContain("You have used all the assistant's messages of this month (30 of 30).");
    expect(failure.text()).toContain("This is ERPlora's own business: it has no plan.");
    expect(failure.text()).not.toContain('upgrade');
    expect(failure.find('[data-testid="assistant-upgrade"]').exists()).toBe(false);
  });

  it('the owner in the installed app is told it has no plan too', async () => {
    applySurface('mobile');
    const failure = await spentAnswer({ platform: true, plan_url: '' });

    expect(failure.get('[data-testid="assistant-spent-note"]').text()).toBe("This is ERPlora's own business: it has no plan.");
  });
});

describe('a spent month in any other business', () => {
  it('the owner is offered «Upgrade plan»', async () => {
    const failure = await spentAnswer({ platform: false, plan_url: 'https://erplora.com/plans?business=b1' });

    expect(failure.get('[data-testid="assistant-upgrade"]').attributes('href')).toBe('https://erplora.com/plans?business=b1');
  });

  it('an employee is told to ask the owner', async () => {
    const failure = await spentAnswer({ platform: false, plan_url: 'https://erplora.com/plans?business=b1' }, EMPLOYEE);

    expect(failure.text()).toContain(ASK_OWNER);
    expect(failure.find('[data-testid="assistant-upgrade"]').exists()).toBe(false);
  });

  it.each([
    ['in the installed app', 'mobile' as const, 'https://erplora.com/plans?business=b1'],
    ["on a till entered with a PIN, whose page gives no plan's address", 'web' as const, ''],
  ])('the owner %s is told the numbers, never to ask the owner', async (_where, surface, planUrl) => {
    applySurface(surface);
    const failure = await spentAnswer({ platform: false, plan_url: planUrl });

    expect(failure.get('p').text()).toBe("You have used all the assistant's messages of this month (30 of 30).");
    expect(failure.text()).not.toContain(ASK_OWNER);
    expect(failure.find('[data-testid="assistant-spent-note"]').exists()).toBe(false);
    expect(failure.find('[data-testid="assistant-upgrade"]').exists()).toBe(false);
  });
});
