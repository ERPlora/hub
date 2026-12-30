"""The menu, or the services with their prices, as the WhatsApp messages a customer who asks for it gets
(WHATSAPP_INBOX-F44): written from the business's catalog, never by the assistant."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy

from base.text_search import plain_text

#: What WhatsApp takes in one text.
MAX_CHARACTERS = 4096
#: The most messages of one answer; past them she is asked which part she wants.
MAX_MESSAGES = 10
#: What asks for the whole catalog.
ALL = "all"
WITHOUT_CATEGORY = pgettext_lazy("whatsapp catalog", "Others")
ABOVE = _("You have it a little further up, in this same chat.")
WHICH_PART = _("It is long to send it all here. Which part would you like to see?")


def heading(group: dict) -> str:
    """How a group of the catalog is called, to her and to the assistant."""
    return group["name"].replace("*", "").strip() or str(WITHOUT_CATEGORY)


def priced_name(item: dict) -> str:
    return " — ".join(part for part in (item["name"], item["price_label"]) if part)


def catalog_messages(groups: list[dict], wanted: str, website: str) -> list[str]:
    """``groups`` as messages in their order, one per category: those ``wanted`` names, one per line, or every one when
    it says ``ALL``; none when it names nothing of it. When they are too many, the categories to choose from, with the ``website`` (``""``: none)."""
    chosen = _wanted(groups, wanted)
    messages = [text for group in chosen for text in _split([f"*{heading(group)}*", *map(priced_name, group["items"])])]
    if len(messages) > MAX_MESSAGES and len(chosen) > 1:
        messages = _split([str(WHICH_PART), *(f"- {heading(group)}" for group in chosen), *([website] if website else [])])
    return messages[:MAX_MESSAGES]


def _wanted(groups: list[dict], wanted: str) -> list[dict]:
    names = {plain_text(line) for line in wanted.splitlines()}
    return [group for group in groups if plain_text(heading(group)) in names] or (groups if ALL in names else [])


def _split(lines: list[str]) -> list[str]:
    """``lines`` in as few texts as WhatsApp takes, no line cut in two."""
    texts: list[str] = []
    for line in lines:
        if texts and len(texts[-1]) + 1 + len(line) <= MAX_CHARACTERS:
            texts[-1] += f"\n{line}"
        else:
            texts.append(line[:MAX_CHARACTERS])
    return texts
