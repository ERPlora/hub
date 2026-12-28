// Ionic's `ion-range` says its new value as the finger lifts, and the browser makes the click of that tap afterwards,
// where the finger was. When the change moves the page (the interface size), that click lands on whatever the page put
// under the finger. Called as the control changes, `keepTapOn` stops that click unless it lands on the control. Only
// the next click is weighed, and a new touch or a key ends the watch: what comes then is the person's own. A click of
// the keyboard, a screen reader or a mouse (whose click lands where it was pressed) is never stopped.
const NEW_GESTURE = ['pointerdown', 'keydown'] as const;

const byTouch = (event: Event): boolean => {
  const { pointerType } = event as PointerEvent;
  return pointerType === 'touch' || pointerType === 'pen';
};

export function keepTapOn(control: Element): void {
  const stop = (): void => {
    document.removeEventListener('click', weigh, true);
    for (const type of NEW_GESTURE) document.removeEventListener(type, stop, true);
  };
  function weigh(event: Event): void {
    stop();
    if (!byTouch(event) || (event.target instanceof Node && control.contains(event.target))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  document.addEventListener('click', weigh, true);
  for (const type of NEW_GESTURE) document.addEventListener(type, stop, true);
}
