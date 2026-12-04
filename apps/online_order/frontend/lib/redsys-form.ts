// The browser leaves for Redsys's payment page as Redsys asks: a form posted to it with the signed fields the Hub gave,
// untouched. The page's CSP lets forms go to Redsys's two hosts and nowhere else.

export function postToBank(url: string, fields: Record<string, string>, doc: Document = document): void {
  const form = doc.createElement('form');
  form.method = 'post';
  form.action = url;
  form.hidden = true;
  for (const [name, value] of Object.entries(fields)) {
    const input = doc.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.append(input);
  }
  doc.body.append(form);
  form.submit();
}
