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
 *  Calendar lays out the events of a day: by start, each one takes the first track already free. */
export function sideBySide(stretches: Stretch[]): Map<string, Across> {
  const sorted = [...stretches].sort((a, b) => a.from - b.from || a.id.localeCompare(b.id));
  const ends: number[] = [];
  const tracks = new Map<string, number>();
  for (const { id, from, to } of sorted) {
    let track = ends.findIndex((end) => end <= from);
    if (track === -1) track = ends.length;
    ends[track] = to;
    tracks.set(id, track);
  }
  const width = 100 / Math.max(1, ends.length);
  return new Map([...tracks].map(([id, track]) => [id, { left: track * width, width }]));
}
