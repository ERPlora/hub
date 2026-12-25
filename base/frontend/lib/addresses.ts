// Addresses typed or pasted in one field, as the list the server takes, and the refusal of a list said under its
// field: the server names the address it refused (`to.1`). Mail programs copy an address as «Name <address>», with the
// name in quotes when it holds a comma: that is one address with its name, not several.

export interface Mailbox {
  address: string;
  name: string;
}

/** What is typed, cut at each comma, semicolon or line break that is not inside a quoted name or the brackets, and
 *  after the bracket that closes an address: a list pasted one per line reaches a one-line field with spaces for its
 *  line breaks. */
function entries(typed: string): string[] {
  const found: string[] = [];
  let current = '';
  let closing = '';
  const cut = () => {
    found.push(current);
    current = '';
  };
  for (const char of typed) {
    if (closing) {
      current += char;
      if (char !== closing) continue;
      closing = '';
      if (char === '>') cut();
    } else if (/[,;\n]/.test(char)) cut();
    else {
      current += char;
      if (char === '"') closing = '"';
      else if (char === '<') closing = '>';
    }
  }
  return [...found, current];
}

const NAMED = /^(.*)<([^<>]*)>$/s;
const QUOTED = /^"(.*)"$/s;

/** «Name <address>». An address in a name without quotes lost on the way what separated it from the one after, so it is
 *  a recipient of its own, as is any word written before it; the address repeated as its own name is no name. */
function named(written: string, address: string): Mailbox[] {
  const quoted = QUOTED.exec(written);
  if (quoted) return [{ address, name: quoted[1].trim() }];
  const words = written.split(/\s+/).filter(Boolean);
  const lost = words.findLastIndex((word) => word.includes('@'));
  const loose = words.slice(0, lost + 1).filter((word) => word.replace(/^'(.*)'$/, '$1') !== address);
  return [...loose.map((one) => ({ address: one, name: '' })), { address, name: words.slice(lost + 1).join(' ') }];
}

function mailboxesOf(entry: string): Mailbox[] {
  const found = NAMED.exec(entry.trim());
  if (!found) return entry.split(/\s+/).filter(Boolean).map((address) => ({ address, name: '' }));
  return named(found[1].trim(), found[2].trim());
}

export function mailboxes(typed: string): Mailbox[] {
  return entries(typed)
    .flatMap(mailboxesOf)
    .filter((one) => one.address !== '');
}

/** Whether what is typed has ended an address: with a comma, a semicolon, a line break or the bracket that closes it. */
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
