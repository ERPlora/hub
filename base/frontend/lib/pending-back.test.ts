import { beforeEach, describe, expect, it } from 'vitest';
import type { RouterHistory } from 'vue-router';

import { createPendingBack, type PendingBack } from './pending-back';
import { createQuietSteps } from './quiet-steps';

const [LIST, SHEET] = ['/list', '/sheet'];

/** The browser's history: a step lands a moment after it is asked for, and `popstate` says so. */
class SlowHistory {
  private readonly entries = ['/', LIST, SHEET];
  private at = 2;
  landed: string[] = [];

  get location(): string {
    return this.entries[this.at]!;
  }
  /** The person's button: it has landed by the time anyone hears of it. */
  press(delta: number): void {
    this.at += delta;
  }
  readonly go = (delta: number): void => {
    setTimeout(() => {
      this.press(delta);
      this.landed.push(this.location);
      window.dispatchEvent(new Event('popstate'));
    }, 0);
  };
}

describe('a step the router is still deciding on', () => {
  let history: SlowHistory;
  let pending: PendingBack;
  beforeEach(() => {
    history = new SlowHistory();
    const asRouter = history as unknown as RouterHistory;
    pending = createPendingBack(asRouter, () => SHEET, createQuietSteps(asRouter, history.go));
    history.press(-1);
    pending.told({ delta: -1 });
  });

  it('answered before the browser is back on the screen, it ends on the page under it', async () => {
    pending.hold();
    await pending.release();
    expect(history.landed).toEqual([SHEET, LIST]);
    expect(history.location).toBe(LIST);
    expect(pending.held()).toBe(false);
  });

  it('goes back to the screen once, however many windows open meanwhile', async () => {
    pending.hold();
    pending.hold();
    await pending.release();
    expect(history.landed).toEqual([SHEET, LIST]);
  });

  it('nobody held it: letting go moves nothing', async () => {
    await pending.release();
    expect(history.landed).toEqual([]);
  });

  it('a way to another address that ends first leaves it held', async () => {
    pending.hold();
    await new Promise((resolve) => setTimeout(resolve, 0));
    pending.ended('/elsewhere');
    expect(pending.held()).toBe(true);
    pending.ended(LIST);
    expect(pending.held()).toBe(false);
  });
});
