// A WhatsApp template's text with its data in its blanks (`{{1}}`, `{{2}}`): the inbox's preview of a template it sends
// and «Try it» of Automations, which says the text an automation would send.

/** `body` with each `{{n}}` replaced by `variables[n - 1]`; a variable not given stays visible. */
export function renderTemplate(body: string, variables: readonly string[]): string {
  return body.replace(/\{\{\s*(\d+)\s*\}\}/g, (whole, index: string) => {
    const value = variables[Number(index) - 1];
    return value ? value : whole;
  });
}
