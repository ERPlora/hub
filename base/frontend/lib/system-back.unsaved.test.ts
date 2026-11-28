// BASE-F05 — Android's Back on a window with unsaved changes (hub#1015): it holds the press and asks first, and closes
// the window only on «Discard changes».
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeTopmostLayer, holdUnsavedChanges } from './system-back';
import { freshEachTest, presentOverlay } from '../__tests__/system-back-layers';

freshEachTest();

/** A window's fields inside `overlay`, signed up as holding what the person typed (dirty or not) until it lets go. */
function unsavedWindow(overlay: HTMLElement, opts: { dirty?: boolean; answer?: boolean } = {}) {
  const fields = overlay.appendChild(document.createElement('div'));
  const state = { dirty: opts.dirty ?? true };
  const confirmDiscard = vi.fn(async () => opts.answer ?? false);
  const letGo = holdUnsavedChanges({ inside: () => (fields.isConnected ? fields : null), dirty: () => state.dirty, confirmDiscard });
  return { fields, state, confirmDiscard, letGo };
}

describe('hub#1015 — a window with unsaved changes asks before Back throws them away', () => {
  const windows: (() => void)[] = [];
  const signUp = (...args: Parameters<typeof unsavedWindow>) => {
    const w = unsavedWindow(...args);
    windows.push(w.letGo);
    return w;
  };
  afterEach(() => windows.splice(0).forEach((letGo) => letGo()));

  it('holds the press and asks; «Keep editing» leaves the window open', async () => {
    const modal = presentOverlay('ion-modal');
    const form = signUp(modal, { answer: false });

    await expect(closeTopmostLayer(document, window)).resolves.toBe('held');
    expect(form.confirmDiscard).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(form.confirmDiscard.mock.results[0]?.value).resolves.toBe(false));
    expect(modal.dismiss).not.toHaveBeenCalled();
  });

  // hub#1023: the window's FormModal asks the same question as its `canDismiss` on any dismissal Ionic sees; the shell
  // already asked, so it closes it as who asked (Ionic's role `handler`, which skips `canDismiss`) — never a second one.
  it('«Discard changes» closes the window as who already asked (role `handler`): its own `canDismiss` is not asked again', async () => {
    const modal = presentOverlay('ion-modal');
    signUp(modal, { answer: true });

    await expect(closeTopmostLayer(document, window)).resolves.toBe('held');
    await vi.waitFor(() => expect(modal.dismiss).toHaveBeenCalledWith(undefined, 'handler'));
    expect(modal.dismiss).toHaveBeenCalledTimes(1);
  });

  it('with nothing typed it closes at once, without asking', async () => {
    const modal = presentOverlay('ion-modal');
    const form = signUp(modal, { dirty: false });

    await expect(closeTopmostLayer(document, window)).resolves.toBe('closed');
    expect(modal.dismiss).toHaveBeenCalledWith(undefined, 'backdrop');
    expect(form.confirmDiscard).not.toHaveBeenCalled();
  });

  it('what is typed is read on the press: put back as it was, Back closes without asking', async () => {
    const modal = presentOverlay('ion-modal');
    const form = signUp(modal);
    form.state.dirty = false;

    await expect(closeTopmostLayer(document, window)).resolves.toBe('closed');
    expect(form.confirmDiscard).not.toHaveBeenCalled();
  });

  it('a list or a picker opened on top of the window closes first, without asking', async () => {
    const modal = presentOverlay('ion-modal');
    const form = signUp(modal);
    const picker = presentOverlay('ion-popover');

    await expect(closeTopmostLayer(document, window)).resolves.toBe('closed');
    expect(picker.dismiss).toHaveBeenCalledTimes(1);
    expect(form.confirmDiscard).not.toHaveBeenCalled();
    expect(modal.dismiss).not.toHaveBeenCalled();
  });

  it('a window under another one does not take its Back: the one on top closes', async () => {
    const below = presentOverlay('ion-modal');
    const form = signUp(below);
    const top = presentOverlay('ion-modal');

    await expect(closeTopmostLayer(document, window)).resolves.toBe('closed');
    expect(top.dismiss).toHaveBeenCalledWith(undefined, 'backdrop');
    expect(form.confirmDiscard).not.toHaveBeenCalled();
  });

  it('a window that let go (closed, gone) asks nothing any more', async () => {
    const modal = presentOverlay('ion-modal');
    const form = unsavedWindow(modal);
    form.letGo();

    await expect(closeTopmostLayer(document, window)).resolves.toBe('closed');
    expect(form.confirmDiscard).not.toHaveBeenCalled();
  });

  it('a window that cannot be closed (saving) holds the press without asking', async () => {
    const modal = presentOverlay('ion-modal', { backdropDismiss: false });
    const form = signUp(modal);

    await expect(closeTopmostLayer(document, window)).resolves.toBe('held');
    expect(form.confirmDiscard).not.toHaveBeenCalled();
    expect(modal.dismiss).not.toHaveBeenCalled();
  });

  it('a question that could not be asked leaves the window open and says why in the console', async () => {
    const modal = presentOverlay('ion-modal');
    const form = signUp(modal);
    const failure = new Error('no dialog');
    form.confirmDiscard.mockRejectedValueOnce(failure);
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      await expect(closeTopmostLayer(document, window)).resolves.toBe('held');
      await vi.waitFor(() => expect(logged).toHaveBeenCalledWith('base: could not ask whether to discard the changes', failure));
      expect(modal.dismiss).not.toHaveBeenCalled();
    } finally {
      logged.mockRestore();
    }
  });
});
