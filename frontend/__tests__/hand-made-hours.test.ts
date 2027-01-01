// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { handMadeHours, handMadeHoursInTheHub } from './hand-made-hours';

const PATH = 'apps/x/frontend/components/X.vue';
const scanOf = (source: string): string[] => handMadeHours(PATH, source);
const said = (line: number, value: string): string =>
  `${PATH}:${line}: paints ${value}, an hour written by hand: write it with formatTimeOfDay in the reader's language`;
const vue = (script: string, template: string): string =>
  `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n${template}\n</template>\n`;

describe('handMadeHours: an hour written by hand painted as it is (hub#5438)', () => {
  it('sees a list of hours written by hand painted through its v-for, also across lines', () => {
    const hours = "const HOURS = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, '0')}:00`);";
    const options = '<ion-select-option\n  v-for="hour in HOURS"\n  :key="hour"\n  :value="hour"\n>\n  {{ hour }}\n</ion-select-option>';
    expect(scanOf(vue(hours, options))).toEqual([said(11, 'hour')]);
    const across = 'const SLOTS = computed(() =>\n  steps.value.map((step) => `${step.h}:${step.m}`),\n);';
    expect(scanOf(vue(across, '<p v-for="(slot, index) of SLOTS" :key="index">{{ slot }}</p>'))).toEqual([said(8, 'slot')]);
  });

  it('sees a single hour written by hand painted by its name', () => {
    expect(scanOf(vue('const at = computed(() => `${hours.value}:${minutes.value}`);', '<span>{{ at }}</span>'))).toEqual([said(6, 'at')]);
  });

  it('lets through an hour painted by the formatter, kept as a value or painted by another name', () => {
    const hours = "const HOURS = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, '0')}:00`);";
    const formatted = '<ion-select-option v-for="hour in HOURS" :key="hour" :value="hour">{{ formatTimeOfDay(hour, locale) }}</ion-select-option>';
    expect(scanOf(vue(hours, formatted))).toEqual([]);
    expect(scanOf(vue(hours, '<ion-select :value="HOURS[4]" />'))).toEqual([]);
    expect(scanOf(vue("const title = computed(() => `${name}: ${count}`);\nconst path = `/x/${id}`;", '<h1>{{ title }}</h1><a>{{ path }}</a>'))).toEqual([]);
  });
});

describe('the hub’s screens', () => {
  it('paint no hour written by hand', () => {
    expect(handMadeHoursInTheHub()).toEqual([]);
  });
});
