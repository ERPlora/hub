// The fields of the rows a table's columns are of: the `X` of each `DataTableColumn<X>` a component writes, read by
// TypeScript's own checker from the types its app keeps beside its operations, and those each app adds to the SDK's
// (`OutputOf<'inventory.product.list'>`). Only relative `.ts` modules and the SDK are followed (components and packages
// stay out), so a program over every table of the Hub is built in seconds.
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import ts from 'typescript';

import { HUB, scriptBlocks } from './frontend-sources';

const OPTIONS: ts.CompilerOptions = { target: ts.ScriptTarget.ES2022, lib: ['lib.es2022.d.ts'], types: [], strict: true, noEmit: true };
const COLUMN = 'DataTableColumn';
const SDK = '@erplora/ui/sdk';
const SDK_SOURCE = join(HUB, 'packages', 'ui', 'src', 'sdk', 'index.ts');

/** The name a component's code has in the program: TypeScript reads a `.ts`. */
const inProgram = (file: string): string => (file.endsWith('.vue') ? `${file}.ts` : file);

function moduleAt(specifier: string, from: string): string | undefined {
  if (specifier === SDK) return SDK_SOURCE;
  if (!specifier.startsWith('.')) return undefined;
  const base = resolve(dirname(from), specifier);
  return [`${base}.ts`, join(base, 'index.ts')].find((path) => existsSync(path));
}

function hostOf(sources: ReadonlyMap<string, string>): ts.CompilerHost {
  const host = ts.createCompilerHost(OPTIONS);
  const read = host.getSourceFile.bind(host);
  host.getSourceFile = (name, version) => {
    const text = sources.get(name);
    return text === undefined ? read(name, version) : ts.createSourceFile(name, text, version, true);
  };
  host.fileExists = (name) => sources.has(name) || existsSync(name);
  host.resolveModuleNameLiterals = (literals, from) =>
    literals.map((literal) => {
      const found = moduleAt(literal.text, from);
      return { resolvedModule: found ? { resolvedFileName: found, extension: ts.Extension.Ts, isExternalLibraryImport: false } : undefined };
    });
  return host;
}

/** The modules where the app of a component adds its operations to the SDK's: nothing imports them. */
function operationsOf(file: string): string[] {
  const frontend = file.slice(0, file.lastIndexOf('/frontend/') + '/frontend'.length);
  const folder = join(frontend, 'operations');
  const inFolder = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts')) : [];
  return [`${folder}.ts`, ...inFolder.map((name) => join(folder, name))].filter((path) => existsSync(path));
}

function columnRows(file: ts.SourceFile): ts.TypeNode[] {
  const found: ts.TypeNode[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName) && node.typeName.text === COLUMN && node.typeArguments?.length) {
      found.push(node.typeArguments[0]);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

type Kept = (checker: ts.TypeChecker, property: ts.Symbol) => boolean;

function fieldsOf(checker: ts.TypeChecker, node: ts.TypeNode, kept: Kept): string[] {
  const type = checker.getTypeFromTypeNode(node);
  const parts = type.isUnion() ? type.types : [type];
  return parts.flatMap((part) => checker.getPropertiesOfType(part).filter((property) => kept(checker, property)).map((property) => property.name));
}

/** A field that holds a yes or a no, also when it may be missing. */
const yesOrNo: Kept = (checker, property) => (checker.getNonNullableType(checker.getTypeOfSymbol(property)).flags & ts.TypeFlags.BooleanLike) !== 0;

/** The fields of the rows of each component of `texts` (its code, by its absolute path), by path: those of every row
 *  type its columns name. Empty when none of them resolves. */
export function rowFields(texts: ReadonlyMap<string, string>): Map<string, Set<string>> {
  return fieldsByComponent(texts, () => true);
}

/** The fields of the rows of each component of `texts` that hold a yes or a no, by path. */
export function yesNoFields(texts: ReadonlyMap<string, string>): Map<string, Set<string>> {
  return fieldsByComponent(texts, yesOrNo);
}

function fieldsByComponent(texts: ReadonlyMap<string, string>, kept: Kept): Map<string, Set<string>> {
  const sources = new Map([...texts].map(([file, text]) => [inProgram(file), scriptBlocks(text, file).map(({ code }) => code).join('\n')]));
  const roots = new Set([...sources.keys(), ...[...texts.keys()].flatMap(operationsOf)]);
  const program = ts.createProgram([...roots], OPTIONS, hostOf(sources));
  const checker = program.getTypeChecker();
  return new Map(
    [...texts.keys()].map((file) => {
      const source = program.getSourceFile(inProgram(file));
      return [file, new Set(source ? columnRows(source).flatMap((node) => fieldsOf(checker, node, kept)) : [])];
    }),
  );
}
