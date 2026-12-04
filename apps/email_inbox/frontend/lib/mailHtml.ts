// An email's formatting as the thread draws it (`EmailBody.vue`): the server already sanitized it, and here it becomes a
// tree of the elements an email's formatting needs, read with `htmlparser2` in plain JavaScript (the browser's
// `DOMParser` and `innerHTML` are Trusted Types sinks the Hub's policy refuses), never HTML painted. A link only to the
// web or to an email; no image: the server left out every image from outside, and the email's own files stay in the
// mailbox until they are opened as attachments.

export interface MailElement {
  tag: string;
  attrs: Record<string, string>;
  children: MailNode[];
}

export type MailNode = string | MailElement;

const KEPT: ReadonlySet<string> = new Set([
  'a', 'abbr', 'b', 'bdi', 'bdo', 'blockquote', 'br', 'caption', 'cite', 'code', 'col', 'colgroup', 'dd', 'del', 'dfn',
  'div', 'dl', 'dt', 'em', 'figcaption', 'figure', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'ins', 'kbd', 'li',
  'mark', 'ol', 'p', 'pre', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'table', 'tbody', 'td', 'tfoot',
  'th', 'thead', 'tr', 'u', 'ul', 'var', 'wbr',
]);
/** The old formatting tags, written as their current ones. */
const RENAMED: Readonly<Record<string, string>> = { center: 'div', font: 'span', strike: 's', tt: 'code' };
/** Gone with all they hold: none of them is an email's text. */
const DROPPED: ReadonlySet<string> = new Set([
  'script', 'style', 'head', 'title', 'meta', 'link', 'base', 'img', 'iframe', 'frame', 'object', 'embed', 'svg', 'math',
  'template', 'noscript', 'form', 'input', 'button', 'select', 'textarea', 'canvas', 'audio', 'video', 'map', 'area',
]);
/** The attributes an element keeps; a link's `href` is checked apart. */
const ATTRIBUTES: ReadonlySet<string> = new Set(['style', 'colspan', 'rowspan', 'align', 'valign', 'title']);
const LINK = /^(?:https?:|mailto:)/i;

interface ParsedElement {
  name: string;
  attribs: Record<string, string | undefined>;
  children: unknown[];
}

function attrsOf(tag: string, attribs: ParsedElement['attribs']): Record<string, string> {
  const kept: Record<string, string> = {};
  for (const [name, value] of Object.entries(attribs)) {
    if (value !== undefined && ATTRIBUTES.has(name)) kept[name] = value;
  }
  const href = (attribs.href ?? '').trim();
  if (tag === 'a' && LINK.test(href)) kept.href = href;
  return kept;
}

function elementOf(element: ParsedElement, children: MailNode[]): MailNode[] {
  const name = element.name.toLowerCase();
  const tag = RENAMED[name] ?? name;
  if (!KEPT.has(tag)) return children;
  const attrs = attrsOf(tag, element.attribs);
  if (tag === 'a' && !attrs.href) return children;
  return [{ tag, attrs, children }];
}

/** The sanitized HTML `html` of an email as the elements the thread draws. */
export async function mailNodes(html: string): Promise<MailNode[]> {
  const { parseDocument, ElementType } = await import('htmlparser2');
  type Node = ReturnType<typeof parseDocument>['children'][number];

  const keep = (nodes: readonly Node[]): MailNode[] =>
    nodes.flatMap((node): MailNode[] => {
      if (node.type === ElementType.Text) {
        const text = (node as { data: string }).data;
        return text ? [text] : [];
      }
      if (!ElementType.isTag(node)) return [];
      const element = node as unknown as ParsedElement;
      if (DROPPED.has(element.name.toLowerCase())) return [];
      return elementOf(element, keep(element.children as Node[]));
    });

  return keep(parseDocument(html, { decodeEntities: true }).children);
}
