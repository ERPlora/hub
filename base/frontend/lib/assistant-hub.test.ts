// The Hub's configuration of the shared assistant (`@erplora/ui/components`, `configureAssistant`, done in main.ts):
// a turn goes to `base.assistant.turn`'s route; the allowance and a report go through base's operations;
// whoever sees the Home uses it and whoever administers the business upgrades the plan, on erplora.com's page the
// Home's block gives; the verbs of the writes and the platform's screens are base's catalogue (the server's guardrail
// keeps them complete: base/tests/test_assistant.py); a write a manager must approve goes through the managers'
// approvals; and the empty conversation offers the setup's shortcuts.
import {
  type AssistantCard,
  AssistantPanel,
  createAssistant,
  installAssistant,
  type PendingCall,
  type TurnBody,
  type TurnFrame,
  type TurnOptions,
} from '@erplora/ui/components';
import { ApiError, type LiveClient } from '@erplora/ui/sdk';
import type { ShellSession } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { assistantPage } from '../__tests__/assistant-page';
import { ADMIN, EMPLOYEE, flush, memoryStorage, mountBase, OWNER, tap } from '../__tests__/mount-base';
import { spaDocument } from '../__tests__/spa-document';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { SetupItemOut, SetupStatusOut } from '../../../frontend/generated/operation-types/base';
import { approvalPass, withApproval } from './approval';
import { BLUEPRINT_FILE, MAX_FILE_BYTES } from './data';
import {
  actionKey,
  HUB_ASSISTANT,
  hubApproval,
  placeKey,
  platformScreenKey,
  hubAssistant,
  setupShortcuts,
} from './assistant-hub';

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

/** A session that may do what `permissions` says, as the shell's. */
const session = (permissions: string[]) => ({ can: (permission: string) => permissions.includes(permission) }) as ShellSession;

/** The words of base's catalogue a key names, as the screen says them. */
const said = (catalogue: unknown) => (key: string) =>
  String(key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], catalogue));

describe('HUB_ASSISTANT: where things go', () => {
  it("a turn goes to base.assistant.turn's route, and a manager's pass with it only while the turn is repeated", async () => {
    expect(HUB_ASSISTANT.turnUrl).toBe('/api/assistant/turn');
    const QUESTION = { operation: 'demo.item.create', label: 'Create an item', fingerprint: 'f'.repeat(64) };
    const passes: (string | undefined)[] = [];
    await withApproval(
      async () => {
        passes.push(HUB_ASSISTANT.elevationToken!());
        if (passes.length === 1) throw new ApiError(403, 'requires_elevation', 'x', undefined, { approval: QUESTION });
      },
      { ask: async () => 'elev_pass' },
    );
    expect(passes).toEqual([undefined, 'elev_pass']);
    expect([HUB_ASSISTANT.elevationToken!(), approvalPass()]).toEqual([undefined, undefined]);
  });

  it("the allowance and a report go through base's operations, with the page's client", async () => {
    const sent: [string, unknown][] = [];
    const m = await mountBase(
      { template: '<div />' },
      {
        onApi: ({ url, init }) => {
          const path = url.replace(/^.*\/api/, '/api');
          sent.push([path, init.body ? JSON.parse(String(init.body)) : null]);
          if (path === '/api/assistant/usage') return Response.json({ used: 3, limit: 30, resets_at: null, demo: false });
          return Response.json({ sent: true, duplicate: false });
        },
      },
    );
    expect(await HUB_ASSISTANT.usage!(m.client)).toEqual({ used: 3, limit: 30, resets_at: null, demo: false });
    const report = { message_id: 'b1', reason: 'other' as const, answer: 'Hola' };
    await HUB_ASSISTANT.report!(m.client, report);
    expect(sent).toEqual([
      ['/api/assistant/usage', null],
      ['/api/assistant/report', report],
    ]);
  });
});

