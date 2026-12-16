// The topbar's chat window: the bar's button only asks for it (on a narrow page the button lives in the «⋮», only while
// the menu is open), and the chat's piece beside the pane, which outlives the menu, shows it.
import { afterEach, describe, expect, it } from 'vitest';

import { barWindowOpen, openBarWindow } from './bar-window';

afterEach(() => {
  barWindowOpen.value = false;
});

describe('the topbar’s chat window', () => {
  it('is closed until the bar’s button asks for it, and stays open once asked again', () => {
    expect(barWindowOpen.value).toBe(false);
    openBarWindow();
    expect(barWindowOpen.value).toBe(true);
    openBarWindow();
    expect(barWindowOpen.value).toBe(true);
  });
});
