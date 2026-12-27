// The columns a component writes for its DataTables and whether one of its tables downloads, read from its sources.
import ts from 'typescript';

import { elements, gives, templateRoot } from './template-ast';

export interface Column {
  key: string;
  line: number;
  props: Map<string, ts.Expression>;
}

export const textOf = (node: ts.Expression | undefined): string | undefined => (node && ts.isStringLiteralLike(node) ? node.text : undefined);

export function propsOf(node: ts.ObjectLiteralExpression): Map<string, ts.Expression> {
  return new Map(
    node.properties.flatMap((prop): [string, ts.Expression][] =>
      ts.isPropertyAssignment(prop) && (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) ? [[prop.name.text, prop.initializer]] : [],
    ),
  );
}

/** The columns `file` writes: the objects with a `key` and a `label` that are no filter (`type`) nor action. */
export function columnsOf(file: ts.SourceFile): Column[] {
  const found: Column[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isObjectLiteralExpression(node)) {
      const props = propsOf(node);
      const key = textOf(props.get('key'));
      if (key && props.has('label') && !props.has('type') && !props.has('icon') && textOf(props.get('cellType')) !== 'actions') {
        found.push({ key, line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1, props });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

/** What `column` paints from its row beside its cell and its text: the line under its name (`identity.subtitle`), the one
 *  under its amount (`secondary`) and its tags, each a function of the row. */
export function paintedBeside(column: Column): ts.Expression[] {
  const identity = column.props.get('identity');
  const subtitle = identity && ts.isObjectLiteralExpression(identity) ? propsOf(identity).get('subtitle') : undefined;
  return [subtitle, column.props.get('secondary'), column.props.get('tags')].filter((painter) => painter !== undefined);
}

/** The filter of `column` as its properties; none when it has no filter written in place. */
export const filterOf = (column: Column): Map<string, ts.Expression> => {
  const filter = column.props.get('filter');
  return filter && ts.isObjectLiteralExpression(filter) ? propsOf(filter) : new Map();
};

/** Whether a DataTable of `text` (the component `path`) is linked to its table, so it downloads. */
export function downloads(text: string, path: string): boolean {
  const root = text.includes('<DataTable') ? templateRoot(text, path) : undefined;
  return [...(root ? elements(root) : [])].some((node) => node.tag === 'DataTable' && (node.props ?? []).some((prop) => gives(prop, 'table')));
}