describe('HUB_ASSISTANT: at boot', () => {
  it("a business's hub boots the panel with the Hub's configuration as it is", () => {
    expect(hubAssistant(spaDocument('es'), assistantPage())).toBe(HUB_ASSISTANT);
  });

  /** The configuration of a page whose Home's block says `home`. */
  function bootedWith(home: Record<string, unknown>) {
    const doc = spaDocument('es');
    doc.body.insertAdjacentHTML('beforeend', `<script id="hub-home" type="application/json">${JSON.stringify(home)}</script>`);
    return hubAssistant(doc, assistantPage());
  }

  it('the assistant of the browser is there only where the Hub says it is on; off, nothing changes', () => {
    expect(bootedWith({ assistant_browser: false })).toBe(HUB_ASSISTANT);
    expect(HUB_ASSISTANT.browser).toBeUndefined();
    const on = bootedWith({ assistant_browser: true });
    expect(on).toEqual({ ...HUB_ASSISTANT, browser: expect.objectContaining({ turnUrl: '/api/assistant/browser/turn' }), report: expect.any(Function) });
    const own = bootedWith({ assistant_browser: true, platform: true });
    expect([own.browser !== undefined, own.spentNoteKey]).toEqual([true, 'base.system.usage.platform']);
  });

  it('where the chat does not run on the server, the assistant of the browser is the only one; where it does, beside it', () => {
    expect(bootedWith({ assistant_browser: true, assistant_server: false }).browser).toEqual(expect.objectContaining({ turnUrl: '/api/assistant/browser/turn', only: true }));
    expect(bootedWith({ assistant_browser: true, assistant_server: true }).browser?.only).toBe(false);
    expect(bootedWith({ assistant_browser: true }).browser?.only).toBe(false);
  });

  it("an answer may take the person to their account on erplora.com, by the name of the user menu, and to nowhere else outside; without it, nowhere", () => {
    const block = Object.assign(document.createElement('script'), { type: 'application/json', id: 'hub-home' });
    document.body.append(block);
    block.textContent = JSON.stringify({ account_url: 'https://erplora.com/dashboard/account' });
    expect(HUB_ASSISTANT.outsidePages!()).toEqual([{ url: 'https://erplora.com/dashboard/account', nameKey: 'base.userMenu.account' }]);
    block.textContent = JSON.stringify({ account_url: '' });
    expect(HUB_ASSISTANT.outsidePages!()).toEqual([]);
    block.remove();
  });

  it('with both assistants, a report says which one gave the answer', async () => {
    const { report } = bootedWith({ assistant_browser: true });
    const assistant = createAssistant({ storage: memoryStorage(), openStorage: memoryStorage(), post: async () => undefined });
    installAssistant(assistant);
    const call = vi.fn(async () => ({ sent: true, duplicate: false }));
    const client = { api: { call } } as unknown as LiveClient;
    const bad = { message_id: 'b1', reason: 'other' as const, answer: 'Hola' };
    for (const mode of ['server', 'browser'] as const) {
      assistant.state.thread.mode = mode;
      await report!(client, bad);
      expect(call).toHaveBeenLastCalledWith('base.assistant.report', { ...bad, mode });
    }
    installAssistant(undefined);
  });
});

describe('HUB_ASSISTANT: the files its tools take whole', () => {
  it("a copy of a business (.blueprint.zip), with Settings › Data › Import's limit and its words when one is larger", () => {
    // The same file Import's own picker offers.
    expect(BLUEPRINT_FILE).toEqual({ extension: '.zip', mime: 'application/zip' });
    expect(HUB_ASSISTANT.toolFiles).toEqual([{ ...BLUEPRINT_FILE, maxBytes: MAX_FILE_BYTES, tooLargeKey: 'base.data.import.fileTooBig' }]);
    expect(MAX_FILE_BYTES).toBe(20 * 1024 * 1024);
    expect(said(en)('base.data.import.fileTooBig')).toBe('The file could not be read: the file is larger than 20 MB.');
    expect(said(es)('base.data.import.fileTooBig')).toBe('No se pudo leer el fichero: el fichero pasa de 20 MB.');
  });

  it('each attached photo comes to the turn with its name, so the assistant can keep it in Files', () => {
    expect(HUB_ASSISTANT.imageNames).toBe(true);
  });
});

