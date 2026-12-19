// The chat page's own bundle (`public_entries` of apps/chat), which base's public door serves at `/chat` and
// `/chat/<key>` under the shell's nonce (base/public_page.py): Bootstrap 5.3 and the website's stylesheet, whose palette
// and letters the page wears while the business publishes its website (its HTML names them), the chat page's own
// stylesheet, Bootstrap's collapse for the website's bar on a phone, which keeps the page's screen as it is while open,
// the device's light or dark for a page in «Auto», and the page. Nothing of Ionic nor of the Hub's shell: the page is
// light, and the website's chat window loads it.
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/js/src/collapse.js';
import '../apps/website/frontend/public/site.css';
import '../apps/chat/frontend/public/chat-page.css';

import { mountChatPage } from '../apps/chat/frontend/public/mount';
import { followColourMode } from '../apps/website/frontend/public/mode';
import { holdScreenUnderMenu } from '../apps/website/frontend/public/screen';

followColourMode();
holdScreenUnderMenu();
mountChatPage();
