// The public website of a hub (apps/website): served under `script-src 'self'`, without a nonce, from the build's
// manifest (`{% hub_assets "frontend/website.ts" %}`). Bootstrap 5.3 styles every template, its collapse folds the
// top bar's menu on a phone and its modal opens the chat's window (by their data attributes: the page has no inline
// script); site.css maps the palette onto Bootstrap's variables and holds the templates' type. A page in «Auto» follows
// the device's light or dark, the chat's window loads its page as the visitor nears it, the catalog and the Google
// reviews are refreshed live, and a jump to a category or a section lands under the bar, however tall it is drawn; all
// of it comes from apps/website.
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/js/src/collapse.js';
import 'bootstrap/js/src/modal.js';
import '../apps/website/frontend/public/site.css';

import { followBarHeight } from '../apps/website/frontend/public/bar';
import { hydrateCatalog } from '../apps/website/frontend/public/catalog';
import { readyChatWindow } from '../apps/website/frontend/public/chat';
import { followColourMode } from '../apps/website/frontend/public/mode';
import { hydrateReviews } from '../apps/website/frontend/public/reviews';

// A module script runs once the document is parsed: the catalog's block is already there.
followColourMode();
followBarHeight();
readyChatWindow();
void hydrateCatalog();
void hydrateReviews();
