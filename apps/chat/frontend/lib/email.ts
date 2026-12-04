// The browser's own judgement of an email address (an `<input type="email">`), so the page does not keep a rule of its
// own; the server checks it again when the first message arrives.

export function isEmailAddress(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const field = document.createElement('input');
  field.type = 'email';
  field.value = trimmed;
  return field.checkValidity();
}
