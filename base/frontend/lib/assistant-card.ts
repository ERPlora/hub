// The card of a write of the assistant that works from the browser: the sentence the model wrote for the person and,
// below, every datum that is really sent, so the person can check that both say the same.
import { type AssistantCard, assistantMessages, formatDateTime, formatTimeOfDay } from '@erplora/ui/components';

export interface CardOf {
  operation: string;
  app: string;
  app_name: string;
  input: Record<string, unknown>;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

/** A day, an hour or a moment in the language of the person; any other text, as it is. */
function textOf(text: string, zone: string | undefined): string {
  const language = document.documentElement.lang || 'en';
  if (DAY.test(text)) return formatDateTime(text, language, { only: 'day', timeZone: 'UTC' });
  const moment = MOMENT.exec(text);
  if (!moment) return formatTimeOfDay(text, language);
  // With no zone it is already the hour of the clock: read and written in the same one, it does not move.
  return moment[1] ? formatDateTime(text, language, { timeZone: zone }) : formatDateTime(`${text}Z`, language, { timeZone: 'UTC' });
}

function yesOrNo(value: boolean): string {
  const language = document.documentElement.lang.split('-')[0];
  const words = (Object.hasOwn(assistantMessages, language) ? assistantMessages[language as 'en'] : assistantMessages.en).assistant.card;
  return value ? words.yes : words.no;
}

function valueOf(value: unknown, zone: string | undefined): string {
  if (typeof value === 'boolean') return yesOrNo(value);
  if (typeof value === 'string') return textOf(value, zone) || '—';
  if (Array.isArray(value)) return value.map((item) => valueOf(item, zone)).join(', ') || '—';
  if (value !== null && typeof value === 'object') return linesOf(value as CardOf['input'], zone).join(' · ') || '—';
  return String(value ?? '—');
}

/** `guest_phone` → `Guest phone`. */
function nameOf(field: string): string {
  const words = field.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function linesOf(input: CardOf['input'], zone: string | undefined): string[] {
  return Object.entries(input).map(([name, value]) => `${nameOf(name)}: ${valueOf(value, zone)}`);
}

/** The card: `summary` in one line and, below, the lines of what is sent, with its moments on the clock of `zone`. */
export function writeCard({ operation, app, app_name, input }: CardOf, summary: string, zone: string | undefined): AssistantCard {
  const sentence = summary.replace(/\s+/g, ' ').trim();
  const lines = linesOf(input, zone);
  const value = [sentence, ...(lines.length ? ['', ...lines] : [])].join('\n');
  return {
    operation,
    app,
    app_name,
    action: operation.split('.').at(-1) ?? '',
    risk: 'normal',
    fields: [{ name: 'summary', label: '', kind: 'text', value }],
    count: null,
    confirm_word: '',
    blocked: false,
  };
}
