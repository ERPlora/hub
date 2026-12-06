"""Live queries of the website app and the events that re-run them after the COMMIT.

The editor follows the site: another editor's save, a publication or the site going offline reach it, and so does the
business's logo, which the page's bar shows (uploaded or removed in Settings › Business). An upload changes no site
until a save names it.
"""

from live.live_registry import live

from apps.website.events import SITE_PUBLISHED, SITE_UNPUBLISHED, SITE_UPDATED
from base.events import BUSINESS_LOGO_CHANGED

live("website.site.get", on=[SITE_UPDATED, SITE_PUBLISHED, SITE_UNPUBLISHED, BUSINESS_LOGO_CHANGED])
