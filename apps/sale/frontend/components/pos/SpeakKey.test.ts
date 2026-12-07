// The till's «Speak» key (WORKBOOK «Vender»): open the assistant by dictating. Only to whoever may use the assistant
// (`base.view_home`) on a browser that recognises speech; offline it stays, greyed, and a tap says why. A first tap
// listens («Listening…», the key turns «Stop»), a second one stops; the browser itself hears the words, which land in
// the assistant's box after what was written, and the panel opens: the person sees what was understood and sends it.
// Nothing is sent by itself, and nothing passes through the Hub. A refused microphone, an empty dictation and a failure
// are a toast. The dictation is the shared assistant's (`useDictation`): the key only says each reason its way and keeps
// its own offline guard.
import {
  ASSISTANT_ICONS,
  type Assistant,
  createAssistant,
  type Dictation,
  type DictationOptions,
  type DictationProblem,
  installAssistant,
  type TurnBody,
  useDictation,
} from '@erplora/ui/components';
import { type SessionMe, toast, toastWarning } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, ref, toRaw, toValue } from 'vue';

import { EMPLOYEE, mountSale, settle } from '../../__tests__/mount-sale';
import SpeakKey from './SpeakKey.vue';

// The shared assistant's dictation, the real one unless a test swaps it for one it drives (`fakeDictation`).
vi.mock('@erplora/ui/components', async (importOriginal) => {
  const real = await importOriginal<typeof import('@erplora/ui/components')>();
  return { ...real, useDictation: vi.fn(real.useDictation) };
});

/** A cashier who may use the assistant: it answers to whoever sees the Home. */
const CASHIER: SessionMe = { ...EMPLOYEE, permissions: [...EMPLOYEE.permissions, 'base.view_home'] };

function memoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key) => store.get(key) ?? null,
    key: (index) => [...store.keys()][index] ?? null,
    removeItem: (key) => void store.delete(key),
    setItem: (key, value) => void store.set(key, value),
  };
}

let assistant: Assistant;
let posted: TurnBody[];

beforeEach(() => {
  Recognition.last = undefined;
  posted = [];
  assistant = createAssistant({
    storage: memoryStorage(),
    openStorage: memoryStorage(),
    post: async (body: TurnBody) => {
      posted.push(body);
    },
  });
  assistant.forUser('u1');
  installAssistant(assistant);
});

afterEach(() => {
  installAssistant(undefined);
  // Back to the real dictation, also when a swapped one was never taken.
  vi.mocked(useDictation).mockReset();
  vi.restoreAllMocks();
});

/** The dictation swapped for one the test drives, for the next key that mounts: its `toggle` and `cancel` are spies,
 *  `recording` says whether it records, and `problem` says a reason as the dictation would. */
function fakeDictation(options: { recording?: boolean } = {}) {
  let given: DictationOptions = {};
  const recording = ref(options.recording ?? false);
  const fake = {
    available: computed(() => true),
    recording: computed(() => recording.value),
    starting: ref(false),
    toggle: vi.fn(),
    cancel: vi.fn(),
  };
  vi.mocked(useDictation).mockImplementationOnce((options = {}) => {
    given = options;
    return fake as Dictation;
  });
  return { ...fake, given: () => given, problem: (reason: DictationProblem) => given.onProblem?.(reason) };
}

/** The browser's speech recognition, as the test drives it. */
class Recognition {
  static last: Recognition | undefined;
  lang = '';
  continuous = false;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error?: string }) => void) | null = null;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null =
    null;
  starts = 0;
  stops = 0;
  aborts = 0;

  constructor() {
    Recognition.last = this;
  }
  start(): void {
    this.starts += 1;
  }
  stop(): void {
    this.stops += 1;
  }
  abort(): void {
    this.aborts += 1;
  }
  /** The browser begins to listen. */
  listen(): void {
    this.onstart?.();
  }
  /** It heard `words`, once it is sure of them. */
  hear(words: string): void {
    this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: words } }] });
  }
}

/** The recognition the key asked for last; it fails the test when the key asked for none. */
function asked(): Recognition {
  if (!Recognition.last) throw new Error('The key asked the browser for no dictation');
  return Recognition.last;
}

function microphone() {
  return { SpeechRecognition: Recognition };
}

