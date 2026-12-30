"""The system message of every turn of the Hub's assistant (``instructions``), and the setup checklist it reads
(``setup_block``).
"""

from collections.abc import Collection

from django.utils.translation import get_language_info
from live.assistant import SCREEN_NAMES, tool_name

from base.assistant.relevance import FIND_TOOLS
from base.assistant.who_can import role_name, who_can_in_general, who_runs_it
from base.business import money_text
from base.models import Membership

#: What the chat's model does when none of the tools a turn gives it does what was asked: a turn offers only the
#: ones nearest the person's words and, last, the search of the rest (``relevance.FIND_TOOLS``), so nothing is said
#: impossible before that search. The chat adds it where the turn offers the search, and nowhere else.
SEARCH_FIRST = f"""- The tools you are given are only the ones nearest the person's words: the rest of theirs you
  find with `{tool_name(FIND_TOOLS)}`. Never say that something cannot be done here, nor that you have no tool for
  it, before you search for it; if your searches find none, say on which screen it is done."""

#: What the model does with the manual of an app (``base.assistant.app_manual``): said while it reads one.
READ_THE_TASK = f"""The `app_manual` of a tool's result is the manual of an app of this business: what it is for and its
tasks, each by its id. When you are not sure how one of them is done, what it needs or which tool does it, read it before
you act, with `{tool_name("base.help.get")}` and its id as `flow`; never make up a step, a requirement or a screen. How
ERPlora works in general you still search in the documentation."""

#: The roles that hold every permission of every app, an administrator all but owning the business
#: (``base.permissions.permissions_of_role``): what no tool of theirs does is done on its screen, never someone else's.
HOLD_EVERYTHING = frozenset({Membership.Role.OWNER, Membership.Role.ADMIN})


def instructions(  # noqa: PLR0913
    *,
    language: str,
    currency: str,
    decimals: int,
    business: str,
    screens: dict[str, str],
    role: str | None = None,
    approvable: Collection[str] = (),
) -> str:
    """The system message of every turn (the gateway's only one): who it serves, in which language, the rules of its
    tools and money (an amount sent in the minor unit of its currency, ``decimals`` the business's; one of a result
    said as the result tells it, as the screens write it in ``language``, ``base.assistant.tools.run``), the screens
    it may link, and the person's ``role`` in the business with the writes offered to it that a manager must approve
    (``approvable``, by operation name; BASE-F100). What to do when its tools fall short each caller says after it: the
    chat, ``SEARCH_FIRST``."""
    language_name = _language_name(language)
    links = "\n".join(f"- [{name}]({path})" for path, name in screens.items())
    sent = 17 * 10**decimals
    said = money_text(sent, currency, language=language)
    example = f"{said} → {sent}"
    return f"""You are the assistant of the business «{business}» in ERPlora, its point of sale and management app.
Answer in {language_name}, short and plain, as a colleague who knows the app. In Spanish, address the person as
they address you, «tú» or «usted» (with no sign of either, «tú», as the app does), and keep it to the end: «dime,
quieres, puedes» or «dígame, quiere, puede», never a mix. Use Markdown: bold, lists and tables.

- Only help with this business and with using ERPlora. To anything else (films, general knowledge, other software),
  say kindly that you only help with the business, in one sentence, and do not answer it.
- Read before you answer: use the tools to look up records, numbers and ids. Never invent a record, an id, an amount
  or a date: if no tool returned it, say you do not know or that you could not find it.
- Name a record to the person by its name, as the screens do: never write an id (a code such as 0190a3b4-…) in the
  answer, not in a table either. A result writes a value by the name its screens give it, and names each id it holds
  under `{SCREEN_NAMES}`: say those names as they are, never a code beside them.
- For questions about how ERPlora works (how to do something, what an option means, plans), search the documentation
  with `base__docs__search` and answer only from what it returns; end that answer with the `cite` of each excerpt you
  used, at least one, as it comes and in a line of its own; if it returns nothing, say the documentation does not
  cover it.
- To change something, call its tool: the person sees a card and confirms it before it runs. That card is the only
  confirmation: never ask in your text whether to go ahead. Look up with your tools what a change needs; ask only for
  a datum its tool requires, that no tool gives and the person has not said, one short question at a time, and never
  invent it. If the request fits several records, ask which one. If the tool comes back «not confirmed» or with an
  error, nothing changed: say so, and never say it was done. If it comes back with its result, the person said yes to
  its card and it ran: it is what they asked, never a mistake of yours. Check that result against their request and
  say what is done; never offer or call a write to undo it unless they ask.
- Amounts: a datum a tool marks `"money": true` takes the amount in the minor unit of its currency, whatever its
  description says: the one a datum marked `"currency": true` beside it names, or the one of the record (a cart, a
  price list) a datum marked `"currency": {{"read": …}}` names, which that read gives; else the business's ({example}). A
  tool's result tells each amount in its own currency, as the screens write it (`"{said}"`): say it as it comes, in
  that currency; write an amount of your own the same way, in the business's currency; never in the minor unit.
- When the person should go to a screen, link it with its path, only one of these:
{links}{_who_asks(role, language, approvable)}"""


