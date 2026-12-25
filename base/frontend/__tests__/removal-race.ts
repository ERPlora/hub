// A record removed from the screen that follows it races the live notice that it is gone: the notice may arrive before
// the answer to the removal or after it, while the screen leaves the record. The screen is watched all along, so a notice
// painted and taken away again between two looks still counts. Besides what each screen's own test looks for, any inline
// notice painted during the race counts: a screen that removed its record itself has nothing to warn about, neither that
// the record no longer exists nor that it could not be loaded.

export interface RemovalRace {
  net: { onApi: (reply: () => Promise<Response>) => void };
  /** Whether the screen says, now, that its record is gone or could not be loaded. */
  saysGone: () => boolean;
  /** Asks the screen to remove its record; the answer is held until the race sends it. */
  remove: () => Promise<void>;
  /** Pushes the live notice that the record is gone. */
  notice: () => void;
  /** The body of the answer to the removal. */
  answer: unknown;
  /** Lets the screen take in what just arrived. */
  settle: () => Promise<void>;
  /** Where the screen is mounted. The document is watched too, for what lives in a host of its own on the body. */
  root: Element;
}

const NOTICE = '.inline-feedback:not([hidden])';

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
  const notice = async (): Promise<void> => {
    race.notice();
    await race.settle();
    look();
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
