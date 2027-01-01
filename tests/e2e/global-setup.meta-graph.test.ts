// @vitest-environment node
// The e2e's start stops a run whose erplora.com was not started with this run's Meta Graph (`env $(node
// tests/e2e/whatsapp-graph.ts …)`, tests/e2e/README.md): a SaaS started without it sent what the inbox specs send
// without the Graph (a reply, a signed message) to the real graph.facebook.com. The check asks door 10 only, which
// asks Meta nothing, so the check itself never reaches Meta either.
// flow: none — a guardrail of the e2e run.
import { describe, expect, it } from 'vitest';

import { type AskErplora, assertErploraOnMetaGraph } from './global-setup';
import { META_APP } from './whatsapp-graph-answers';
import type { DoorAnswer } from './whatsapp-graph-erplora';

const RUN = { saas: 'http://localhost:24941', hubPort: 24940, graphPort: 24949, ca: '/hub/tests/e2e/.artifacts/meta-graph-24940/ca.pem' };
const OPENS = { configured: true, app_id: META_APP.id, config_id: META_APP.configId, redirect_uri: `${RUN.saas}/whatsapp/return` };
const START = 'env $(node tests/e2e/whatsapp-graph.ts 24940 http://localhost:24941)';
const RECIPE = 'tests/e2e/README.md, «Varias ejecuciones a la vez»';

/** A door of erplora.com that always answers `answer`, recording what it was asked. */
function erplora(answer: DoorAnswer): { asked: [string, Record<string, string>][]; ask: AskErplora } {
  const asked: [string, Record<string, string>][] = [];
  return { asked, ask: async (name, payload) => (asked.push([name, payload]), answer) };
}

describe('assertErploraOnMetaGraph', () => {
  it("lets the run start when erplora.com opens Meta's window with the e2e Meta app, asking door 10 of a and nothing else", async () => {
    const door = erplora({ status: 200, body: OPENS });

    await expect(assertErploraOnMetaGraph(door.ask, RUN, {})).resolves.toBeUndefined();
    expect(door.asked).toEqual([['config', { hub: 'a' }]]);
  });

  it('stops the run when erplora.com has no Meta app: it was started without what whatsapp-graph.ts prints', async () => {
    const door = erplora({ status: 200, body: { configured: false, app_id: '', config_id: '', redirect_uri: '' } });

    const stopped = assertErploraOnMetaGraph(door.ask, RUN, {});
    await expect(stopped).rejects.toThrow(`could send what the specs send to the real Meta`);
    await expect(assertErploraOnMetaGraph(door.ask, RUN, {})).rejects.toThrow(START);
    await expect(assertErploraOnMetaGraph(door.ask, RUN, {})).rejects.toThrow(RECIPE);
  });

  it("stops the run when erplora.com opens Meta's window with another app, such as the one of its .env", async () => {
    const door = erplora({ status: 200, body: { ...OPENS, app_id: '555' } });

    await expect(assertErploraOnMetaGraph(door.ask, RUN, {})).rejects.toThrow(START);
  });

  it('stops the run, saying so, when erplora.com does not answer', async () => {
    const door = erplora({ status: 0, body: 'connect ECONNREFUSED 127.0.0.1:24941' });

    await expect(assertErploraOnMetaGraph(door.ask, RUN, {})).rejects.toThrow('does not answer (connect ECONNREFUSED 127.0.0.1:24941)');
  });

  it('lets a run with the real model through unasked: its erplora.com reaches the real providers, which the Graph refuses', async () => {
    const door = erplora({ status: 0, body: 'never asked' });

    await expect(assertErploraOnMetaGraph(door.ask, RUN, { QA_REAL_PROVIDER: '1' })).resolves.toBeUndefined();
    expect(door.asked).toEqual([]);
  });

  it('asks it in any other run, whatever else QA_REAL_PROVIDER says', async () => {
    const door = erplora({ status: 200, body: OPENS });

    await assertErploraOnMetaGraph(door.ask, RUN, { QA_REAL_PROVIDER: '0' });
    expect(door.asked).toHaveLength(1);
  });
});
