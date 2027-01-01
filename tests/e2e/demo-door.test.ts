// flow: ninguno — arnés e2e del Hub (hub#1048, hub#1061)
// A second pass of demo.spec.ts in the same hour waited 15 s for the demo's host and failed with
// «page.waitForURL: Timeout 15000ms exceeded»: the SaaS of the stack had answered «Try the demo» with its door's
// `?state=throttled` (3 new demos an hour per address, `DEMO_SPAWN_RATELIMIT`, and every pass starts two from
// 127.0.0.1). These keep the run saying why, and the README's recipes starting that SaaS with the limit raised.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { doorOutcome, E2E_DEMO_SPAWN_RATELIMIT, noDemoBecause, NOT_READY, whyNoDemo } from './demo-door';

const HERE = dirname(fileURLToPath(import.meta.url));
const DOOR = 'http://localhost:30481/demo/';

/** The commands of the README's `bash` blocks, each one with its `\`-continued lines joined. */
function commandsOf(markdown: string): string[] {
  const blocks = [...markdown.matchAll(/^```bash\n([\s\S]*?)^```/gm)].map((match) => match[1] ?? '');
  return blocks.flatMap((block) => block.replace(/\\\n/g, ' ').split('\n'));
}

/** The README's commands that start the SaaS of a stack: a `runserver` with the return to its Hub
 *  (`HUB_CALLBACK_TEMPLATE`), which the Hub's own runserver never takes. */
function saasRunservers(markdown: string): string[] {
  return commandsOf(markdown).filter((command) => /manage\.py runserver\b/.test(command) && command.includes('HUB_CALLBACK_TEMPLATE='));
}

describe('doorOutcome(): where «Try the demo» lands when the SaaS opens no demo', () => {
  it('reads the outcome the door answered with', () => {
    expect(doorOutcome(`${DOOR}?state=throttled`, DOOR)).toBe('throttled');
    expect(doorOutcome(`${DOOR}?state=full`, DOOR)).toBe('full');
  });

  it('reads it at the door in the visitor’s language, where the SaaS sends an address without one', () => {
    expect(doorOutcome('http://localhost:30481/en/demo/?state=expired', DOOR)).toBe('expired');
    expect(doorOutcome('http://localhost:30481/es/demo/?state=throttled', DOOR)).toBe('throttled');
  });

  it('is null on the door without an outcome: a demo being prepared is waited for there', () => {
    expect(doorOutcome(DOOR, DOOR)).toBeNull();
    expect(doorOutcome(`${DOOR}?state=`, DOOR)).toBeNull();
  });

  it('is null on the demo and on any other page', () => {
    expect(doorOutcome('http://demo-0a1b2c3d.localhost:30480/auth/login?code=x&state=throttled', DOOR)).toBeNull();
    expect(doorOutcome('http://localhost:8001/demo/?state=throttled', DOOR)).toBeNull();
    expect(doorOutcome('http://localhost:30481/demo/start/?state=throttled', DOOR)).toBeNull();
    expect(doorOutcome('http://localhost:30481/en/demo/start/?state=throttled', DOOR)).toBeNull();
    expect(doorOutcome('http://localhost:30481/demo/en/?state=throttled', DOOR)).toBeNull();
  });
});

describe('noDemoBecause(): the failure of a run whose door refused the demo', () => {
  it('names the outcome', () => {
    expect(noDemoBecause('unavailable')).toContain('state=unavailable');
    expect(noDemoBecause('throttled')).toContain('state=throttled');
  });

  it('says, for throttled, the limit that refused it and how the SaaS is started instead', () => {
    const said = noDemoBecause('throttled');
    expect(said).toContain('DEMO_SPAWN_RATELIMIT');
    expect(said).toContain(`DEMO_SPAWN_RATELIMIT=${E2E_DEMO_SPAWN_RATELIMIT}`);
    expect(said).toContain('tests/e2e/README.md');
  });

  it('gives that advice for throttled only', () => {
    expect(noDemoBecause('unavailable')).not.toContain('DEMO_SPAWN_RATELIMIT');
  });
});

describe('whyNoDemo(): after the door answered, whether the run waits again or fails saying why (hub#1061)', () => {
  const preparing = { slug: 'demo-0a1b2c3d', status: 'creating', lastError: '' };

  it('waits again for a demo the Hub is still preparing when the door’s own 30 s ran out (not_ready)', () => {
    expect(whyNoDemo(NOT_READY, preparing)).toBeNull();
    expect(whyNoDemo(NOT_READY, { ...preparing, status: 'requested' })).toBeNull();
    expect(whyNoDemo(NOT_READY, { ...preparing, status: 'ready' })).toBeNull();
  });

  it('fails at once with the Hub’s reason for a demo it could not prepare', () => {
    const said = whyNoDemo(NOT_READY, { ...preparing, status: 'failed', lastError: 'template_missing: no template' });
    expect(said).toContain('demo-0a1b2c3d');
    expect(said).toContain('template_missing: no template');
    expect(said).toContain('state=not_ready');
  });

  it('fails at once when the registry has no demo for the door to wait for', () => {
    expect(whyNoDemo(NOT_READY, null)).toContain('no demo');
  });

  it('fails at once with any other outcome, as noDemoBecause says it', () => {
    expect(whyNoDemo('throttled', preparing)).toBe(noDemoBecause('throttled'));
    expect(whyNoDemo('unavailable', null)).toBe(noDemoBecause('unavailable'));
  });
});

describe('the README starts the SaaS of a stack as the e2e needs it', () => {
  const readme = readFileSync(join(HERE, 'README.md'), 'utf8');

  it('finds the SaaS of each recipe (the general one, the assistant\'s and WhatsApp\'s)', () => {
    expect(saasRunservers(readme).length).toBeGreaterThanOrEqual(3);
  });

  it('every one sets DEMO_SPAWN_RATELIMIT to what the failure tells to set', () => {
    const without = saasRunservers(readme).filter((command) => !command.includes(`DEMO_SPAWN_RATELIMIT=${E2E_DEMO_SPAWN_RATELIMIT} `));
    expect(without).toEqual([]);
  });

  // `a` asks the assistant for the whole pass: past the SaaS's 600 questions an hour for each business, a spec waits for
  // a card that never comes («Too many questions in a row»).
  it('every one raises the questions a business asks the assistant in an hour too', () => {
    const without = saasRunservers(readme).filter((command) => !command.includes('ASSISTANT_TURN_RATELIMIT=6000/h '));
    expect(without).toEqual([]);
  });

  // Without the run's Meta Graph the SaaS sends to the real Meta what the inbox specs send without it (a reply, a
  // signed message), and global-setup.ts stops the run: each recipe starts it under the Graph of its own Hub and SaaS.
  it("every one starts under the Meta Graph of its own Hub and its own SaaS (whatsapp-graph.ts)", () => {
    const elsewhere = saasRunservers(readme).filter((command) => {
      const graph = /env \$\(node \S*tests\/e2e\/whatsapp-graph\.ts (\d+) http:\/\/localhost:(\d+)\)/.exec(command);
      const hub = /HUB_CALLBACK_TEMPLATE='http:\/\/\{slug\}\.localhost:(\d+)\//.exec(command)?.[1];
      const saas = /manage\.py runserver 127\.0\.0\.1:(\d+)/.exec(command)?.[1];
      return graph?.[1] !== hub || graph?.[2] !== saas;
    });
    expect(elsewhere).toEqual([]);
  });
});
