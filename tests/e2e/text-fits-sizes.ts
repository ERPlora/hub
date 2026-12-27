// The sizes screens-text-fits.spec.ts measures each screen at, and how a page is set to one: its window, and for the
// largest interface the zoom «My profile» paints.
import type { Page } from '@playwright/test';

import { interfaceSize } from './screen';

export interface Size {
  label: string;
  width: number;
  height: number;
  /** With the assistant's panel docked beside the screen. */
  assistant?: boolean;
  /** The interface size of «My profile», in %: 100 if not given. */
  zoom?: number;
}

/** The three sizes, the tablet at the 800 px a real Android one has upright (a label that fits at 820 may not there), and
 *  the narrowest phone the market still supports: what fits at 375 may not at 320. */
export const SIZES: readonly Size[] = [
  { label: '1440', width: 1440, height: 900 },
  { label: '800', width: 800, height: 1280 },
  { label: '375', width: 375, height: 667 },
  { label: '320', width: 320, height: 568 },
];

/** The commonest Android phone with the interface at its largest, which «My profile» offers: the page keeps 300 px, and
 *  the phone's own rules, those of 340 px and under, do not apply. «Sistema (auto)» was cut there and nowhere else. */
export const LARGEST_INTERFACE: Size = { label: '360-120', width: 360, height: 800, zoom: 120 };

/** The sizes of the nightly walk: those, a tablet of 820, and each tablet with the assistant docked beside the screen. No
 *  window rule changes between 800 and 820, but a box's do: a table shows one more column, the kitchen's bar leaves its
 *  narrow layout. */
const besideAssistant = (size: Size): Size[] => [size, { ...size, label: `${size.label}-assistant`, assistant: true }];
export const NIGHT_SIZES: readonly Size[] = [SIZES[0], ...[SIZES[1], { label: '820', width: 820, height: 1180 }].flatMap(besideAssistant), ...SIZES.slice(2)];

/** The sizes every screen of every app is walked at: those of the night and the largest interface. */
export const WALK_SIZES: readonly Size[] = [...NIGHT_SIZES, LARGEST_INTERFACE];

/** The sizes the window of a «+» is measured at: the three, the phone of 320 and the largest interface, where a rule by
 *  the screen's width still sees 360 px and the window has 300 («27/12/202» in «Nueva reserva», hub#4965). Not beside
 *  the assistant: an open window covers the button that docks it. */
export const WINDOW_SIZES: readonly Size[] = [...SIZES, LARGEST_INTERFACE];

/** A tablet of 11 inches, both ways, where «Automatizaciones» was seen cut in «My apps». */
export const ELEVEN_INCHES: readonly Size[] = [
  { label: '1120', width: 1120, height: 700 },
  { label: '700', width: 700, height: 1120 },
];

/** A tablet turned sideways, where the windows of the till lay out in two columns narrower than a desk's. */
export const SIDEWAYS: Size = { label: '1280', width: 1280, height: 800 };
/** The same with the assistant docked: past the side menu and the panel, the screen keeps about 620 px. */
export const SIDEWAYS_ASSISTANT: Size = { ...SIDEWAYS, label: '1280-assistant', assistant: true };
/** A window one pixel short of the room the website editor needs for its form and its preview side by side. */
export const ONE_SHORT: Size = { label: '1149', width: 1149, height: 800 };

/** The page at `size`: its window, and the interface size it asks for, as the shell paints it. */
export async function atSize(page: Page, size: Size): Promise<void> {
  await page.setViewportSize({ width: size.width, height: size.height });
  await interfaceSize(page, size.zoom ?? 100);
}