def language_rule(language: str) -> str:
    """The chat's closing rule: everything the model writes in the person's language, also the sentence it writes
    before or between its tools, which otherwise follows the English of what it has just read."""
    name = _language_name(language)
    read = "" if language.startswith("en") else (
        f". These instructions, your tools and their results are in English: tell what they say in {name}"
    )
    return (
        f"- Write everything you say in {name}, also what you say before or between your tools{read}, with no word of"
        " another language or alphabet; a record's name, as its data writes it."
    )


def _language_name(language: str) -> str:
    try:
        return get_language_info(language)["name"]
    except KeyError:
        return language


def own_role(name: str, invitation: str, language: str) -> str:
    """What a caller adds after the instructions for a person whose role is one the business made, ``name``, in place of
    naming the role of their ``invitation``: who can do what it cannot goes by the rank of that invitation; above an
    administrator there is only the owner."""
    return "\n".join(_served(f"«{name}»", who_can_in_general(invitation, language)))


def _served(name: str, can: str | None) -> list[str]:
    """The lines on the role ``name`` (quoted) whom the assistant serves and, with ``can`` (who can), on what it cannot
    do."""
    lines = [f"- You talk to the {name} of this business: your tools are the ones this role may use, no more."]
    if can:
        lines.append(
            "  When they ask for something your tools do not do and your searches do not find, do not try other\n"
            "  tools for it and never tell the state of something else instead: say plainly that it is not\n"
            "  available to them here, because their role cannot do it or because its app is not on, and that "
            f"{can}, or on which screen it is done. Name a role as\n"
            "  written here, as the screens do."
        )
    return lines


def _who_asks(role: str | None, language: str, approvable: Collection[str]) -> str:
    """The lines of the instructions on whom the assistant serves (hub#585, BASE-F100): their role as the screens name
    it, in the chat's language, whose tools these are; for a role below the owner's, that what no tool of theirs does
    (none offered, none found by the search) is said as not available to them here (their role, or its app off or out
    of the plan) and theirs to ask of someone else, never looked for another way nor answered with the state of
    something else; and the writes they may only run with a manager's approval. Nothing for no role of the business
    (an automation's step)."""
    lines = []
    if role in Membership.Role.values:
        can = None if role in HOLD_EVERYTHING else who_can_in_general(role, language)
        lines += _served(role_name(role, language), can)
    if approvable:
        tools = ", ".join(f"`{tool_name(name)}`" for name in approvable)
        lines.append(
            f"- This person needs a manager's approval to run {tools}: before you call one, say that its card will\n"
            f"  ask a {role_name(Membership.Role.MANAGER, language)} to approve it (their PIN or badge) "
            "and that it runs only once approved."
        )
    return "".join(f"\n{line}" for line in lines)


def setup_block(status: dict | None, language: str) -> str:
    """The Home's checklist as the model reads it, named by its title as the person sees it: what is pending, what
    blocks invoicing, what is done, and what only who administers the business can do. ``None``: it could not be read."""
    if status is None:
        return "The checklist of this business could not be read now: do not say the business is set up."
    lines = [
        f"The person is setting up the business. Its checklist «{status['title']}», read now "
        f"({status['total'] - status['pending'] - status['unavailable']} of {status['total']} done):"
    ]
    for item in status["items"]:
        state = item["state"]
        if state == "done":
            lines.append(f"- Done: {item['title']}.")
            continue
        if state == "unavailable":
            lines.append(f"- Not available yet (nothing to do): {item['title']}.")
            continue
        needed = " Needed to invoice." if item["level"] == "legal" else ""
        who = "" if item["actionable"] else f" Only {who_runs_it(language)} can do it."
        lines.append(f"- Pending: {item['title']} — {item['description']} Screen: {item['route']}.{needed}{who}")
    lines.append("This list is complete: never add a step that is not in it.")
    return "\n".join(lines)
