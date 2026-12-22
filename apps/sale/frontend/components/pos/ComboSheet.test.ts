// flow: SALE-F12 — the menu sheet of the till (COMBO-F07): the menu's name, every course at once with its rule
// and its dishes (the supplement with its sign), nothing picked to begin with, a course of one that swaps, a full
// course that answers, and a button that names the course still short («Elige 1 en «Segundos»») until each
// required course is complete, then sums the total live. It hands the dishes up; Menus prices them.
import { describe, expect, it } from 'vitest';

import type { AllergenCode } from '@erplora/ui/components';
import { click, mountSale, scrolledWhile, settle } from '../../__tests__/mount-sale';
import { plain } from '../../lib/format';
import { menuDish as dish, product, refused, saleMenu } from './__tests__/fixtures';
import ComboSheet from './ComboSheet.vue';

const MENU = saleMenu([
  { id: 'starters', name: 'Primeros', min_choices: 1, max_choices: 1, allow_repeat: false, options: [dish('lentils', 'Lentejas'), dish('salad', 'Ensalada')] },
  { id: 'mains', name: 'Segundos', min_choices: 1, max_choices: 1, allow_repeat: false, options: [dish('hake', 'Merluza'), dish('steak', 'Entrecot', 200)] },
  { id: 'coffee', name: 'Café', min_choices: 0, max_choices: 2, allow_repeat: false, options: [dish('espresso', 'Solo'), dish('latte', 'Con leche'), dish('cut', 'Cortado')] },
]);

const withAllergens = (call: { url: string }) => {
  const id = new URL(call.url, 'http://test').searchParams.get('id') ?? '';
  const allergens: AllergenCode[] = id === 'p-lentils' ? ['gluten'] : id === 'p-hake' ? ['fish', 'milk'] : [];
  return Response.json(product({ id, name: id, allergens }));
};

async function setup(props: Record<string, unknown> = {}, answer: (call: { url: string }) => Response = withAllergens) {
  const m = await mountSale(ComboSheet, {
    props: { open: false, combo: MENU, pending: false, error: null, ...props },
    locale: 'es',
  });
  m.net.onApi(answer);
  await m.live();
  await m.wrapper.setProps({ open: true });
  await settle();
  return m;
}

