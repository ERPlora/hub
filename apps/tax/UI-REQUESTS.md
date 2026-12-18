# Peticiones de UI de la app `tax`

Lo que las páginas de Impuestos necesitan de `@erplora/ui` y todavía no está. Mientras tanto usan lo
más parecido que ya existe (dicho en cada punto); se cambia en cuanto llegue.

Queda abierta una petición, la de los formateadores de porcentaje y de fecha (`tax:ui-percent-date-format`); su
sustituto funciona y ningún flujo está roto. La tabla de servidor viva ya no se pide: es la común del Hub (abajo).

## Formateadores de porcentaje y de fecha

- **Qué**: `formatPercent(valor, idioma)` («21,00 %», «21.00%») y `formatDate('YYYY-MM-DD', idioma)`
  («1 sept 2012», «Sep 1, 2012»; un día de calendario, sin zona horaria) en
  `@erplora/ui/components/format`, junto a `formatDateTime`.
- **Hoy**: `apps/tax/frontend/lib/format.ts` (dos decimales: «21,00 %»; la fecha, en UTC para que nunca
  se mueva un día). Otras diez apps tienen su propio `frontend/lib/format.ts`.

## Servidas por `@erplora/ui` (ya no se piden)

- Iconos `ion:pricetags-outline`, `ion:swap-horizontal-outline`, `ion:ban-outline` y
  `ion:arrow-undo-outline`: los llevan las pestañas, el menú y las acciones de Reglas.
- `Combo` (el `ok-combo` del producto actual): el País y la Categoría de las altas de regla y de alias;
  el `SearchSelect` propio se ha borrado.
- La tabla de servidor viva, `useServerTable` y `useLiveList`: son los comunes del Hub (`base/frontend/lib/`), y
  las copias de la app se han borrado.
- Los filtros de columna en el embudo del `DataTable` (hub#27) y la tabla a altura completa (`fill`,
  hub#24): el `FilterPanel` propio se ha borrado; el selector Estado de Reglas sigue fuera del embudo
  (taxes#50).
