// @vitest-environment node
// How a run follows a turn of the panel to its end when the assistant shows several cards, one behind another.
import { describe, expect, it } from 'vitest';

import { cardsSoFar, followTurn, type TurnScreen } from './assistant-turn-end';

/** A panel whose turn shows `cards` cards; `gap` polls pass with no card between one and the next. */
function panelOf(cards: number, gap: number, lateToHide = 0) {
  let clock = 0;
  let heard = cards ? 1 : 0;
  let hidden = 0;
  let stale = 0;
  const answered: number[] = [];
  const screen: TurnScreen = {
    cardShown: async () => stale > 0 || (heard > answered.length && hidden <= 0),
    cardsHeard: async () => heard,
    answer: async () => {
      answered.push(heard);
      stale = lateToHide;
      hidden = gap;
      if (!lateToHide && heard < cards) heard += 1;
    },
    idle: async () => heard === answered.length && stale === 0,
    pause: async () => {
      clock += 250;
      hidden -= 1;
      if (stale > 0 && --stale === 0 && heard < cards) heard += 1;
    },
    now: () => clock,
  };
  return { screen, answered };
}

describe('followTurn', () => {
  it('answers a card that takes the place of the last one at once', async () => {
    const { screen, answered } = panelOf(3, 0);
    expect(await followTurn(screen, 60_000)).toEqual({ cards: 3, ended: true });
    expect(answered).toEqual([1, 2, 3]);
  });

  it('answers a card that comes after a while, and each card once while it takes time to go', async () => {
    const spaced = panelOf(2, 5);
    expect(await followTurn(spaced.screen, 60_000)).toEqual({ cards: 2, ended: true });
    const slow = panelOf(2, 0, 4);
    expect(await followTurn(slow.screen, 60_000)).toEqual({ cards: 2, ended: true });
    expect(slow.answered).toEqual([1, 2]);
  });

  it('ends a turn without cards once it has been idle for two seconds', async () => {
    const { screen } = panelOf(0, 0);
    expect(await followTurn(screen, 60_000)).toEqual({ cards: 0, ended: true });
    expect(screen.now()).toBe(2_000);
  });

  it('says a turn did not end when its card never goes', async () => {
    const { screen } = panelOf(1, 0, Number.POSITIVE_INFINITY);
    expect(await followTurn(screen, 5_000)).toEqual({ cards: 1, ended: false });
  });
});

describe('cardsSoFar', () => {
  it("counts the cards the server announced over the wire", () => {
    expect(cardsSoFar({ browser: false, announced: 2, decided: 1 })).toBe(2);
    expect(cardsSoFar({ browser: false, announced: 1, decided: 1 })).toBe(1);
  });

  it("takes a card on view of the browser's assistant, which the page draws with nothing on the wire, as a new one", () => {
    expect(cardsSoFar({ browser: true, announced: 0, decided: 0 })).toBe(1);
    expect(cardsSoFar({ browser: true, announced: 0, decided: 2 })).toBe(3);
  });
});
