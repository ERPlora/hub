// A till, a Sales screen or a time clock stays open for days, and «today» on it has to turn at midnight on the
// business's clock without a reload. Two pieces make it so, and this guard keeps every screen on them:
// - what a screen works out itself (the day a period counts back from, «this month»): `useWallNow` of `lib/zone`, a
//   minute later each minute. `todayIn(zone)` alone, or `todayIn(zone, new Date())`, is the day of that moment and
//   stays there: the Sales screen kept counting yesterday's tickets with it. `todayIn(zone, moment)` of a given
//   moment is fine (the day a quote was answered on);
// - what the server answers about today (the day's figures, what is due, who is away, the hours of a shift): asked
//   again by the shell at the business's midnight (`DayFollower`, beside the pane; its own test).
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { bare, findingsByApp, hubFrontends, linesWhere } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

/** `new Date()` with nothing in it: the device's moment, taken there and then. */
function isNowTakenHere(node: ts.Expression): boolean {
  const expression = bare(node);
  return ts.isNewExpression(expression) && ts.isIdentifier(expression.expression) && expression.expression.text === 'Date' && !expression.arguments?.length;
}

/** A call of `todayIn` that gives the day of the moment it runs at: without a moment, or with the device's taken there. */
function isTodayTakenOnce(node: ts.Node): boolean {
  if (!ts.isCallExpression(node)) return false;
  const callee = bare(node.expression);
  const name = ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : '';
  if (name !== 'todayIn') return false;
  const moment = node.arguments[1];
  return !moment || isNowTakenHere(moment);
}

/** The lines of `text` (the file `file`) where «today» is taken once. */
export function todayTakenOnce(text: string, file: string): number[] {
  return linesWhere(text, file, isTodayTakenOnce);
}

describe('guardrail: «today» on a screen turns at midnight by itself', () => {
  it('catches every way a screen takes «today» once', () => {
    const code = [
      'const today = computed(() => todayIn(zone.value));',
      'const day = todayIn(undefined);',
      'export function current(today = todayIn(undefined)) {}',
      'emit("update", next(todayIn(zone.value, new Date())));',
      'const day = zone.todayIn(business.value?.timezone);',
      'const day = todayIn((zone.value), (new Date()));',
    ].join('\n');
    expect(todayTakenOnce(code, 'probe.ts')).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('lets the business’s clock and the day of a given moment through', () => {
    const code = [
      'const { today } = useWallNow(() => zone.value);',
      'const answered = todayIn(zone.value, new Date(doc.decided_at));',
      'const day = todayIn(zone, instant);',
      'const day = todayIn(options.timeZone, options.now ?? new Date());',
      'return { today: computed(() => todayIn(zone(), clock.value)) };',
    ].join('\n');
    expect(todayTakenOnce(code, 'probe.ts')).toEqual([]);
  });

  it('reads a component’s script blocks at their own lines', () => {
    const component = ['<script setup lang="ts">', "import { todayIn } from './zone';", 'const day = todayIn(zone.value);', '</script>'].join('\n');
    expect(todayTakenOnce(component, 'Probe.vue')).toEqual([3]);
  });

  it('no screen of base or of an app takes «today» once', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: true }), todayTakenOnce)).flat();
    expect(found, 'take «today» from the business’s clock: const { today } = useWallNow(() => zone.value)').toEqual([]);
  }, NO_CLOCK);
});
