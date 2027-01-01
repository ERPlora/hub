// The two tools with which the assistant works on the screen as a person does: `screen_read` reads it (after going to a
// route of the app, or pressing what only opens), and `screen_fill` fills its fields by the numbers of the last
// reading. Saving, sending, charging and deleting are the person's.
import { type AssistantPageTool, pageReply } from '@erplora/ui/components';
import type { Router } from 'vue-router';

import { withoutDays } from '../assistant-days';
import { Drafts } from './drafts';
import { describeField, type Field, type FieldValue, kindOf, valueOf } from './fields';
import { fillField } from './fill';
import { OPENING_MS, settled, topLayer, until } from './layer';
import { mayPress, nameOf, press } from './press';
import { type Numbered, type Reading, readScreen, type ScreenReading } from './reading';
import { goTo, isOpen } from './route';

const READ =
  'Reads the screen the person has open, or goes to a route of the app first and reads it: its title, its fields (label, kind, whether required, options, value, visible error) and its buttons, each with a number of this reading. `route` is one of the `Screens` of the index, which has those of the apps, or the one of a record below it. Pass `press` with the number of a button, tab or row of the last reading to press it and read what it opens; a button that saves, sends, charges or deletes is never pressed.';
const FILL = 'Fills fields of the last reading by their number and answers how each one was left. It never saves or sends: the person does, or you ask them.';

const READ_PARAMETERS = { type: 'object', properties: { route: { type: 'string' }, press: { type: 'integer' } }, additionalProperties: false };
const FILL_PARAMETERS = {
  type: 'object',
  properties: {
    fields: {
      type: 'array',
      items: { type: 'object', properties: { field: { type: 'integer' }, value: {} }, required: ['field', 'value'], additionalProperties: false },
      minItems: 1,
      maxItems: 30,
    },
  },
  required: ['fields'],
  additionalProperties: false,
};

type Status = 'set' | 'missing' | 'invalid' | 'read_only' | 'changed' | 'person';

/** A number given with the route of another screen is of the screen it leaves, or a guess at one not read yet. */
const NOT_PRESSED =
  'Nothing was pressed: `press` takes a number of the last reading, which is now this one. To press, call screen_read again with only `press` and a number of this reading.';

interface Outcome {
  field: number;
  label?: string;
  status: Status;
  value?: FieldValue;
  reason?: string;
  error?: string;
  where?: string;
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The last reading and the window or page it read: its numbers are good while that is still the screen. */
class Screen {
  private last: { reading: Reading; layer: HTMLElement } | null = null;
  private next = 1;
  /** The control the assistant pressed to open each window. */
  private readonly openers = new WeakMap<HTMLElement, HTMLElement>();

  constructor(
    private readonly router: Router,
    readonly drafts: Drafts,
  ) {}

  read(): ScreenReading {
    const layer = topLayer();
    if (!layer) throw new Error('No screen is open.');
    const reading = readScreen(layer, { route: this.router.currentRoute.value.fullPath, from: this.next, openedBy: this.openers.get(layer) });
    this.next = reading.next;
    this.last = { reading, layer };
    return reading.screen;
  }

  /** The last reading, while its window or page is still the screen. */
  current(): Reading {
    if (!this.last) throw new Error('Read the screen first with screen_read.');
    if (topLayer() !== this.last.layer) throw new Error('The screen changed since the last reading: read it again with screen_read and use its numbers.');
    return this.last.reading;
  }

  /** The window or page of the last reading. */
  get layer(): HTMLElement | undefined {
    return this.last?.layer;
  }

  /** The control that opened the window of the last reading, if the assistant pressed it. */
  get openedBy(): HTMLElement | undefined {
    return this.last ? this.openers.get(this.last.layer) : undefined;
  }

  /** Presses `el`; what it opens on top remembers it. */
  async press(el: HTMLElement): Promise<void> {
    const before = topLayer();
    await press(el);
    const now = topLayer();
    if (now && now !== before) this.openers.set(now, el);
  }