describe('HUB_ASSISTANT: who', () => {
  it('whoever sees the Home uses the assistant', () => {
    expect(HUB_ASSISTANT.canUse!(session(EMPLOYEE.permissions))).toBe(true);
    expect(HUB_ASSISTANT.canUse!(session(['demo.view']))).toBe(false);
  });

  it('only the owner upgrades the plan, as on erplora.com', () => {
    expect(HUB_ASSISTANT.canUpgrade!(session(OWNER.permissions))).toBe(true);
    expect(HUB_ASSISTANT.canUpgrade!(session(ADMIN.permissions))).toBe(false);
    expect(HUB_ASSISTANT.canUpgrade!(session(EMPLOYEE.permissions))).toBe(false);
  });

  it('whoever may not upgrade it is told to ask the owner, administrator included', () => {
    const key = HUB_ASSISTANT.spentNoteKey!;
    expect([said(en)(key), said(es)(key)]).toEqual([
      "Ask the business's owner to upgrade the plan.",
      'Pídele al propietario del negocio que mejore el plan.',
    ]);
  });

  it("the plan's page is erplora.com's the Home's block gives; without it, none", () => {
    expect(HUB_ASSISTANT.planUrl!()).toBe('');
    const block = Object.assign(document.createElement('script'), { type: 'application/json', id: 'hub-home' });
    block.textContent = JSON.stringify({ plan_url: 'https://erplora.com/hubs/a/plan' });
    document.body.append(block);
    expect(HUB_ASSISTANT.planUrl!()).toBe('https://erplora.com/hubs/a/plan');
  });
});

// A click on the panel runs outside any component's setup: the pass goes through the page's client, as the allowance.
describe('«Upgrade plan» of the panel goes with the pass (BASE-F11, hub#723)', () => {
  const PLAN = 'https://erplora.com/dashboard/store/plans?business=b1';
  const SIGNED = 'https://erplora.com/hub-pass/?pass=abc%3A123';
  const refused = () => Response.json({ error: { code: 'base.saas_pass_needs_account', message: 'No.' } }, { status: 403 });

  async function panelWithoutAPlan(saasPass: () => Response) {
    const block = Object.assign(document.createElement('script'), { type: 'application/json', id: 'hub-home' });
    block.textContent = JSON.stringify({ plan_url: PLAN });
    document.body.append(block);
    const assistant = createAssistant({ storage: memoryStorage(), openStorage: memoryStorage(), post: async () => undefined });
    installAssistant(assistant);
    const m = await mountBase(AssistantPanel, {
      stubs: { AssistantConfirm: true, AssistantReport: true },
      onApi: ({ url }) =>
        url.includes('/saas-pass') ? saasPass() : Response.json({ used: 0, limit: 0, resets_at: null, demo: false }),
    });
    assistant.setOpen(true);
    for (let i = 0; i < 3; i += 1) await flush();
    const tab = { opener: {} as unknown, location: { href: 'about:blank' } };
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    return { ...m, link: m.wrapper.get('[data-testid="assistant-no-plan-upgrade"]'), tab, open };
  }

  afterEach(() => {
    installAssistant(undefined);
    vi.restoreAllMocks();
  });

  it('opens the blank tab in the click, keeps the link from opening another, and sends the tab to the signed address', async () => {
    const m = await panelWithoutAPlan(() => Response.json({ url: SIGNED }));
    expect(m.link.attributes('href')).toBe(PLAN);

    const seen = tap(m.link.element);

    expect(m.open).toHaveBeenCalledWith('about:blank', '_blank');
    expect(seen.defaultPrevented).toBe(true);
    await flush();
    expect(m.tab.location.href).toBe(SIGNED);
    expect(m.tab.opener).toBeNull();
    const [pass] = m.net.api.filter((call) => call.url.includes('/saas-pass'));
    expect(JSON.parse(pass.init.body as string)).toEqual({ next: 'plan' });
  });

  it('when the pass is refused, the tab goes to the plan page the Home gives', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const m = await panelWithoutAPlan(refused);

    tap(m.link.element);
    await flush();

    expect(m.tab.location.href).toBe(PLAN);
    expect(error).toHaveBeenCalled();
  });

  it('when the browser blocks the tab, the link itself opens the plan page and nothing is signed', async () => {
    const m = await panelWithoutAPlan(() => Response.json({ url: SIGNED }));
    m.open.mockReturnValue(null);

    const seen = tap(m.link.element);
    await flush();

    expect(seen.defaultPrevented).toBe(false);
    expect(m.net.api.filter((call) => call.url.includes('/saas-pass'))).toEqual([]);
  });
});

