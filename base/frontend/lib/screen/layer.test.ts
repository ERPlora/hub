// What a person has in front: the window on top or, without one, the page Ionic shows; never the pages it keeps below,
// a closed window or the assistant's own.
import { FormModal } from '@erplora/ui/components';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';

import { mountScreen, settle } from './__tests__/screen';
import { clean, isSeen, settled, topLayer, until } from './layer';

vi.mock('@ionic/vue', async (importOriginal) => (await import('./__tests__/overlay-elements')).ionicWithOverlayElements(importOriginal));

// Elements are compared by identity: a failing `toBe` of two would print both documents.
const booking = (open: boolean, testid = 'booking') =>
  h(FormModal, { open, title: 'New booking', submitLabel: 'Save', testid }, () => h('p', 'The form'));

describe('topLayer', () => {
  it('is the page shown, not the one Ionic keeps hidden below it', async () => {
    const { page } = await mountScreen(() => h('p', 'Bookings'));
    expect(topLayer() === page).toBe(true);
  });

  it('is the open window over the page, and the page again once the window is closed', async () => {
    const open = ref(true);
    const { page } = await mountScreen(() => booking(open.value));
    expect(topLayer()?.matches('ion-modal.ep-form-modal')).toBe(true);
    expect(topLayer()?.textContent).toContain('The form');
    open.value = false;
    await settle();
    expect(topLayer() === page).toBe(true);
  });

  it('never is a window Ionic marked closed nor one of the assistant', async () => {
    const { page } = await mountScreen(() => [booking(true, 'assistant-confirm')]);
    expect(topLayer() === page).toBe(true);
    const hidden = document.createElement('ion-modal');
    hidden.className = 'overlay-hidden';
    hidden.innerHTML = '<p>Gone</p>';
    document.body.append(hidden);
    expect(topLayer() === page).toBe(true);
  });

  it('of two windows, is the one Ionic stacks on top', async () => {
    await mountScreen(() => h('p', 'Bookings'));
    const lower = Object.assign(document.createElement('ion-modal'), { innerHTML: '<p>Lower</p>' });
    const upper = Object.assign(document.createElement('ion-alert'), { innerHTML: '<p>Upper</p>' });
    upper.style.zIndex = '20002';
    lower.style.zIndex = '20003';
    document.body.append(upper, lower);
    expect(topLayer() === lower).toBe(true);
  });

  it('is nothing with no page open', () => {
    expect(topLayer()).toBeNull();
  });
});

describe('isSeen', () => {
  it('tells what is painted from what is hidden', async () => {
    const { page } = await mountScreen(() => [h('p', { id: 'shown' }, 'Shown'), h('p', { id: 'hidden', style: 'display: none' }, 'Hidden')]);
    expect([isSeen(page.querySelector('#shown')!), isSeen(page.querySelector('#hidden')!)]).toEqual([true, false]);
  });
});

describe('clean', () => {
  it('leaves the words in one line, with single spaces', () => {
    expect([clean('  New\n   booking \t'), clean(null), clean(undefined)]).toEqual(['New booking', '', '']);
  });
});

describe('settled', () => {
  afterEach(() => vi.useRealTimers());

  /** Whether `settled()` has ended after each of `steps` ms. */
  async function endsAfter(steps: number[]): Promise<boolean[]> {
    let done = false;
    void settled().then(() => (done = true));
    const seen: boolean[] = [];
    for (const step of steps) {
      await vi.advanceTimersByTimeAsync(step);
      seen.push(done);
    }
    return seen;
  }

  it('ends a short silence after the screen stopped changing, with no fixed wait', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    await mountScreen(() => h('p', 'Bookings'));
    expect(await endsAfter([100, 100])).toEqual([false, true]);
  });

  it('waits for what still changes on the screen, then the short silence', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    const { page } = await mountScreen(() => h('p', 'Bookings'));
    setTimeout(() => page.append('Loaded'), 100);
    expect(await endsAfter([200, 100])).toEqual([false, true]);
  });

  it('waits while something on the screen is moving, as a window or a page sliding in, but not for what turns forever', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    await mountScreen(() => h('p', 'Bookings'));
    const sliding = { playState: 'running', effect: { getComputedTiming: () => ({ endTime: 280 }) } };
    const turning = { playState: 'running', effect: { getComputedTiming: () => ({ endTime: Infinity }) } };
    Object.defineProperty(document, 'getAnimations', { configurable: true, value: () => [turning, sliding] });
    try {
      let done = false;
      void settled().then(() => (done = true));
      await vi.advanceTimersByTimeAsync(400);
      expect(done).toBe(false);
      sliding.playState = 'finished';
      await vi.advanceTimersByTimeAsync(200);
      expect(done).toBe(true);
    } finally {
      Reflect.deleteProperty(document, 'getAnimations');
    }
  });

  it('waits while the screen shows it is loading, up to a limit', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    await mountScreen(() => h('ion-spinner'));
    expect(await endsAfter([3000, 3500])).toEqual([false, true]);
  });
});

describe('until', () => {
  afterEach(() => vi.useRealTimers());

  it('ends within a frame of what it waits for holding', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    let holds = false;
    setTimeout(() => (holds = true), 10);
    let done = false;
    void until(() => holds, 1000).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(30);
    expect(done).toBe(true);
  });
});
