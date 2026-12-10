// What the guardrail over the forms that are no FormModal window reads (frontend/form-modal-field-names.test.ts): a field
// of any form of the hub that paints under itself (`:error-text`) a command's refusal, or a form component handed it as
// the reasons of its fields (`:errors`, `:field-errors`), followed through the computed
// values it is derived from to the `<command>.error` it reads. Painted so, the reason stays after the person corrects the
// field, until the next try; what `useFormRefusal` hands back (or FormModal's slot) is taken away at once.
import { bound, derivedValues, hubFile, originOf, read, type Reader, SOURCES, walk } from './form-modal-field-names';

const WHY = 'nothing takes it away once corrected, paint fieldErrors of useFormRefusal';
/** What paints a refusal: a field's reason under it, or a form component handed the reasons of its fields. */
const PAINTS = ['error-text', 'errors', 'field-errors'];

/** Every field of the file at `path` that paints a command's refusal read raw, as `<file>:<line>: …`. */
export function paintedRaw(path: string, readFile: Reader): string[] {
  const source = readFile(path);
  const template = source ? read(source) : undefined;
  if (!template) return [];
  const script = template.scripts.map((block) => block.content).join('\n');
  // A command's error taken apart from it (`const { error: noteError } = useCommand(…)`) is its refusal too.
  const taken = new Set([...script.matchAll(/\{[^}]*\berror\s*:\s*([\w$]+)[^}]*\}\s*=\s*useCommand\b/g)].map(([, name]) => name));
  const found: string[] = [];
  walk(template.nodes, (element) => {
    const shown = PAINTS.map((prop) => bound(element, prop)).find(Boolean);
    if (!shown) return;
    const straight = [...shown.matchAll(/(?<![\w$.])([\w$]+)\.error(?=\.value\b)/g)].map(([read]) => read);
    const { origins, way } = originOf(shown, script);
    // Painted from the refusal's fields, not only from its message: read raw on the way, or handed to a reader of them.
    const derived = derivedValues(script);
    const chain = [shown, ...[...way].map((name) => derived.get(name)?.text ?? '')].join('\n');
    if (!/\.fields\b|Fields\(|\bfieldErrors\(/.test(chain)) return;
    const commands = [...new Set([...straight, ...[...origins].filter((origin) => origin.endsWith('.error') || taken.has(origin))])];
    if (commands.length) found.push(`${path}:${element.loc.start.line}: <${element.tag}> paints ${shown} from ${commands.join(', ')} raw: ${WHY}`);
  });
  return found;
}

/** Every such field in the hub. */
export const paintedRawInTheHub = (): string[] => [...SOURCES.keys()].flatMap((file) => paintedRaw(file, hubFile));
