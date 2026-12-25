// A list of Automations is picked from by what its entries read, so two entries that read the same are picked blind.
// The browser walks of Automations check with it every list open on the screen. Nothing else is imported here, so they
// can read it in Node.

const read = (entry: string): string => entry.replace(/\s+/gu, ' ').trim().toLocaleLowerCase();

/** The entries of `list` that read as an earlier one, capitals and spaces aside. */
export function saidTwice(list: readonly string[]): string[] {
  const seen = new Set<string>();
  return list.filter((entry) => {
    const said = read(entry);
    if (seen.has(said)) return true;
    seen.add(said);
    return false;
  });
}
