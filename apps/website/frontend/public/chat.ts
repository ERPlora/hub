// The chat's window on the published page: its frame gets the chat page's address the first time the window opens
// (Bootstrap's `show.bs.modal`), so a visit that never opens the chat loads neither its page nor reCAPTCHA.
export function loadChatOnOpen(doc: Document = document): void {
  const dialog = doc.querySelector<HTMLElement>('[data-ep-chat-window]');
  const frame = dialog?.querySelector<HTMLIFrameElement>('iframe[data-src]');
  if (!dialog || !frame) return;
  dialog.addEventListener('show.bs.modal', () => frame.setAttribute('src', frame.dataset.src ?? ''), { once: true });
}
