// The screen a page worn by the website takes under its bar (`ws-screen`, site.css) shares the page's height with the
// bar, so the bar's menu, opened on a phone, would squeeze it. While the menu is open the screen keeps the height it
// had, and the page scrolls to the rest. Bootstrap's collapse tells when it starts to open and when it has closed.
export function holdScreenUnderMenu(doc: Document = document): void {
  const screen = doc.querySelector<HTMLElement>('.ws-screen');
  if (!screen) return;
  doc.addEventListener('show.bs.collapse', () => {
    screen.style.minBlockSize = `${screen.getBoundingClientRect().height}px`;
  });
  doc.addEventListener('hidden.bs.collapse', () => {
    screen.style.removeProperty('min-block-size');
  });
}
