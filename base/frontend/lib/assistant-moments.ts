// The moments of what an operation answered, on the clock of the business, as the server tells them in the other mode
// (`_told` of live.assistant): the model repeats the hour it reads, so it never has to work it out.
import { wallClockIn } from './zone';

/** A moment as the API writes it; from the year 1000, the first the browser's calendar writes with four digits. */
const MOMENT = /^([1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2})(:\d{2}(?:\.\d+)?)Z$/;
const MINUTE_MS = 60_000;

const pad = (n: number): string => String(n).padStart(2, '0');

/** `2026-12-31T07:17:06Z` → `2026-12-31T08:17:06+01:00`: the same moment, which the API takes back. */
function momentOf(text: string, zone: string | undefined): string {
  const [, minute, seconds] = MOMENT.exec(text) ?? [];
  const at = minute ? Date.parse(`${minute}Z`) : NaN;
  if (Number.isNaN(at)) return text;
  const clock = wallClockIn(zone, at);
  const ahead = (Date.parse(`${clock}Z`) - at) / MINUTE_MS;
  const [hours, minutes] = [Math.floor(Math.abs(ahead) / 60), Math.abs(ahead) % 60];
  return `${clock}${seconds}${ahead < 0 ? '-' : '+'}${pad(hours)}:${pad(minutes)}`;
}

/** `value`, data as JSON, with every moment in UTC at any depth on the clock of `zone`; the device's while it is not
 *  known. */
export function inBusinessTime(value: unknown, zone: string | undefined): unknown {
  if (typeof value === 'string') return momentOf(value, zone);
  if (Array.isArray(value)) return value.map((item) => inBusinessTime(item, zone));
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, inBusinessTime(item, zone)]));
}
