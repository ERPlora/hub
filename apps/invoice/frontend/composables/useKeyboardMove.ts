// Moving a block or a row without a mouse, as Atlassian's and dnd-kit's accessible drag do: Space (or Enter) on its
// handle lifts it, the arrows move it one place, Space drops it and Escape puts it back where it was; leaving the
// handle drops it where it stands (`release`), but not the moment its own move takes the focus away, until the handle
// has it back. Each step is said in `announcement`, for a polite live region.
import { nextTick, shallowRef } from 'vue';

export interface KeyboardMoveOptions<K> {
  position: (item: K) => number;
  size: () => number;
  moveTo: (item: K, index: number) => void;
  /** What the announcement calls the item. */
  name: (item: K) => string;
  say: (key: string, params: Record<string, unknown>) => string;
}

const LIFT_KEYS = new Set([' ', 'Enter']);
const STEPS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1 };

/** What a key on the handle does, `holding` its item or not; `null`: nothing, the key goes on as usual. */
function keyAction(key: string, holding: boolean): 'lift' | 'drop' | 'step' | 'cancel' | null {
  if (LIFT_KEYS.has(key)) return holding ? 'drop' : 'lift';
  if (!holding) return null;
  if (key in STEPS) return 'step';
  return key === 'Escape' ? 'cancel' : null;
}

export function useKeyboardMove<K>(options: KeyboardMoveOptions<K>) {
  const lifted = shallowRef<K | null>(null);
  const announcement = shallowRef('');
  let origin = -1;
  /** Its row is moving: the handle loses the focus for a moment and gets it back once the row is painted. */
  let moving = false;

  function settle(): void {
    moving = true;
    void nextTick(() => (moving = false));
  }

  const where = (item: K) => ({ position: options.position(item) + 1, count: options.size() });

  function lift(item: K): void {
    drop();
    lifted.value = item;
    origin = options.position(item);
    announcement.value = options.say('invoice.sheet.move.lifted', { name: options.name(item) });
  }

  function drop(): void {
    const item = lifted.value;
    if (item === null) return;
    lifted.value = null;
    announcement.value = options.say('invoice.sheet.move.dropped', { name: options.name(item), ...where(item) });
  }

  function cancel(item: K): void {
    options.moveTo(item, origin);
    settle();
    lifted.value = null;
    announcement.value = options.say('invoice.sheet.move.cancelled', { name: options.name(item), position: origin + 1 });
  }

  function step(item: K, delta: number): void {
    const to = Math.min(Math.max(options.position(item) + delta, 0), options.size() - 1);
    options.moveTo(item, to);
    settle();
    announcement.value = options.say('invoice.sheet.move.moved', where(item));
  }

  /** The handle's keys: what it does not use goes on as usual. */
  function onKeydown(item: K, event: KeyboardEvent): void {
    const action = keyAction(event.key, lifted.value === item);
    if (!action) return;
    if (action === 'lift') lift(item);
    else if (action === 'drop') drop();
    else if (action === 'step') step(item, STEPS[event.key]);
    else cancel(item);
    event.preventDefault();
  }

  /** The handle lost the focus. */
  function release(): void {
    if (!moving) drop();
  }

  return { lifted, announcement, onKeydown, drop, release };
}
