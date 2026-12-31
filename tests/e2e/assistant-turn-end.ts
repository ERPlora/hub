// A turn of the assistant's panel followed to its end: each card it shows is answered once, also the one that takes the
// place of the last at once, and the turn has ended when the panel is idle for a while with no card. Pure but for the
// screen it is given (assistant-real.ts), so Vitest proves it (assistant-turn-end.test.ts).

/** The panel as a run sees it. */
export interface TurnScreen {
  cardShown: () => Promise<boolean>;
  /** The cards the turn has brought so far, from what came over the wire. */
  cardsHeard: () => Promise<number>;
  /** Confirms or cancels the card shown. */
  answer: () => Promise<void>;
  /** Whether a new message could be sent. */
  idle: () => Promise<boolean>;
  pause: () => Promise<void>;
  now: () => number;
}

/** A follow-up round shows «Stop» again at once: idle for longer than this, the turn has ended. */
const IDLE_MS = 2_000;

/** How many cards the turn showed, each one answered, and whether it ended within `limitMs`. */
export async function followTurn(screen: TurnScreen, limitMs: number): Promise<{ cards: number; ended: boolean }> {
  const deadline = screen.now() + limitMs;
  let cards = 0;
  let idleSince: number | null = null;
  while (screen.now() < deadline) {
    if (await screen.cardShown()) {
      idleSince = null;
      const heard = await screen.cardsHeard();
      if (heard > cards) {
        await screen.answer();
        cards = heard;
        continue;
      }
    } else if (await screen.idle()) {
      idleSince ??= screen.now();
      if (screen.now() - idleSince >= IDLE_MS) return { cards, ended: true };
    } else {
      idleSince = null;
    }
    await screen.pause();
  }
  return { cards, ended: false };
}

/** The cards a turn has brought so far: the ones the server announced over the wire; the browser's assistant draws its
 *  card in the page with nothing on the wire, so one on view is a new card (the one decided has gone by then). */
export function cardsSoFar(turn: { browser: boolean; announced: number; decided: number }): number {
  return turn.browser ? turn.decided + 1 : turn.announced;
}
