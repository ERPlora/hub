/** Something painted down a column of the day, `[from, to)` in minutes. */
export interface Stretch {
  id: string;
  from: number;
  to: number;
}

/** Where it lies across the column, in percent of its width. */
export interface Across {
  left: number;
  width: number;
}

/** Each stretch in a track of its own while it overlaps another, the tracks side by side across the column, as Google
 *  Calendar lays out the events of a day: by start, each one takes the first track already free, and the width is
 *  shared only within each group of stretches that overlap one another, so the rest of the day keeps the whole column. */
export function sideBySide(stretches: Stretch[]): Map<string, Across> {
  const sorted = [...stretches].sort((a, b) => a.from - b.from || a.id.localeCompare(b.id));
  const across = new Map<string, Across>();
  let group: { id: string; track: number }[] = [];
  let ends: number[] = [];
  const close = (): void => {
    const width = 100 / Math.max(1, ends.length);
    for (const { id, track } of group) across.set(id, { left: track * width, width });
  };
  for (const { id, from, to } of sorted) {
    if (ends.every((end) => end <= from)) {
      close();
      group = [];
      ends = [];
    }
    let track = ends.findIndex((end) => end <= from);
    if (track === -1) track = ends.length;
    ends[track] = to;
    group.push({ id, track });
  }
  close();
  return across;
}
