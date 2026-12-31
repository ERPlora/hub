"""The agent answers from the inbox: the ready-made automations that did it are deleted, so nobody is answered twice.

A business that had one of them on goes on answering by itself, one that answered by hand goes on by hand, and whoever
waited for a yes in Automations is left needing attention. Automations is read in SQL: a business may not have it."""

from django.db import migrations

REPLIES = [
    "whatsapp_inbox/appointment_from_whatsapp",
    "whatsapp_inbox/reservation_from_whatsapp",
    "whatsapp_inbox/questions_from_whatsapp",
]
#: Who deleted them, for the way back.
TAKEN_OVER = "whatsapp_inbox"
THEIRS = "SELECT id FROM flow_flow WHERE recipe = ANY(%s) AND deleted_at IS NULL"

LEFT_WAITING = f"""
UPDATE whatsapp_inbox_conversation SET needs_attention = true
WHERE status = 'open' AND id::text IN (
    SELECT input->>'conversation_id' FROM flow_flowrun WHERE status = 'asking' AND flow_id IN ({THEIRS})
)"""
CLOSE_QUESTIONS = f"""
UPDATE flow_question SET status = 'cancelled', decided_at = now()
WHERE status = 'pending' AND flow_id IN ({THEIRS})"""
END_RUNS = f"""
UPDATE flow_flowrun SET status = 'cancelled', error_code = 'flow.deleted', finished_at = now(), resume_at = NULL
WHERE status IN ('running', 'waiting', 'calling', 'asking') AND flow_id IN ({THEIRS})"""
DELETE = f"UPDATE flow_flow SET deleted_at = now(), updated_by = '{TAKEN_OVER}' WHERE id IN ({THEIRS})"
BRING_BACK = f"UPDATE flow_flow SET deleted_at = NULL WHERE recipe = ANY(%s) AND updated_by = '{TAKEN_OVER}'"


def has_automations(cursor) -> bool:
    """Whether the business has Automations' tables, with ready-made ones."""
    cursor.execute(
        "SELECT count(*) FROM information_schema.columns WHERE table_schema = current_schema()"
        " AND (table_name, column_name) IN (('flow_flow', 'recipe'), ('flow_question', 'flow_id'))"
    )
    return cursor.fetchone()[0] == 2


def take_over(apps, schema_editor):
    answered = False
    with schema_editor.connection.cursor() as cursor:
        if has_automations(cursor):
            cursor.execute(f"{THEIRS} AND enabled", [REPLIES])
            answered = cursor.fetchone() is not None
            for statement in (LEFT_WAITING, CLOSE_QUESTIONS, END_RUNS, DELETE):
                cursor.execute(statement, [REPLIES])
    conversations = apps.get_model("whatsapp_inbox", "Conversation").objects
    settings = apps.get_model("whatsapp_inbox", "Settings").objects
    if not answered and conversations.using(schema_editor.connection.alias).exists():
        settings.using(schema_editor.connection.alias).update_or_create(singleton=True, defaults={"auto_reply": False})


def bring_back(apps, schema_editor):
    with schema_editor.connection.cursor() as cursor:
        if has_automations(cursor):
            cursor.execute(BRING_BACK, [REPLIES])


class Migration(migrations.Migration):
    dependencies = [("whatsapp_inbox", "0019_agent_answers")]

    operations = [migrations.RunPython(take_over, bring_back)]
