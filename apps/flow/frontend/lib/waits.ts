// How long a wait lasts: the document keeps seconds; the editor asks for an amount and its unit.
export type DelayUnit = 'minutes' | 'hours' | 'days';

const UNIT_SECONDS: Record<DelayUnit, number> = { days: 86400, hours: 3600, minutes: 60 };

/** `seconds` in the largest unit it is whole in, or in `unit` when it is whole in it: a 0 is whole in every unit. */
export function delayParts(seconds: number, unit?: DelayUnit): { amount: number; unit: DelayUnit } {
  if (unit && seconds % UNIT_SECONDS[unit] === 0) return { amount: seconds / UNIT_SECONDS[unit], unit };
  for (const whole of ['days', 'hours'] as const) {
    if (seconds % UNIT_SECONDS[whole] === 0) return { amount: seconds / UNIT_SECONDS[whole], unit: whole };
  }
  return { amount: Math.max(1, Math.round(seconds / 60)), unit: 'minutes' };
}

export function secondsOf(amount: number, unit: DelayUnit): number {
  return Math.round(amount * UNIT_SECONDS[unit]);
}
