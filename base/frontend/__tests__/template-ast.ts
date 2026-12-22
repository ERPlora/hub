// What the guards over components' templates read the same way (action-button-labels, screens-one-back): the outermost
// `<template>` of a `.vue` as Vue's own compiler parses it, its elements depth first, and an attribute of an element,
// written or bound.
import { parse } from 'vue/compiler-sfc';

export const ELEMENT = 1;
export const TEXT = 2;
export const INTERPOLATION = 5;
export const ATTRIBUTE = 6;
export const DIRECTIVE = 7;

export interface TemplateProp {
  type: number;
  name: string;
  value?: { content: string };
  arg?: { content: string };
  exp?: { content: string };
}

export interface TemplateNode {
  type: number;
  tag?: string;
  content?: string;
  props?: TemplateProp[];
  children?: TemplateNode[];
  loc: { start: { line: number }; source: string };
}

/** The template of `text` (the file `name`, a `.vue`), lines counted from the top of the file. */
export function templateRoot(text: string, name: string): TemplateNode | undefined {
  return parse(text, { filename: name }).descriptor.template?.ast as unknown as TemplateNode | undefined;
}

/** Whether `prop` gives the attribute `name`: written, bound, or a key of an object bound in place
 *  (`v-bind="{ 'aria-label': x, title: x }"`) or kept on the button Ionic draws inside (`v-native-aria="{ … }"`). */
export function gives(prop: TemplateProp, name: string): boolean {
  if (prop.type === ATTRIBUTE) return prop.name === name;
  if (prop.type !== DIRECTIVE || !['bind', 'native-aria'].includes(prop.name)) return false;
  return prop.arg ? prop.arg.content === name : new RegExp(`[{,]\\s*['"]?${name}['"]?\\s*:`).test(prop.exp?.content ?? '');
}

/** The static value of the attribute `name` of `node`, or the source of its binding. */
export function propOf(node: TemplateNode, name: string): string | undefined {
  const prop = (node.props ?? []).find((candidate) => gives(candidate, name));
  if (!prop) return undefined;
  return prop.type === ATTRIBUTE ? (prop.value?.content ?? '') : (prop.exp?.content ?? '');
}

/** The elements under `node` (itself included), depth first. */
export function* elements(node: TemplateNode): Generator<TemplateNode> {
  if (node.type === ELEMENT) yield node;
  for (const child of node.children ?? []) yield* elements(child);
}
