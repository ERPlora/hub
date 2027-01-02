// The components of the panels the Home's board mounts, for the boot to load before the Home mounts. Each loads on
// demand in its own chunk: loaded after the Home mounted, a panel's live query came once the Home's one stream was open,
// which was cut and opened again with it.
import type { WidgetOut } from '../../../frontend/generated/operation-types/base';
import { appComponent, type ComponentLoader } from './app-components';
import { readJsonBlock } from './embedded';
import { activeWidgetKeys } from './home';
import { loadBoard } from './home-board';

/** The Home's address: base's Home wins `/` (base/frontend/routes.ts). */
const HOME_PATH = '/';

/** On a page that opens on the Home, the loaders of the panels with a component of their own that its board mounts:
 *  the catalogue the page embeds (`widget-list`, base/spa.py) with this browser's choice. None on another screen. */
export function boardComponents(doc: Document = document): ComponentLoader[] {
  if (doc.location.pathname !== HOME_PATH) return [];
  const catalogue = readJsonBlock<{ widgets: WidgetOut[] }>('widget-list', doc)?.widgets ?? [];
  const byKey = new Map(catalogue.map((widget) => [widget.key, widget]));
  return activeWidgetKeys(loadBoard().value, catalogue).flatMap((key) => {
    const widget = byKey.get(key);
    const loader = widget?.component ? appComponent(widget.app, widget.component) : undefined;
    return loader ? [loader] : [];
  });
}
