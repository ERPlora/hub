// The email addresses typed in one field (an email's «To» and «Cc», the accountant's emails of Expenses), as the server
// takes them (a list), and the refusal of a list said under its field: the server names the address it refused (`to.1`).

export function addressList(typed: string): string[] {
  return typed
    .split(/[,;]/)
    .map((address) => address.trim())
    .filter(Boolean);
}

export function fieldError(errors: Readonly<Record<string, string>>, field: string): string {
  const key = Object.keys(errors).find((name) => name === field || name.startsWith(`${field}.`));
  return key ? errors[key] : '';
}
