// The browser's Back with a window open over the published page: it closes the window and the visitor stays. Opening the
// window adds a step to the history, the same page again, for that Back to undo. Closed any other way the step stays, and
// the Back that lands under it goes on, so leaving still takes one press.

/** What marks the page's entry with the window's step over it, and that step. */
const WINDOW_STEP = 'chatWindow';
type Mark = 'under' | 'over';

const markOf = (state: unknown): Mark | undefined => (state as { [WINDOW_STEP]?: Mark } | null)?.[WINDOW_STEP];

/** Bootstrap says on `dialog` when it opens and closes; `close` asks it to. */
export function backClosesWindow(dialog: HTMLElement, close: () => void, win: Window): void {
  const { history } = win;
  let open = false;
  dialog.addEventListener('show.bs.modal', () => {
    open = true;
    if (markOf(history.state) === 'over') return;
    history.replaceState({ ...history.state, [WINDOW_STEP]: 'under' }, '');
    history.pushState({ [WINDOW_STEP]: 'over' }, '');
  });
  dialog.addEventListener('hide.bs.modal', () => {
    open = false;
  });
  win.addEventListener('popstate', () => {
    if (markOf(history.state) !== 'under') return;
    // Undone: a «#» followed from here comes back here, and goes no further.
    history.replaceState(null, '');
    if (open) close();
    else history.back();
  });
}