describe("the verb of a write (base's catalogue)", () => {
  it('is the configuration the card and the receipts use', () => {
    expect(HUB_ASSISTANT.verbKey).toBe(actionKey);
    expect(HUB_ASSISTANT.placeKey).toBe(placeKey);
    expect(HUB_ASSISTANT.screenKey).toBe(platformScreenKey);
  });

  it('is named by its own verb, never by the operation', () => {
    expect(actionKey('create')).toBe('base.assistant.card.actions.create');
    expect(actionKey('bulk_delete')).toBe('base.assistant.card.actions.bulk_delete');
    // Every action the assistant may run has its own verb (guardrail: base/tests/test_assistant.py).
    expect(actionKey('rectify')).toBe('base.assistant.card.actions.rectify');
    expect(actionKey('settle')).toBe('base.assistant.card.actions.settle');
  });

  it('only one no catalogue names is «Do this»', () => {
    expect(actionKey('frobnicate')).toBe('base.assistant.card.actions.other');
    expect(actionKey('toString')).toBe('base.assistant.card.actions.other');
  });

  it('an operation its action’s verb does not say has its own: a cash count is «Registrar arqueo», never «Añadir»', () => {
    // By its action alone, a cash count (`cash_register.count.add`) would read «Añadir», as if it put money in. The verb
    // goes by the whole operation first, then by its action.
    const verb = (operation: string): [string, string] => [said(es)(actionKey(operation)), said(en)(actionKey(operation))];
    // Kitchen's `clear` takes a product's or a category's route away: its action's verb still says it.
    expect(verb('kitchen.routing.clear')).toEqual(['Quitar', 'Clear']);
    // A count of the drawer and a cash in or out, as «Cash register» names them («Registrar arqueo», «Registrar»).
    expect(verb('cash_register.count.add')).toEqual(['Registrar arqueo', 'Register count']);
    expect(verb('cash_register.movement.add')).toEqual(['Registrar movimiento', 'Register movement']);
    // Adding a line to a check is adding: its action's verb.
    expect(verb('sale.order.add_line')).toEqual(['Añadir', 'Add']);
    // VeriFactu's live test, as the buttons of its Settings say it, never «Ejecutar» or «Crear» (hub#2183).
    expect(verb('verifactu.diagnostic.run')).toEqual(['Probar la conexión', 'Test the connection']);
    expect(verb('verifactu.test_invoice.create')).toEqual(['Crear factura de prueba', 'Create test invoice']);
    // An expense is paid, not charged (hub#3421): as the button of Expenses says it. An issued invoice is charged.
    expect(verb('expense.expense.mark_paid')).toEqual(['Marcar como pagada', 'Mark as paid']);
    expect(verb('invoice.invoice.mark_paid')).toEqual(['Registrar el cobro', 'Record the payment']);
  });

  it('an operation the catalogue does not name goes by its action, a word of JavaScript’s included', () => {
    expect(actionKey('task.task.create')).toBe('base.assistant.card.actions.create');
    expect(actionKey('task.task.toString')).toBe('base.assistant.card.actions.other');
    expect(actionKey('toString.name.length')).toBe('base.assistant.card.actions.other');
    expect(actionKey('task.constructor.name')).toBe('base.assistant.card.actions.other');
    expect(actionKey('task.constructor.clear')).toBe('base.assistant.card.actions.clear');
  });
});

