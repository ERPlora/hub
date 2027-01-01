import { appOf } from './journey-screens';

/** A screen of the walk of the windows: how many things it pressed there, and how many windows came. */
export interface Walked {
  address: string;
  pressed: number;
  windows: number;
}

/** The apps with something to press on a list whose walk opened no window: it measured nothing there. */
export function appsWithoutWindows(walked: readonly Walked[]): string[] {
  const windows = new Map<string, number>();
  for (const screen of walked.filter(({ pressed }) => pressed)) windows.set(appOf(screen.address), (windows.get(appOf(screen.address)) ?? 0) + screen.windows);
  return [...windows].filter(([, count]) => !count).map(([app]) => app);
}
