// The panels this browser keeps on its Home (`dashboard-hub`): every person of this device shares the choice and it does
// not travel to another one. The Home and a screen that puts a panel on it (Reports) share it, so a Home already open
// shows the panel added without reloading.
import { type Ref, shallowRef } from 'vue';

import type { WidgetOut } from '../../../frontend/generated/operation-types/base';
import { activeWidgetKeys, BOARD_STORAGE_KEY } from './home';

const choice = shallowRef<string[] | null>(null);

function stored(): string[] | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(BOARD_STORAGE_KEY) ?? 'null');
    return Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === 'string') : null;
  } catch {
    return null;
  }
}

/** This browser's choice as it kept it, `null` while it chose nothing: the catalogue's defaults show. */
export function loadBoard(): Readonly<Ref<string[] | null>> {
  choice.value = stored();
  return choice;
}

/** Keeps the choice; a browser that refuses to store (private mode, full) keeps it until the page closes. */
export function keepBoard(keys: string[]): void {
  choice.value = keys;
  try {
    localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(keys));
  } catch (error) {
    console.warn('base: could not keep the board in this browser', error);
  }
}

/** Puts `key` at the end of this browser's board; one not chosen yet starts from the catalogue's defaults. */
export async function addToBoard(key: string, catalogue: () => Promise<readonly WidgetOut[]>): Promise<void> {
  const current = loadBoard().value ?? activeWidgetKeys(null, await catalogue());
  if (!current.includes(key)) keepBoard([...current, key]);
}
