// The texts the assistant left in boxes of the screen for the person to send: once the assistant sends one itself with a
// write, its box is emptied, as the screen's own Send does, so it is not sent twice.
import { type Field, valueOf } from './fields';
import { typeIn } from './fill';
import { clean } from './layer';

/** Every text in `value`, at any depth. */
function textsIn(value: unknown, found = new Set<string>()): Set<string> {
  if (typeof value === 'string') found.add(clean(value));
  else if (value !== null && typeof value === 'object') Object.values(value).forEach((one) => textsIn(one, found));
  return found;
}

export class Drafts {
  private readonly written = new Map<Field, string>();

  /** The assistant wrote `text` in `box`. */
  wrote(box: Field, text: string): void {
    this.written.set(box, clean(text));
  }

  /** A write that sent `input` ran: each box still holding the text the assistant wrote there, and sent, is emptied. */
  sent(input: unknown): void {
    const texts = textsIn(input);
    for (const [box, text] of this.written) {
      if (box.isConnected && !texts.has(text)) continue;
      if (box.isConnected && clean(String(valueOf(box))) === text) typeIn(box, '');
      this.written.delete(box);
    }
  }
}