describe('ComboSheet', () => {
  it('names the menu and shows every course with its rule and its dishes, the supplement with its sign', async () => {
    const s = await setup();
    expect(s.inDoc('pos-menu-title')?.textContent).toContain('Menú del día');
    expect(s.inDoc('pos-menu-rule-starters')?.textContent).toContain('Elige 1');
    expect(s.inDoc('pos-menu-rule-coffee')?.textContent).toContain('Hasta 2');
    expect(s.inDoc('pos-menu-dish-lentils')?.textContent).toContain('Lentejas');
    expect(plain(s.inDoc('pos-menu-dish-steak')?.textContent ?? '')).toContain('+2,00 €');
    expect(s.inDoc('pos-menu-dish-hake')?.textContent).not.toContain('€');
  });

  it('shows the allergens of each dish from the existing product reads', async () => {
    const s = await setup();
    await settle();
    expect(s.inDoc('pos-menu-dish-allergens-lentils')?.textContent).toBe('Alérgenos: Gluten');
    expect(s.inDoc('pos-menu-dish-allergens-hake')?.textContent).toBe('Alérgenos: Pescado, Leche');
    expect(s.inDoc('pos-menu-dish-allergens-salad')).toBeNull();
  });

  it('says when the allergens could not be read, and «Retry» reads them again', async () => {
    let failing = true;
    const s = await setup({}, (call) => (failing ? refused('internal_error', 'Internal error', 500) : withAllergens(call)));
    await settle();
    expect(s.inDoc('pos-menu-allergens-error')?.textContent).toContain('No se han podido cargar los alérgenos.');
    failing = false;
    await click(s.inDoc('pos-menu-allergens-retry'));
    await settle();
    expect(s.inDoc('pos-menu-allergens-error')).toBeNull();
    expect(s.inDoc('pos-menu-dish-allergens-lentils')?.textContent).toBe('Alérgenos: Gluten');
  });

  it('says it is reading the allergens until every dish has answered', async () => {
    const waiting: ((answer: Response) => void)[] = [];
    const s = await setup({}, () => new Promise<Response>((resolve) => waiting.push(resolve)) as never);
    expect(s.inDoc('pos-menu-allergens-loading')?.textContent).toContain('Cargando alérgenos…');
    for (const resolve of waiting) resolve(Response.json(product({ allergens: [] })));
    await settle();
    expect(s.inDoc('pos-menu-allergens-loading')).toBeNull();
    expect(s.inDoc('pos-menu-allergens-error')).toBeNull();
  });

  it('someone who may not read the products gets the menu without allergens and without an error to retry', async () => {
    const s = await setup({}, () => refused('permission_denied', 'Not allowed', 403));
    await settle();
    expect(s.inDoc('pos-menu-allergens-error')).toBeNull();
    expect(s.inDoc('pos-menu-allergens-loading')).toBeNull();
  });

  it('opens with nothing picked and the button naming the course still short; a tap marks it and adds nothing', async () => {
    const s = await setup();
    expect(s.inDoc('pos-menu-dish-lentils')?.getAttribute('aria-pressed')).toBe('false');
    const add = s.inDoc('pos-menu-add');
    expect(add?.textContent).toContain('Elige 1 en «Primeros»');
    expect(add?.hasAttribute('disabled')).toBe(false);
    await click(add);
    expect(s.wrapper.emitted('add')).toBeUndefined();
    expect(s.inDoc('pos-menu-course-starters')?.classList.contains('pos-options__group--missing')).toBe(true);
    await click(s.inDoc('pos-menu-dish-salad'));
    expect(s.inDoc('pos-menu-add')?.textContent).toContain('Elige 1 en «Segundos»');
  });

  it('each tap on the button brings the course still short into view: held sideways, a tablet leaves it below the fold', async () => {
    const s = await setup();
    await click(s.inDoc('pos-menu-dish-lentils'));
    const scrolled = await scrolledWhile(async () => {
      await click(s.inDoc('pos-menu-add'));
      await click(s.inDoc('pos-menu-add'));
    });
    const mains = s.inDoc('pos-menu-course-mains');
    expect(mains?.classList.contains('pos-options__group--missing')).toBe(true);
    expect(scrolled).toEqual([mains, mains]);
  });

  it('sums the total live once each required course is complete and hands the dishes up', async () => {
    const s = await setup();
    await click(s.inDoc('pos-menu-dish-lentils'));
    await click(s.inDoc('pos-menu-dish-steak'));
    await click(s.inDoc('pos-menu-dish-latte'));
    expect(plain(s.inDoc('pos-menu-add')?.textContent ?? '')).toContain('Añadir · 15,50 €');
    await click(s.inDoc('pos-menu-add'));
    expect(s.wrapper.emitted('add')).toEqual([
      [
        [
          { option_id: 'lentils', quantity: 1 },
          { option_id: 'steak', quantity: 1 },
          { option_id: 'latte', quantity: 1 },
        ],
      ],
    ]);
  });

  it('swaps the dish of a course of one, and a full course answers naming it', async () => {
    const s = await setup();
    await click(s.inDoc('pos-menu-dish-lentils'));
    await click(s.inDoc('pos-menu-dish-salad'));
    expect(s.inDoc('pos-menu-dish-lentils')?.getAttribute('aria-pressed')).toBe('false');
    expect(s.inDoc('pos-menu-dish-salad')?.getAttribute('aria-pressed')).toBe('true');
    await click(s.inDoc('pos-menu-dish-espresso'));
    await click(s.inDoc('pos-menu-dish-latte'));
    await click(s.inDoc('pos-menu-dish-cut'));
    expect(s.inDoc('pos-menu-dish-cut')?.getAttribute('aria-pressed')).toBe('false');
    expect(s.inDoc('pos-menu-course-coffee')?.textContent).toContain('«Café» está completo');
  });

  it('reads the server’s refusal over the button', async () => {
    const s = await setup({ error: '«Flan» está agotado.' });
    expect(s.inDoc('pos-menu-error')?.textContent).toContain('agotado');
  });

  it('the refusal goes as soon as another dish is picked', async () => {
    const s = await setup({ error: '«Flan» está agotado.' });
    await click(s.inDoc('pos-menu-dish-salad'));
    expect(s.inDoc('pos-menu-error')).toBeNull();
  });
});
