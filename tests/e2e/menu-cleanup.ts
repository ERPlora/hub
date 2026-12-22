// What a till spec made in Menus and Modifiers, deleted by the names it gave them.
import { psql } from './psql';

/** Every menu whose name starts with `menus` (its courses and choices with it) and every options group whose name starts
 *  with `groups` (its options and links with it), from hub `a`'s database. */
export function cleanMenusAndGroups(menus: string, groups: string): void {
  const combos = `select id from combo_combo where name like '${menus}%'`;
  const modifierGroups = `select id from modifier_modifiergroup where name like '${groups}%'`;
  psql(
    [
      `delete from combo_choiceoption where group_id in (select id from combo_choicegroup where combo_id in (${combos}))`,
      `delete from combo_choicegroup where combo_id in (${combos})`,
      `delete from combo_combo where id in (${combos})`,
      `delete from modifier_modifierlink where group_id in (${modifierGroups})`,
      `delete from modifier_modifieroption where group_id in (${modifierGroups})`,
      `delete from modifier_modifiergroup where id in (${modifierGroups})`,
    ].join('; '),
  );
}