describe("the platform's screens (base's catalogue)", () => {
  it('a receipt names the screen the server gives by its key; an app is no screen of the platform', () => {
    expect(placeKey('settings')).toBe('base.assistant.screens.settings');
    expect([said(es)(placeKey('settings')!), said(en)(placeKey('settings')!)]).toEqual(['Ajustes', 'Settings']);
    expect(placeKey(undefined)).toBeNull();
    expect(placeKey('toString')).toBeNull();
    expect(placeKey('invoice')).toBeNull();
  });

  it('a path of the platform is named by its screen; any other, by the menu', () => {
    expect(platformScreenKey('/')).toBe('base.assistant.screens.home');
    expect(platformScreenKey('/settings')).toBe('base.assistant.screens.settings');
    expect(platformScreenKey('/employees')).toBe('base.assistant.screens.employees');
    expect(platformScreenKey('/support')).toBe('base.assistant.screens.support');
    expect(platformScreenKey('/customer/customers')).toBeNull();
    expect(platformScreenKey('toString')).toBeNull();
  });
});

function item(fields: Partial<SetupItemOut>): SetupItemOut {
  return {
    key: 'base.x',
    app: 'base',
    state: 'pending',
    level: 'functional',
    required: true,
    actionable: true,
    title: 'Paso',
    description: '',
    icon: 'ion:cube-outline',
    route: '/',
    order: 0,
    ...fields,
  };
}

function status(items: SetupItemOut[]): SetupStatusOut {
  return { title: '', total: items.length, pending: items.filter((row) => row.state === 'pending').length, unavailable: 0, blocking_pending: 0, items };
}

describe('setupShortcuts', () => {
  it('«What is left to set up?» and, of what is pending for this person, up to four, in the checklist’s order', () => {
    const steps = ['A', 'B', 'C', 'D', 'E'].map((title) => item({ key: `base.${title}`, title }));
    expect(setupShortcuts(status(steps))).toEqual([
      { key: 'base.assistant.shortcuts.missing' },
      { key: 'base.assistant.shortcuts.step', title: 'A' },
      { key: 'base.assistant.shortcuts.step', title: 'B' },
      { key: 'base.assistant.shortcuts.step', title: 'C' },
      { key: 'base.assistant.shortcuts.step', title: 'D' },
    ]);
  });

  it('never a step already done, not available, or only an administrator can do', () => {
    const steps = [
      item({ title: 'Hecho', state: 'done' }),
      item({ title: 'Luego', state: 'unavailable' }),
      item({ title: 'Del jefe', actionable: false }),
      item({ title: 'Mío' }),
    ];
    expect(setupShortcuts(status(steps)).map((shortcut) => shortcut.title)).toEqual([undefined, 'Mío']);
  });

  it('without the checklist read, only «What is left to set up?»', () => {
    expect(setupShortcuts(undefined)).toEqual([{ key: 'base.assistant.shortcuts.missing' }]);
  });
});

