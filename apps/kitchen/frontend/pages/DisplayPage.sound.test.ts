// Kitchen → Display, on an iPhone (KITCHEN-F16): Safari starts a page's audio only when asked inside a touch or a key,
// and an earlier touch does not count. The display is touched before its tickets come, so a ticket that comes after a
// touch rings when it comes, and the tickets that came before the first touch ring once, not one each.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { board, NOW, SETTINGS, ticket } from '../__tests__/kitchen';
import { mountKitchen } from '../__tests__/mount-kitchen';
import DisplayPage from './DisplayPage.vue';

const BOARD = 'kitchen.ticket.board';

const contexts: SafariContext[] = [];
let touching = false;

/** Safari's Web Audio: suspended until a start is asked inside a gesture; a start asked outside one stays unanswered
 *  until then, and the notes it plays are counted, not heard. */
class SafariContext {
  state = 'suspended';
  currentTime = 0;
  destination = {};
  notes: number[] = [];
  private unanswered: (() => void)[] = [];

  constructor() {
    contexts.push(this);
  }

  resume(): Promise<void> {
    return new Promise((done) => {
      this.unanswered.push(done);
      if (!touching) return;
      this.state = 'running';
      this.unanswered.splice(0).forEach((answer) => answer());
    });
  }

  createGain() {
    return { gain: { setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined }, connect: () => undefined };
  }

  createOscillator() {
    const notes = this.notes;
    return {
      type: '',
      frequency: { setValueAtTime: (value: number) => notes.push(value) },
      connect: () => undefined,
      start: () => undefined,
      stop: () => undefined,
    };
  }
}

/** A finger lifted from the screen: while its listeners run, a start asked counts as asked inside a gesture. */
function touch(): void {
  touching = true;
  try {
    document.dispatchEvent(new Event('pointerup'));
  } finally {
    touching = false;
  }
}

function settle(): Promise<void> {
  return new Promise((done) => setTimeout(done, 0));
}

function rung(): number[] {
  return contexts.flatMap((context) => context.notes);
}

async function setup() {
  const m = await mountKitchen(DisplayPage, { path: '/kitchen/display' });
  await m.live();
  await m.result('kitchen.settings.get', SETTINGS);
  await m.result(BOARD, board({ cooking: [ticket('t1')] }));
  let read = 1;
  /** The next read of the board brings these tickets. */
  const arrive = async (...ids: string[]) => {
    read += 1;
    await m.result(BOARD, board({ cooking: ['t1', ...ids].map((id) => ticket(id)) }), {}, read);
    await settle();
  };
  return { ...m, arrive };
}

describe('DisplayPage on an iPhone', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    vi.stubGlobal('AudioContext', SafariContext);
  });
  afterEach(async () => {
    // The display's chime awaits the page's first touch from the moment it is made: this touch, with no Web Audio,
    // ends that wait, so a later test's touch opens no audio of this one.
    vi.stubGlobal('AudioContext', undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    touch();
    await settle();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    contexts.length = 0;
  });

  it('rings for each ticket that comes after the screen was touched, when it comes', async () => {
    const s = await setup();
    touch();
    touch();

    await s.arrive('t2');
    expect(rung()).toEqual([880, 1320]);

    await s.arrive('t2', 't3');
    expect(rung()).toEqual([880, 1320, 880, 1320]);
  });

  it('rings once at the first touch for the tickets that came before it, not once for each', async () => {
    const s = await setup();
    await s.arrive('t2');
    await s.arrive('t2', 't3');
    expect(rung()).toEqual([]);

    touch();
    await settle();

    expect(rung()).toEqual([880, 1320]);
  });
});
