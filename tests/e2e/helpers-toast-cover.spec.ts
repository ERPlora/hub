// flow: ninguno — FIX tests/e2e (the room `coverOf` of toast-cover.ts reads for a toast that lets taps through; hub#3019)
// A toast with no band clear of the screen's controls within its stretch keeps its place and lets taps through, and
// toast-clear-of-controls.spec.ts fails it when `coverOf` says there was room. The room is a run of rows read every few
// pixels with no control under them: counted as rows times the step, a run reads one step longer than the gap it spans,
// so a gap 66 px high between two buttons, under a toast of 56 px that keeps 12 px from them, read as room. These pages
// stand in for the two screens where it was seen, a stack at each edge with one toast that lets taps through: under the
// bottom one a button and another above it; under the top one a bar's button and a field just below, and nothing more
// within its stretch. A gap 1 or 2 px short of the 68 px the toast needs is no room; one of 68 px is room where the shell
// finds it, at the end of the stretch, and one of 69 px between two buttons, whose edges the run is read from inside.
import { expect, test } from '@playwright/test';

import { coverOf, type Edge } from './toast-cover';

interface Place {
  top: number;
  left: number;
  width: number;
  height: number;
}

const box = ({ top, left, width, height }: Place): string =>
  `position: absolute; box-sizing: border-box; margin: 0; top: ${top}px; left: ${left}px; width: ${width}px; height: ${height}px;`;

/** A window with `buttons` and the shell's stack at `edge`, letting taps through, with one toast whose body is `pill`;
 *  the stack spans the window from 12 px below its top to 16 px above its foot, as the shell's does. */
const screen = (edge: Edge, pill: Place, buttons: Place[]) => `
  <body style="margin: 0">
    ${buttons.map((place, n) => `<button style="${box(place)}">Button ${n + 1}</button>`).join('')}
    <section data-testid="toast-stack" data-position="${edge}" class="is-see-through"
      style="position: fixed; top: 12px; bottom: 16px; left: 0; right: 0; pointer-events: none">
      <div data-testid="toast" style="${box({ ...pill, top: pill.top - 12 })}">
        <div class="ep-toast__body" style="height: ${pill.height}px">Fila quitada</div>
      </div>
    </section>
  </body>`;

/** A phone at the foot of a screen: the toast above the bottom bar, a button under it and another higher up. */
const PHONE = { width: 375, height: 667 };
const BOTTOM_PILL = { top: 539, left: 16, width: 343, height: 56 };
const UNDER_IT = { top: 524, left: 16, width: 343, height: 44 };

/** A tablet as a screen opens: the toast at the top edge on the bar's button, a field below it. */
const TABLET = { width: 820, height: 1180 };
const TOP_PILL = { top: 12, left: 215, width: 390, height: 56 };
const BAR_BUTTON = { top: 10, left: 560, width: 40, height: 40 };

const CASES = [
  { what: 'a gap of 66 px between two buttons under the toast at the bottom', size: PHONE, edge: 'bottom', pill: BOTTOM_PILL, buttons: [UNDER_IT, { top: 414, left: 16, width: 343, height: 44 }], room: false },
  { what: 'a gap of 69 px between two buttons under the toast at the bottom', size: PHONE, edge: 'bottom', pill: BOTTOM_PILL, buttons: [UNDER_IT, { top: 411, left: 16, width: 343, height: 44 }], room: true },
  { what: '67 px from a field to the end of the stretch of the toast at the top', size: TABLET, edge: 'top', pill: TOP_PILL, buttons: [BAR_BUTTON, { top: 65, left: 19, width: 441, height: 56 }], room: false },
  { what: '68 px from a field to the end of the stretch of the toast at the top', size: TABLET, edge: 'top', pill: TOP_PILL, buttons: [BAR_BUTTON, { top: 65, left: 19, width: 441, height: 55 }], room: true },
] as const;

for (const { what, size, edge, pill, buttons, room } of CASES) {
  test(`coverOf reads ${room ? 'room' : 'no room'} in ${what}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.setContent(screen(edge, pill, [...buttons]));
    const cover = await coverOf(page, edge);
    expect(cover.covered.length, 'the toast lies on a button').toBeGreaterThan(0);
    expect(cover.seeThrough).toBe(true);
    expect(cover.room).toBe(room);
  });
}