  /** What `n` of the last reading names, still there. */
  numbered(n: unknown): Numbered | undefined {
    const one = this.current().numbered.get(Number(n));
    return one?.el.isConnected ? one : undefined;
  }
}

async function pressNumber(screen: Screen, n: unknown): Promise<void> {
  const one = screen.numbered(n);
  if (!one) throw new Error('That number is not of the last reading: read the screen again and use its numbers.');
  if (one.value !== undefined) throw new Error('That number is a field: fill it with screen_fill.');
  if (!mayPress(one.el, screen.openedBy)) throw new Error(`Only the person presses «${nameOf(one.el)}»: ask them to.`);
  await screen.press(one.el);
}

/** Goes to `route` and waits for its page: the page left stays in view until Ionic brings the new one in. */
async function goAndSettle(router: Router, route: unknown): Promise<void> {
  const before = topLayer();
  if (await goTo(router, route)) await until(() => topLayer() !== before, OPENING_MS);
  await settled();
}

function readTool(screen: Screen, router: Router): AssistantPageTool {
  return {
    name: 'screen_read',
    description: READ,
    parameters: READ_PARAMETERS,
    run: async ({ route, press: n }) => {
      // The route of the screen open, given with a number, only repeats where it is: the number is of its last reading.
      const elsewhere = route !== undefined && !isOpen(router, route);
      if (route !== undefined && (n === undefined || elsewhere)) {
        await goAndSettle(router, route);
        return pageReply({ answer: { ...(n === undefined ? {} : { note: NOT_PRESSED }), ...screen.read() }, changedPage: elsewhere });
      }
      if (n !== undefined) await pressNumber(screen, n);
      return pageReply({ answer: screen.read(), changedPage: n !== undefined });
    },
  };
}

/** Why a field of the reading is left as it is, before trying it; null to try it. */
function untouched(field: number, one: Numbered, where: string): Outcome | null {
  const { label, value, read_only: readOnly, person } = describeField(one.el as Field);
  if (readOnly) return { field, label, status: 'read_only', value };
  if (person) return { field, label, status: 'person', where: `«${label}», on ${where}` };
  if (!same(value, one.value)) return { field, label, status: 'changed', value };
  return null;
}

/** Boxes a message is written in, which the assistant may then send itself. */
const WRITTEN = new Set(['text', 'long_text']);

/** Fills the field; why it could not, if it could not. */
async function tried(one: Numbered, asked: unknown, drafts: Drafts): Promise<string | undefined> {
  const el = one.el as Field;
  try {
    const value = withoutDays(asked);
    await fillField(el, value);
    if (typeof value === 'string' && WRITTEN.has(kindOf(el))) drafts.wrote(el, value);
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  } finally {
    one.value = valueOf(one.el as Field);
  }
}

/** How a field was left once the page heard it. */
function leftAs(field: number, one: Numbered, reason: string | undefined): Outcome {
  const { label, value, error } = describeField(one.el as Field);
  one.value = value;
  if (reason || error) return { field, label, status: 'invalid', value, ...(reason ? { reason } : {}), ...(error ? { error } : {}) };
  return { field, label, status: 'set', value };
}

async function fillAll(screen: Screen, asked: { field: number; value: unknown }[], signal: AbortSignal): Promise<Outcome[]> {
  const { screen: read, numbered } = screen.current();
  // A field filled is told once the page has heard all of them.
  const outcomes: (Outcome | (() => Outcome))[] = [];
  for (const { field, value } of asked) {
    if (signal.aborted) break;
    const one = numbered.get(Number(field));
    if (!one?.el.isConnected || one.value === undefined) {
      outcomes.push({ field, status: 'missing' });
      continue;
    }
    const left = untouched(field, one, read.title || read.route);
    if (left) outcomes.push(left);
    else {
      const reason = await tried(one, value, screen.drafts);
      outcomes.push(() => leftAs(field, one, reason));
    }
  }
  await settled();
  return outcomes.map((outcome) => (typeof outcome === 'function' ? outcome() : outcome));
}

/** Nothing of the screen keeps the focus: a field left with it opens a tablet's keyboard over the form to check. A
 *  date picker gives the focus back to what had it, so it goes before filling too. */
function letGo(layer: HTMLElement | undefined): void {
  const active = document.activeElement;
  if (active instanceof HTMLElement && layer?.contains(active)) active.blur();
}

/** While it fills, a box of the screen that takes the focus (a list keeps it in its field) asks for no keyboard, as
 *  `inputmode="none"` tells the browser; each gets its own back, once nothing of the screen has the focus. */
function keyboardDown(layer: HTMLElement | undefined): () => void {
  const boxes = [...(layer?.querySelectorAll('input, textarea') ?? [])];
  const modes = boxes.map((box) => box.getAttribute('inputmode'));
  boxes.forEach((box) => box.setAttribute('inputmode', 'none'));
  return () =>
    boxes.forEach((box, at) => {
      const mode = modes[at];
      if (mode === null) box.removeAttribute('inputmode');
      else box.setAttribute('inputmode', mode);
    });
}

/** The person's focus outside the screen, as in the assistant's box, goes back where it was. */
function giveBack(focused: Element | null, layer: HTMLElement | undefined): void {
  if (!(focused instanceof HTMLElement) || !focused.isConnected || layer?.contains(focused)) return;
  if (focused !== document.activeElement) focused.focus({ preventScroll: true });
}

/** Whether the field was left with the value, though the screen may then say it is not good. */
const wasFilled = ({ status, reason }: Outcome): boolean => status === 'set' || (status === 'invalid' && !reason);

function fillTool(screen: Screen): AssistantPageTool {
  return {
    name: 'screen_fill',
    description: FILL,
    parameters: FILL_PARAMETERS,
    run: async ({ fields }, signal) => {
      if (!Array.isArray(fields) || !fields.length) throw new Error('Give the fields to fill: [{"field": 3, "value": "…"}].');
      const focused = document.activeElement;
      letGo(screen.layer);
      const keyboardBack = keyboardDown(screen.layer);
      try {
        const left = await fillAll(screen, fields as { field: number; value: unknown }[], signal);
        return pageReply({ answer: { fields: left }, changedPage: left.some(wasFilled) });
      } finally {
        letGo(screen.layer);
        keyboardBack();
        giveBack(focused, screen.layer);
      }
    },
  };
}

/** The tools of the screen for the app whose router is `router`; what they write in its boxes goes to `drafts`. */
export function screenTools(router: Router, drafts = new Drafts()): AssistantPageTool[] {
  const screen = new Screen(router, drafts);
  return [readTool(screen, router), fillTool(screen)];
}
