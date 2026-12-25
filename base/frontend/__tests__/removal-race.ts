// A record removed from the screen that follows it races the live notice that it is gone: the notice may arrive before
// the answer to the removal or after it, while the screen leaves the record. The screen is watched all along, so a notice
// painted and taken away again between two looks still counts. Besides what each screen's own test looks for, any inline
// notice painted during the race counts: a screen that removed its record itself has nothing to warn about, neither that
// the record no longer exists nor that it could not be loaded. The notice reaches every live read that names the record,
// not only the screen's own: a panel or another app's block that follows it by its id hears that it is gone too, and first.
import type { OpName } from '@erplora/ui/sdk';

import { errorFrame, type LiveChange, type StreamCall, type WireSub } from '../../../packages/ui/src/sdk/__tests__/live-harness';

export interface RemovalRace {
  net: { onApi: (reply: () => Promise<Response>) => void; lastStream: () => StreamCall; changes: LiveChange[] };
  /** The id of the record the screen removes. */
  record: string;
  /** The code the server's reads answer once the record is gone. */
  code: string;
  /** Live reads that only filter by the record: without it they answer an empty list instead of failing. */
  filtered?: OpName[];
  /** Whether the screen says, now, that its record is gone or could not be loaded. */
  saysGone: () => boolean;
  /** Asks the screen to remove its record; the answer is held until the race sends it. */
  remove: () => Promise<void>;
  /** The body of the answer to the removal. */
  answer: unknown;
  /** Lets the screen take in what just arrived. */
  settle: () => Promise<void>;
  /** Where the screen is mounted. The document is watched too, for what lives in a host of its own on the body. */
  root: Element;
}

const NOTICE = ':is(.inline-feedback, [role="alert"]):not([hidden])';

/** The live reads that fail once the record is gone: the parts of the screen first, the record's own read last. */
function readsOfTheRecord({ net, record, filtered = [] }: RemovalRace): string[] {
  const opened = [...net.lastStream().subs, ...net.changes.flatMap((change) => change.add)];
  const params = (sub: WireSub) => (sub.params ?? {}) as Record<string, unknown>;
  const reads = opened.filter((sub) => Object.values(params(sub)).includes(record) && !filtered.includes(sub.op as OpName));
  if (!reads.length) throw new Error(`no live read names the record ${record}: the race would see nothing`);
  const own = (sub: WireSub) => Number(params(sub).id === record);
  return [...new Set(reads.sort((a, b) => own(a) - own(b)).map((sub) => sub.id))];
}

/** Runs the removal with the live notice arriving first by `first`; whether the screen said its record is gone. */
export async function raceRemoval(first: 'notice' | 'answer', race: RemovalRace): Promise<boolean> {
  const roots = [...new Set([race.root, document.body])];
  const notices = (): Element[] => roots.flatMap((root) => [...root.querySelectorAll(NOTICE)]);
  const already = new Set(notices());
  let seen = false;
  const look = (): void => {
    seen ||= race.saysGone() || notices().some((notice) => !already.has(notice));
  };
  for (const root of roots) new MutationObserver(look).observe(root, { childList: true, subtree: true, attributes: true, characterData: true });
  let answer!: (response: Response) => void;
  race.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
  const reads = readsOfTheRecord(race);
  const notice = async (): Promise<void> => {
    for (const id of reads) {
      race.net.lastStream().push(errorFrame(id, race.code));
      await race.settle();
      look();
    }
  };
  await race.remove();
  if (first === 'notice') await notice();
  answer(Response.json(race.answer));
  await race.settle();
  look();
  if (first === 'answer') await notice();
  look();
  return seen;
}
