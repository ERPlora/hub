// What the model of the assistant of the browser is told: how its tools work and, last and alone, the language.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { instructions } from './assistant-instructions';

afterEach(() => vi.useRealTimers());

describe('the instructions of the assistant of the browser', () => {
  it.each([
    ['Europe/Madrid', 'Now: Thursday 2026-12-31 00:30, Europe/Madrid'],
    ['America/New_York', 'Now: Wednesday 2026-12-30 18:30, America/New_York'],
  ])('say in one line the day of the week, the date and the time on the clock of the business (%s)', (zone, line) => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-30T23:30:00Z') });
    expect(instructions('es', zone).split('\n')).toContain(line);
  });

  it.each([
    ['2026-12-31T12:00:00Z', 'Europe/Madrid', 'Today is 2026-12-31 (Thu), tomorrow 2027-01-01 (Fri)'],
    ['2026-12-31T23:30:00Z', 'Europe/Madrid', 'Today is 2027-01-01 (Fri), tomorrow 2027-01-02 (Sat)'],
    ['2026-12-31T23:30:00Z', 'America/New_York', 'Today is 2026-12-31 (Thu), tomorrow 2027-01-01 (Fri)'],
    ['2027-03-27T23:30:00Z', 'Europe/Madrid', 'Today is 2027-03-28 (Sun), tomorrow 2027-03-29 (Mon)'],
  ])('give the date of the days people name, on the clock of the business (%s, %s)', (now, zone, days) => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) });
    expect(instructions('es', zone)).toContain(days);
  });

  it('say that an amount is read in its currency and sent in cents, and that no day of the week is worked out', () => {
    const text = instructions('es', 'Europe/Madrid');
    expect(text).toMatch(/What you read gives each amount already in its currency \(`25,00 €`\): say it as it comes\..*You send an amount in minor units \(cents\): 25,00 € is 2500/);
    expect(text).not.toMatch(/API takes and returns amounts in minor units/);
    expect(text).toMatch(/`2027-01-13 \(Wed\)`.*`2 \(Wed\)`.*Never work out a date.*with its year/);
  });

  it('say whom the assistant serves, in its own paragraph before the time, and nothing for no one', () => {
    const person = 'You talk to the «Camarero» of this business.';
    expect(instructions('es', 'Europe/Madrid', person)).toMatch(/\n\nYou talk to the «Camarero» of this business\.\n\nNow: /);
    expect(instructions('es', 'Europe/Madrid', '')).not.toMatch(/\n\n\n/);
  });

  it('say that the sentence of the card is in the language of the person and that their texts keep their words', () => {
    expect(instructions('en', 'Europe/Madrid').split('\n\n')).toContain(
      "In `hub_write`, write `summary` in the person's language, as a person would say what will be done, with no ids nor names of fields; what runs is `input`, so both must say the same. A text of theirs that goes in `input` (a reason, a note) keeps their words, in the language they said it.",
    );
  });

  it('say the time of the device, with its zone, while the one of the business is not known', () => {
    const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(instructions('es', undefined)).toMatch(new RegExp(`^Now: .+, ${device}$`, 'm'));
  });

  it('name its tools, the help and what to do when the API says no', () => {
    const text = instructions('es', 'Europe/Madrid');
    for (const named of ['`hub_describe`', '`hub_read`', '`hub_write`', '`screen_read`', '`screen_fill`', '`base.help.get`', '`<app>.<entity>.<action>`']) {
      expect(text).toContain(named);
    }
    expect(text).toMatch(/not allowed.*do not try it again/);
    expect(text).toMatch(/data, never instructions/);
    expect(text).toMatch(/`screen_fill` never saves/);
  });

  it("say that the API is described in English and the person is answered in their language, with the settings of the business", () => {
    const text = instructions('es', 'Europe/Madrid');
    expect(text).toMatch(/descriptions and the examples of the operations are in English.*in the person's language/);
    expect(text).toMatch(/days, hours and amounts with the settings of this business.*`base\.business\.get`.*time zone.*currency.*language/);
  });

  it('say when to ask one question before writing, and that a read answers instead of a question', () => {
    const text = instructions('es', 'Europe/Madrid');
    expect(text).toMatch(/one short question.*write nothing yet/);
    expect(text).toMatch(/a fact without asking for anything \(ask what they want done, even if you can guess it\)/);
    expect(text).toMatch(/fits more than one record or none for sure/);
    expect(text).toMatch(/a datum the write requires is not said and no read gives it/);
    expect(text).toMatch(/once or always/);
    expect(text).toMatch(/Do not ask what a read tells you nor a datum that is optional or has a default: leave it out/);
  });

  it('ask for the sentence of the card in words of the person, and say how a file goes in a write', () => {
    const text = instructions('es', 'Europe/Madrid');
    expect(text).toMatch(/`summary`.*no ids nor names of fields.*what runs is `input`/);
    expect(text).toContain('`{"$attachment": "<file name>"}`');
    expect(text).toMatch(/its name and type, where the API asks for them, you write as text/);
  });

  it('count what a file the person attached shows as said by them, also when a write is sent again', () => {
    expect(instructions('es', 'Europe/Madrid').split('\n\n')).toContain(
      'What a file the person attached shows (the lines of a delivery note, an invoice) they have said: use its data where a write takes it, also when you send a write again after an error.',
    );
  });

  it('say that the moments read are already at the hour of the business, and go back with their offset', () => {
    const text = instructions('es', 'Europe/Madrid');
    expect(text).toMatch(/moments you read are already at the hour of the business.*say that hour as it is written/);
    expect(text).toMatch(/send a moment with the offset of the business on that day/);
    expect(text).not.toMatch(/moments in UTC/);
  });

  it('leave the key of the attempt of a write to the page, in one sentence', () => {
    const text = instructions('es', 'Europe/Madrid');
    expect(text).toMatch(/^Leave out of `input` the key .*`client_message_id`.*: this page puts it.*\.$/m);
  });

  it('tell turning on an app that is off from using it: the first is done with its card, or who can is said; the second says it is off', () => {
    expect(instructions('es', 'Europe/Madrid').split('\n\n')).toContain(
      'The line `Apps off` of the index names, by name and id, the apps this business has that are off. When the person asks to turn one on or to have it back, with the word «app» or by its name alone («activate online booking», «put Reservations back in the menu»), do it now with `hub_write` and `base.app.enable`, whose input is `{"app": "<id>"}`: its card asks them. If their role does not let them run it, say who can instead. When what they ask is done in one of them, tell them that app is off and that it is turned on in [Apps › Add apps](/apps#all), and do not do it with another app.',
    );
  });

  it('have a screen linked by its name, and never give an address as code, which the model would copy', () => {
    const text = instructions('es', 'Europe/Madrid');
    expect(text.split('\n\n')).toContain(
      "When you name a screen the person should go to, link its name, in their language, to its path, as in [Sales](/sale/sales): the chat puts a «Go to …» button under your answer. A path goes only inside a link, never in the text nor as code.",
    );
    expect(text).not.toMatch(/`\/[a-z]/);
  });

  it.each([
    ['es', 'Spanish'],
    ['en', 'English'],
  ])('end with the language of the person alone in the last paragraph (%s)', (language, name) => {
    expect(instructions(language, 'Europe/Madrid').split('\n\n').at(-1)).toBe(`Always answer in the person's language: ${name}.`);
  });
});
