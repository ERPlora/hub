// A picker field only keeps the text a person reads («31/12/2026», «9:00 PM»), in the language of the page. The
// assistant is told it as `screen_fill` takes it: `2026-12-31`, `21:00`.

const pad = (n: number): string => String(n).padStart(2, '0');

/** The day or the time `shown` as ISO; what is neither, as it is. */
export function isoOf(kind: 'date' | 'time', shown: string): string {
  const numbers = (shown.match(/\d+/g) ?? []).map(Number);
  if (kind === 'time') {
    if (numbers.length !== 2) return shown;
    const [hour, minute] = numbers;
    const half = /([ap])\.?\s?m/i.exec(shown)?.[1].toLowerCase();
    return `${pad(half ? (hour % 12) + (half === 'p' ? 12 : 0) : hour)}:${pad(minute)}`;
  }
  if (numbers.length !== 3) return shown;
  // Only the order of the parts is read, which no zone changes.
  const parts = new Intl.DateTimeFormat(document.documentElement.lang || 'en', { timeZone: 'UTC' }).formatToParts();
  const order = parts.flatMap(({ type }) => (type === 'literal' ? [] : type));
  const part = (type: 'year' | 'month' | 'day') => pad(numbers[order.indexOf(type)]);
  return `${part('year')}-${part('month')}-${part('day')}`;
}