/** The button a screen reader meets: the native one `ion-button` draws in its shadow root once it has loaded. */
function nativeOf(el: Element): Promise<HTMLButtonElement> {
  return vi.waitFor(() => {
    const native = el.shadowRoot?.querySelector('button');
    if (!native) throw new Error('the key drew no native button');
    return native;
  });
}

/** The icon a key paints: `ion-icon`'s `src` is a property, not an attribute. */
const iconOf = (el: Element): string | undefined => (el.querySelector('ion-icon') as (HTMLElement & { src?: string }) | null)?.src;

interface Options {
  voice?: object;
  session?: SessionMe;
  locale?: 'en' | 'es';
  /** In the document, so Ionic loads the key and draws its native button. */
  attachTo?: HTMLElement;
}

async function key(options: Options = {}) {
  const m = await mountSale(SpeakKey, {
    props: { voice: options.voice ?? microphone() },
    session: options.session ?? CASHIER,
    locale: options.locale ?? 'es',
    attachTo: options.attachTo,
  });
  const button = () => m.find('pos-speak');
  const press = async () => {
    await button().trigger('click');
    await settle();
  };
  const calls = () => m.sent().filter((call) => call.path.startsWith('/api/assistant'));
  /** The key is its icon alone: what it says is its accessible name. */
  const accessibleName = () => button().attributes('aria-label');
  return { ...m, button, press, calls, accessibleName };
}

describe('SpeakKey: who sees it', () => {
  it('shows the microphone alone, named «Hablar», to whoever may use the assistant on a browser that recognises speech', async () => {
    const k = await key();
    expect(k.button().exists()).toBe(true);
    expect(k.button().element.tagName.toLowerCase()).toBe('ion-button');
    expect(k.button().text()).toBe('');
    expect(k.accessibleName()).toBe('Hablar');
    expect(k.button().attributes('title')).toBe('Hablar');
    expect(k.button().attributes('aria-pressed')).toBe('false');
    // The assistant composer's own microphone.
    expect(iconOf(k.button().element)).toBe(ASSISTANT_ICONS.mic);
  });

  it('speaks English: «Speak»', async () => {
    const k = await key({ locale: 'en' });
    expect(k.accessibleName()).toBe('Speak');
  });

  it('is not there for a person who may not use the assistant', async () => {
    const k = await key({ session: EMPLOYEE });
    expect(k.button().exists()).toBe(false);
  });

  it('is not there where the browser has no speech recognition', async () => {
    const k = await key({ voice: {} });
    expect(k.button().exists()).toBe(false);
  });
});

