// The rows a document's table shows for its lines, the same on screen and on paper: each item numbered among the items,
// a section's title and a note across the table, and a section's group closed by its subtotal (the server's) before the
// next section or at the end.
import type { InvoiceLineOut } from '../../../../frontend/generated/operation-types/invoice';

export interface TableLine {
  position: number;
  kind: InvoiceLineOut['kind'];
  description: string;
  subtotal: number | null;
}

export type LineRow<L> =
  | { kind: 'item'; key: string; number: number; line: L }
  | { kind: 'section' | 'note'; key: string; text: string }
  | { kind: 'subtotal'; key: string; amount: number };

export function lineRows<L extends TableLine>(lines: readonly L[]): LineRow<L>[] {
  const rows: LineRow<L>[] = [];
  let section: L | null = null;
  let items = 0;
  const close = (): void => {
    if (section) rows.push({ kind: 'subtotal', key: `subtotal-${section.position}`, amount: section.subtotal ?? 0 });
  };
  for (const line of lines) {
    const key = `line-${line.position}`;
    if (line.kind === 'item') {
      items += 1;
      rows.push({ kind: 'item', key, number: items, line });
      continue;
    }
    if (line.kind === 'section') {
      close();
      section = line;
    }
    rows.push({ kind: line.kind, key, text: line.description });
  }
  close();
  return rows;
}
