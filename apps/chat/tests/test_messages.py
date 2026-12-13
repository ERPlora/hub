"""A conversation's messages as the chat shows them: by pages, the newest page first and each page oldest first, with
who wrote each one and its files."""

import uuid

from apps.chat.models import Attachment, Conversation, Message
from apps.chat.queries.messages import messages_page, preview

from .conftest import HUB_DB

pytestmark = HUB_DB


def conversation() -> Conversation:
    return Conversation.objects.create(email="carmen@correo.example", token_hash=uuid.uuid4().hex * 2, language="es")


def written(chat: Conversation, text: str, author: str = Message.Author.CUSTOMER, name: str = "") -> Message:
    return Message.objects.create(conversation=chat, author=author, author_name=name, text=text, client_key=uuid.uuid4())


def test_each_message_says_who_wrote_it_and_carries_its_files():
    chat = conversation()
    written(chat, "¿Tenéis hueco el sábado?")
    answer = written(chat, "Sí, a las 10", Message.Author.TEAM, "Marta")
    photo = Attachment.objects.create(message=answer, name="hueco.jpg", content_type="image/jpeg", size=3, file_key="k")
    page = messages_page(chat, None, 50)
    assert page["has_more"] is False
    asked, answered = page["messages"]
    assert (asked["author"], asked["author_name"], asked["text"], asked["attachments"]) == (
        "customer", "", "¿Tenéis hueco el sábado?", [],
    )  # fmt: skip
    assert (answered["author"], answered["author_name"]) == ("agent", "Marta")
    assert answered["attachments"] == [{"id": photo.id, "name": "hueco.jpg", "content_type": "image/jpeg", "size": 3}]


def test_the_earlier_messages_come_by_pages():
    chat = conversation()
    sent = [written(chat, str(n)) for n in range(5)]
    newest = messages_page(chat, None, 2)
    assert ([m["text"] for m in newest["messages"]], newest["has_more"]) == (["3", "4"], True)
    earlier = messages_page(chat, sent[3].id, 2)
    assert ([m["text"] for m in earlier["messages"]], earlier["has_more"]) == (["1", "2"], True)
    oldest = messages_page(chat, sent[1].id, 2)
    assert ([m["text"] for m in oldest["messages"]], oldest["has_more"]) == (["0"], False)


def test_a_page_before_a_message_of_another_conversation_is_empty():
    chat, other = conversation(), conversation()
    written(chat, "Hola")
    elsewhere = written(other, "Otra")
    assert messages_page(chat, elsewhere.id, 50) == {"messages": [], "has_more": False}


def test_the_list_shows_the_start_of_a_message_on_one_line_or_the_names_of_its_files():
    assert preview("  Hola,\n¿tenéis hueco?  ", ["foto.jpg"]) == "Hola, ¿tenéis hueco?"
    assert preview("", ["foto.jpg", "plano.pdf"]) == "foto.jpg, plano.pdf"
    assert len(preview("x" * 500, [])) == 160