describe('SpeakKey: dictating into the assistant', () => {
  it('listens, stops on the second tap, and leaves the words in the box with the panel open: nothing is sent, nothing reaches the Hub', async () => {
    const k = await key();
    assistant.state.draft = 'y luego';
    await k.press();
    asked().listen();
    await settle();
    expect(k.button().text()).toBe('');
    expect(k.accessibleName()).toBe('Parar');
    expect(k.button().attributes('title')).toBe('Parar');
    expect(k.button().attributes('aria-pressed')).toBe('true');
    expect(iconOf(k.button().element)).toBe(ASSISTANT_ICONS.stop);
    expect(k.find('pos-speak-status').text()).toBe('Escuchando…');
    expect(assistant.state.open).toBe(false);

    asked().hear('cobra la mesa 4');
    await k.press();
    expect(asked().stops).toBe(1);
    asked().onend?.();
    await settle();
    expect(assistant.state.draft).toBe('y luego cobra la mesa 4');
    expect(assistant.state.open).toBe(true);
    expect(posted).toEqual([]);
    expect(assistant.state.thread.bubbles).toEqual([]);
    expect(k.calls()).toEqual([]);
    expect(k.accessibleName()).toBe('Hablar');
    expect(k.find('pos-speak-status').exists()).toBe(false);
    expect(toast).not.toHaveBeenCalled();
    expect(toastWarning).not.toHaveBeenCalled();
  });

  it('takes no tap while the browser asks for the microphone', async () => {
    const k = await key();
    await k.press();
    await k.press();
    expect(asked().starts).toBe(1);
    asked().listen();
    await settle();
    expect(k.accessibleName()).toBe('Parar');
  });

  it('an empty dictation is a toast: the box and the panel stay as they were', async () => {
    const k = await key();
    await k.press();
    asked().listen();
    asked().onend?.();
    await settle();
    expect(toast).toHaveBeenCalledWith({ message: 'No se ha oído nada. Inténtalo de nuevo más cerca del micrófono.', tone: 'warning' });
    expect(assistant.state.draft).toBe('');
    expect(assistant.state.open).toBe(false);
  });

  it('a failed transcription is a toast and opens nothing', async () => {
    const k = await key();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await k.press();
    asked().onerror?.({ error: 'network' });
    asked().onend?.();
    await settle();
    expect(toast).toHaveBeenCalledWith({ message: 'No se ha podido transcribir el audio. Inténtalo de nuevo.', tone: 'error' });
    expect(assistant.state.open).toBe(false);
    expect(k.accessibleName()).toBe('Hablar');
  });

  it('a microphone the browser refuses is a toast that says how to allow it', async () => {
    const k = await key();
    await k.press();
    asked().onerror?.({ error: 'not-allowed' });
    asked().onend?.();
    await settle();
    expect(toast).toHaveBeenCalledWith({ message: 'El acceso al micrófono está denegado. Permítelo en tu navegador para hablar.', tone: 'warning' });
    expect(k.accessibleName()).toBe('Hablar');
    expect(k.find('pos-speak-status').exists()).toBe(false);
  });

  // The installed app (Android, Windows) has no browser bar: there a refused microphone is allowed again in the
  // device's settings (as the assistant's composer, BASE-F94). Tauri does not run here: its bridge is simulated.
  it('a microphone refused inside the installed app is a toast that points to the device settings', async () => {
    const win = window as unknown as { __TAURI__?: unknown };
    const refusal = async (locale: 'en' | 'es') => {
      const k = await key({ locale });
      await k.press();
      asked().onerror?.({ error: 'service-not-allowed' });
      asked().onend?.();
      await settle();
      expect(k.find('pos-speak-status').exists()).toBe(false);
      k.wrapper.unmount();
    };
    win.__TAURI__ = { core: { invoke: vi.fn(async () => null) } };
    try {
      await refusal('es');
      expect(toast).toHaveBeenLastCalledWith({ message: 'El acceso al micrófono está denegado. Permítelo en los ajustes del dispositivo para hablar.', tone: 'warning' });
      await refusal('en');
      expect(toast).toHaveBeenLastCalledWith({ message: 'Microphone access is blocked. Allow it in your device settings to speak.', tone: 'warning' });
    } finally {
      delete win.__TAURI__;
    }
    await refusal('en');
    expect(toast).toHaveBeenLastCalledWith({ message: 'Microphone access is blocked. Allow it in your browser to speak.', tone: 'warning' });
  });

  it('leaving the till while it listens ends the dictation, and what it hears from then on is not written', async () => {
    const k = await key();
    await k.press();
    asked().listen();
    asked().hear('cobra la');
    k.wrapper.unmount();
    asked().hear(' mesa 4');
    asked().onend?.();
    await settle();
    expect(asked().aborts).toBe(1);
    expect([assistant.state.draft, assistant.state.open]).toEqual(['cobra la', true]);
    expect(k.calls()).toEqual([]);
  });
});

