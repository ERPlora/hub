// Addresses typed or pasted in one field, as the list the server takes, and the refusal of a list said under its
// field: the server names the address it refused (`to.1`). Mail programs copy an address as «Name <address>», with the
// name in quotes when it holds a comma: that is one address with its name, not several.

export interface Mailbox {
  address: string;
  name: string;
}

/** What is typed, cut at each comma, semicolon or line break that is not inside a quoted name or the brackets. */
function entries(typed: string): string[] {
  const found: string[] = [];
  let current = '';
  let closing = '';
  for (const char of typed) {
    if (closing) {
      if (char === closing) closing = '';
    } else if (char === '"') closing = '"';
    else if (char === '<') closing = '>';
    else if (/[,;\n]/.test(char)) {
      found.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  return [...found, current];
}

const NAMED = /^(.*)<([^<>]*)>$/s;

function mailboxesOf(entry: string): Mailbox[] {
  const named = NAMED.exec(entry.trim());
  if (!named) return entry.split(/\s+/).filter(Boolean).map((address) => ({ address, name: '' }));
  const name = named[1].trim().replace(/^"(.*)"$/s, '$1').trim();
  return [{ address: named[2].trim(), name }];
}

export function mailboxes(typed: string): Mailbox[] {
  return entries(typed)
    .flatMap(mailboxesOf)
    .filter((one) => one.address !== '');
}

/** Whether what is typed has ended an address with a comma or a semicolon. */
export function separated(typed: string): boolean {
  return entries(typed).length > 1;
}

export function addressList(typed: string): string[] {
  return mailboxes(typed).map((one) => one.address);
}

export function fieldError(errors: Readonly<Record<string, string>>, field: string): string {
  const key = Object.keys(errors).find((name) => name === field || name.startsWith(`${field}.`));
  return key ? errors[key] : '';
}
