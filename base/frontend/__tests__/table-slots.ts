// What the cell slots of a component's tables paint, read from its template: each slot by its name, the expressions it
// paints and the words its elements are bound (a pill's label), each as TypeScript reads it.
import ts from 'typescript';

import { DIRECTIVE, elements, INTERPOLATION, type TemplateNode } from './template-ast';

/** The words a person reads of an element besides what it paints: the texts it is bound. */
const WORDS = new Set(['label', 'title', 'aria-label', 'text']);

/** The `<template #name>` slots of the template `root`. */
export function slotsNamed(root: TemplateNode | undefined, name: string): TemplateNode[] {
  return [...(root ? elements(root) : [])].filter(
    (node) => node.tag === 'template' && (node.props ?? []).some((prop) => prop.name === 'slot' && prop.arg?.content === name),
  );
}

/** The expression of an interpolation (`{{ … }}`), parsed. */
export function expressionOf(node: TemplateNode): ts.Expression[] {
  const { content } = node.content as unknown as { content: string };
  const [statement] = ts.createSourceFile('cell.ts', `(${content});`, ts.ScriptTarget.Latest, true).statements;
  return statement && ts.isExpressionStatement(statement) ? [statement.expression] : [];
}

/** What `node` and the nodes under it paint. */
export function painted(node: TemplateNode): ts.Expression[] {
  return [...(node.type === INTERPOLATION ? expressionOf(node) : []), ...(node.children ?? []).flatMap(painted)];
}

/** The texts a person reads that an element is bound: each by its name (`:label`), or all its props at once
 *  (`v-bind="runPill(row.run.status)"`), its words among them. */
export function boundWords(node: TemplateNode): ts.Expression[] {
  return (node.props ?? [])
    .filter((prop) => prop.type === DIRECTIVE && prop.name === 'bind' && (!prop.arg || WORDS.has(prop.arg.content ?? '')))
    .flatMap((prop) => expressionOf({ content: { content: prop.exp?.content ?? '' } } as unknown as TemplateNode));
}
