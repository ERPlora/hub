"""What the agent asks for while it talks with a customer, done or refused (``customer_rules``): only the operations of the
conversation, on the card of the number that writes, telling the model only what that customer may know."""

import json

from live.assistant import error_content
from live.errors import Conflict, OperationError

from apps.agent import acting, tools
from apps.agent.gateway import Call
from apps.customer.models import Customer
from apps.whatsapp_inbox import customer_rules as rules
from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.queries.conversations import profile_name

from .proposals import Talk, for_the_customer, for_the_team
from .writes import _live_card_id, _only_card_of

SEVERAL_CARDS = "Not made: several customer cards have this number. Leave it to the team."


def heard(talk: Talk, call: Call) -> str:
    """What the model hears of ``call``."""
    try:
        if call.name == tools.DESCRIBE:
            return tools.described(talk.ctx.scope, talk.task, call)
        asked = tools.asked_for(talk.task, call)
        return _done(talk, asked.name, json.loads(asked.arguments))
    except (tools.NotDone, rules.Refused) as refused:
        return refused.content
    except OperationError as refused:
        return error_content(refused.code, str(refused), refused.fields)


def _done(talk: Talk, name: str, sent: dict) -> str:
    rule = rules.RULES[name]
    their_yes = {rules.THEIR_YES: str(sent.pop(rules.THEIR_YES, "") or "")} if rule.yes == "customer" else {}
    data = rules.filled(name, sent, _who(talk, name))
    if rule.whose:
        _must_be_theirs(talk, rule, data)
    if rule.yes == "team":
        return for_the_team(talk, name, data)
    if rule.yes == "customer":
        return for_the_customer(talk, name, data | their_yes)
    outcome = acting.run(talk.ctx.scope, talk.task, name, json.dumps(data, ensure_ascii=False))
    return rules.told(name, outcome.content) if outcome.outcome == "ok" else outcome.content


def _who(talk: Talk, name: str) -> rules.Who:
    """The customer of the conversation; one with no card gets it with the first booking they make."""
    conversation, card = talk.conversation, card_of(talk.conversation)
    if card is None and rules.RULES[name].opens_card:
        card = _new_card(talk)
    return rules.Who(phone=conversation.phone, card=card)


def card_of(conversation: Conversation) -> str | None:
    """The card the conversation is joined to or, without one, the only one with its number."""
    card = _live_card_id(conversation) or _only_card_of(conversation.phone)
    return str(card) if card else None


def _new_card(talk: Talk) -> str:
    conversation = talk.conversation
    if Customer.objects.live().filter(phone=conversation.phone).exists():
        raise Conflict(SEVERAL_CARDS, code="whatsapp_inbox.several_cards")
    data = {"name": profile_name(talk.ctx, conversation), "phone": conversation.phone, "source": "whatsapp"}
    made = acting.call(talk.ctx.scope, talk.task.app, "customer.customer.create", data, language=talk.task.language)
    return str(made.id)


def _must_be_theirs(talk: Talk, rule: rules.Rule, data: dict) -> None:
    names, read = rule.whose
    asked = {key: data[key] for key in names if data.get(key)}
    record = acting.call(talk.ctx.scope, talk.task.app, read, asked, language=talk.task.language)
    if str(record.customer_id) != card_of(talk.conversation):
        raise rules.Refused("whatsapp_inbox.only_this_customer", rules.ONLY_THIS_CUSTOMER)