describe('SpeakKey: without connection', () => {
  it('stays greyed, and a tap says why instead of recording; back online it records again', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const k = await key();
    expect(k.button().attributes('aria-disabled')).toBe('true');
    expect(k.button().attributes('title')).toBe('Sin conexión: para hablar con el asistente hace falta internet.');
    await k.press();
    // The browser was never asked to listen.
    expect(Recognition.last?.starts ?? 0).toBe(0);
    expect(toastWarning).toHaveBeenCalledWith('Sin conexión: para hablar con el asistente hace falta internet.');

    online.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    await settle();
    expect(k.button().attributes('aria-disabled')).toBe('false');
    await k.press();
    expect(asked().starts).toBe(1);
    asked().listen();
    await settle();
    await k.press();
    expect(asked().stops).toBe(1);
  });

  // Ionic copies the key's `aria-*` to its native button only when it loads: what changes afterwards is the key's to
  // bring along, or a screen reader keeps announcing the state it had when the till opened.
  it('a screen reader hears it greyed while offline and pressed while it records, as the connection comes and goes', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    const k = await key({ attachTo: document.body });
    const native = await nativeOf(k.button().element);
    const greyed = () => native.getAttribute('aria-disabled') === 'true';
    const connection = async (up: boolean) => {
      online.mockReturnValue(up);
      window.dispatchEvent(new Event(up ? 'online' : 'offline'));
      await settle();
    };
    expect([greyed(), native.getAttribute('aria-pressed')]).toEqual([false, 'false']);

    await connection(false);
    expect(greyed()).toBe(true);
    await connection(true);
    expect(greyed()).toBe(false);

    await k.press();
    asked().listen();
    await settle();
    expect(native.getAttribute('aria-pressed')).toBe('true');
    // A recording can always be stopped: offline it is not greyed until it stops.
    await connection(false);
    expect(greyed()).toBe(false);
    await k.press();
    expect([greyed(), native.getAttribute('aria-pressed')]).toEqual([true, 'false']);
  });

  // Ionic takes the host's `aria-disabled` away when it loads, so the grey hangs on `data-aria-disabled`, which stays.
  it('opened offline, the key is greyed for the eye as well as for a screen reader', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const k = await key({ attachTo: document.body });
    const native = await nativeOf(k.button().element);
    expect(native.getAttribute('aria-disabled')).toBe('true');
    expect(k.button().attributes('data-aria-disabled')).toBe('true');
  });

  it('a dictation stopped once the connection is gone is thrown away, and a toast says why', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    const k = await key();
    await k.press();
    asked().listen();
    online.mockReturnValue(false);
    window.dispatchEvent(new Event('offline'));
    await settle();
    // A recording can always be stopped: the key is not greyed while it records.
    expect(k.button().attributes('aria-disabled')).toBe('false');
    await k.press();
    expect(asked().aborts).toBe(1);
    expect(k.calls()).toEqual([]);
    expect(assistant.state.draft).toBe('');
    expect(toastWarning).toHaveBeenCalledWith('Sin conexión: para hablar con el asistente hace falta internet.');
    expect(k.accessibleName()).toBe('Hablar');
    expect(k.button().attributes('aria-disabled')).toBe('true');
  });
});

// The dictation lives once, in the shared assistant; the key only says each reason its way and keeps its offline guard.
describe("SpeakKey: base's dictation", () => {
  it("is base's useDictation, on the key's speech recognition: a tap is its toggle", async () => {
    const dictation = fakeDictation();
    const voice = microphone();
    const k = await key({ voice });
    expect(useDictation).toHaveBeenCalledTimes(1);
    // The same speech recognition (the mounted props wrap it in a reactive proxy).
    expect(toRaw(toValue(dictation.given().voice))).toBe(voice);
    await k.press();
    expect(dictation.toggle).toHaveBeenCalledTimes(1);
    expect(Recognition.last?.starts ?? 0).toBe(0);
  });

  it("says each of base's reasons with the till's own text", async () => {
    const dictation = fakeDictation();
    await key();
    for (const [reason, text, tone] of [
      ['denied', 'El acceso al micrófono está denegado. Permítelo en tu navegador para hablar.', 'warning'],
      ['deniedInApp', 'El acceso al micrófono está denegado. Permítelo en los ajustes del dispositivo para hablar.', 'warning'],
      ['empty', 'No se ha oído nada. Inténtalo de nuevo más cerca del micrófono.', 'warning'],
      ['failed', 'No se ha podido transcribir el audio. Inténtalo de nuevo.', 'error'],
    ] as const) {
      dictation.problem(reason);
      expect(toast).toHaveBeenLastCalledWith({ message: text, tone });
    }
    expect(toast).toHaveBeenCalledTimes(4);
  });

  it("offline, stopping a recording is base's cancel, never its toggle", async () => {
    const dictation = fakeDictation({ recording: true });
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const k = await key();
    expect(k.button().attributes('aria-disabled')).toBe('false');
    await k.press();
    expect(dictation.cancel).toHaveBeenCalledTimes(1);
    expect(dictation.toggle).not.toHaveBeenCalled();
    expect(toastWarning).toHaveBeenCalledWith('Sin conexión: para hablar con el asistente hace falta internet.');
  });

  it("offline and not recording, a tap reaches neither base's toggle nor its cancel", async () => {
    const dictation = fakeDictation();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const k = await key();
    await k.press();
    expect([dictation.toggle.mock.calls.length, dictation.cancel.mock.calls.length]).toEqual([0, 0]);
    expect(toastWarning).toHaveBeenCalledWith('Sin conexión: para hablar con el asistente hace falta internet.');
  });
});