describe('a write a manager must approve, through the managers’ approvals', () => {
  const QUESTION = { operation: 'demo.item.create', label: 'Create an item', fingerprint: 'f'.repeat(64) };
  const CREATE: PendingCall = { call_id: 'c1', name: 'demo__item__create', arguments: '{"name":"Mesa 4"}' };
  const CARD: AssistantCard = {
    operation: 'demo.item.create', app: 'demo', app_name: 'Demo', action: 'create', risk: 'normal',
    fields: [{ name: 'name', label: 'Name', kind: 'text', value: 'Mesa 4' }], count: null, confirm_word: '', blocked: false,
  };
  const asked = {
    role: 'assistant' as const,
    content: '',
    tool_calls: [{ id: 'c1', type: 'function' as const, function: { name: CREATE.name, arguments: CREATE.arguments } }],
  };
  const done = (fields: Partial<Extract<TurnFrame, { type: 'done' }>> = {}): TurnFrame => ({
    type: 'done', append: [], pending: [], continuation: null, ...fields,
  });
  const needsApproval = () =>
    new ApiError(403, 'requires_elevation', 'This needs a manager’s approval.', undefined, { approval: QUESTION });

  /** A Hub that answers each POST with the frames of `script`, in order; it records each body. */
  function hub(...script: (TurnFrame[] | Error)[]) {
    const bodies: TurnBody[] = [];
    const post = vi.fn(async (body: TurnBody, options: TurnOptions) => {
      bodies.push(JSON.parse(JSON.stringify(body)) as TurnBody);
      const next = script.shift();
      if (!next) throw new Error('nothing scripted');
      if (next instanceof Error) throw next;
      for (const frame of next) options.onFrame(frame);
    });
    return { post, bodies };
  }

  async function waitingOnCard(post: ReturnType<typeof hub>['post'], ask: (q: typeof QUESTION) => Promise<string | null>) {
    const assistant = createAssistant({ post, storage: memoryStorage(), openStorage: memoryStorage(), approval: hubApproval(ask) });
    assistant.forUser('u1');
    await assistant.ask('Crea la Mesa 4');
    expect(assistant.state.confirm?.call).toEqual(CREATE);
    return assistant;
  }

  it("the Hub's approval asks in the dialog «An approval is needed» unless told otherwise", () => {
    expect(HUB_ASSISTANT.approval).toBeDefined();
  });

  it('its yes asks who approves, as the screen does, and the same turn goes again with the pass', async () => {
    const { post, bodies } = hub(
      [{ type: 'confirm', card: CARD, call: CREATE }, done({ append: [asked], pending: [CREATE] })],
      needsApproval(),
      [
        { type: 'executed', call_id: 'c1', name: 'demo.item.create', app: 'demo', kind: 'command', outcome: 'ok', code: '' },
        { type: 'text', text: 'Hecho.' },
        done({ append: [{ role: 'tool', tool_call_id: 'c1', content: '{}' }, { role: 'assistant', content: 'Hecho.' }] }),
      ],
    );
    const ask = vi.fn(async () => 'elev_pass');
    const assistant = await waitingOnCard(post, ask);
    await assistant.decide(true);
    expect(ask).toHaveBeenCalledWith(QUESTION);
    expect(bodies[2]).toEqual(bodies[1]);
    expect(bodies[1].decision).toEqual({ call_id: 'c1', accepted: true, typed: '', stop: false });
    const answer = assistant.state.thread.bubbles.at(-1)!;
    expect(answer.text).toBe('Hecho.');
    expect(answer.error).toBeUndefined();
    expect(answer.executed).toEqual([{ name: 'demo.item.create', app: 'demo', outcome: 'ok' }]);
  });

  it('when nobody approves, the write is not done and the model is told, as with «Cancel»', async () => {
    const { post, bodies } = hub(
      [{ type: 'confirm', card: CARD, call: CREATE }, done({ append: [asked], pending: [CREATE] })],
      needsApproval(),
      [
        { type: 'executed', call_id: 'c1', name: 'demo.item.create', app: 'demo', kind: 'command', outcome: 'cancelled', code: 'base.assistant_not_confirmed' },
        { type: 'text', text: 'No lo he hecho.' },
        done(),
      ],
    );
    const assistant = await waitingOnCard(post, async () => null);
    await assistant.decide(true);
    expect(bodies[2].decision).toEqual({ call_id: 'c1', accepted: false, typed: '', stop: false });
    const answer = assistant.state.thread.bubbles.at(-1)!;
    expect(answer.error).toBeUndefined();
    expect(answer.executed).toEqual([{ name: 'demo.item.create', app: 'demo', outcome: 'cancelled' }]);
  });

  it('any other refusal is no approval nobody gave', () => {
    const approval = hubApproval(async () => null);
    expect(approval.declined(needsApproval())).toBe(true);
    expect(approval.declined(new ApiError(403, 'forbidden', 'No.'))).toBe(false);
    expect(approval.declined(new TypeError('Failed to fetch'))).toBe(false);
  });
});
