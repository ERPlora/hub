"""What the platform's screens answer reaches the assistant's model by the words those screens say, never by the code:
the PIN pad's settings, what an API key publishes, an app's state, how an import went and why it cannot be retried,
what a file brings, the level of an event, a preview, the copies of the business, the files' space, the release
notes, a role and the steps left to set up the business."""

import json
from types import SimpleNamespace

import pytest

from base.assistant.screen_words import given_as_codes
from base.tests.screen_read import read_as
from base.tests.test_assistant_screen_names import closed_lists
from live.operations import get

IMPORT_READS = ["base.blueprint.import", "base.import.detail"]


@pytest.mark.parametrize("operation", ["base.access.settings", "base.access.settings_update"])
def test_the_pin_pad_s_settings_reach_the_model_as_its_settings_say_them(operation):
    told = read_as(operation, {"pin_inactivity_minutes": 5, "pin_length": 6}, "es")
    assert told == {"pin_inactivity_minutes": "5 min", "pin_length": "6 dígitos"}


def test_what_an_api_key_publishes_reaches_the_model_as_its_sheet_says_it():
    told = read_as("base.api_key.list", {"apps": [{"actions": ["read", "create", "update", "delete"]}]}, "es")
    assert told == {"apps": [{"actions": ["Leer", "Crear", "Modificar", "Borrar"]}]}


@pytest.mark.parametrize(
    ("operation", "answer", "told"),
    [
        (
            "base.api_key.detail",
            {"scopes": {"customer": ["read", "delete"], "*": ["read"]}},
            {"scopes": {"customer": ["Leer", "Borrar"], "*": ["Leer"]}},
        ),
        (
            "base.api_key.list",
            {"keys": [{"scopes": {"sale": ["update"]}}], "grantable": {"*": ["create"]}},
            {"keys": [{"scopes": {"sale": ["Modificar"]}}], "grantable": {"*": ["Crear"]}},
        ),
        ("base.api_key.revoke", {"key": {"scopes": {"*": ["delete"]}}}, {"key": {"scopes": {"*": ["Borrar"]}}}),
    ],
)
def test_what_an_api_key_may_do_in_each_app_reaches_the_model_as_its_sheet_says_it(operation, answer, told):
    """Each app is a key of its own, not a datum's name: the actions under it are named all the same."""
    assert read_as(operation, answer, "es") == told


def test_an_app_reaches_the_model_by_the_state_the_apps_screen_shows():
    assert read_as("base.app.get", {"state": "blocked"}, "es") == {"state": "Necesita suscripción"}
    assert read_as("base.app.get", {"state": "on"}, "es") == {"state": "Activa"}


@pytest.mark.parametrize("operation", IMPORT_READS)
def test_an_import_reaches_the_model_by_its_report_s_words(operation):
    answer = {
        "retry_blocked": "complete",
        "report": {"apps": [{"status": "setup_failed", "datasets": [{"status": "already"}]}, {"status": "not_selected"}]},
    }
    assert read_as(operation, answer, "es") == {
        "retry_blocked": "Todo lo de esta importación entró: no hay nada que reintentar.",
        "report": {"apps": [{"status": "No se ha podido preparar", "datasets": [{"status": "Ya lo tenías"}]}, {"status": "No elegida"}]},
    }


def test_the_list_of_imports_names_each_one_s_words():
    row = {"retry_blocked": "waiting", "report": {"apps": [{"status": "waiting"}]}}
    told = read_as("base.import.list", {"imports": [row], "unfinished": row}, "es")
    said = {
        "retry_blocked": "Lo que falta entrará solo en cuanto sus apps estén listas: todavía no hay nada que reintentar.",
        "report": {"apps": [{"status": "Preparándose"}]},
    }
    assert told == {"imports": [said], "unfinished": said}


def test_a_file_to_import_reaches_the_model_as_the_review_says_what_it_brings():
    answer = {"purpose": "backup", "apps": [{"status": "turns_on"}, {"status": "unknown"}]}
    assert read_as("base.blueprint.inspect", answer, "es") == {
        "purpose": "Copia de seguridad",
        "apps": [
            {"status": "Está desactivada en tu negocio: se activará al cargarla."},
            {"status": "Este negocio no tiene esta app: no se cargará nada suyo."},
        ],
    }


def test_an_event_reaches_the_model_by_the_level_the_log_shows():
    told = read_as("base.event.list", {"entries": [{"level": "info"}, {"level": "warning"}]}, "es")
    assert told == {"entries": [{"level": "Información"}, {"level": "Aviso"}]}


def test_a_file_reaches_the_model_by_what_its_preview_shows():
    assert read_as("base.file.read", {"preview": "table"}, "es") == {"preview": "Hoja de cálculo"}
    assert read_as("base.file.list", {"files": [{"preview": "image"}]}, "es") == {"files": [{"preview": "Imagen"}]}


def test_the_copies_of_the_business_reach_the_model_as_their_screen_says_them():
    answer = {"reset": {"state": "copying"}, "dumps": [{"kind": "reset"}, {"kind": "offboarding"}]}
    assert read_as("base.hub.dumps", answer, "es") == {
        "reset": {"state": "Copiando los datos del negocio antes de vaciar…"},
        "dumps": [{"kind": "Antes de restablecer"}, {"kind": "Al eliminar el negocio"}],
    }


def test_the_space_of_the_files_reaches_the_model_as_the_plan_s_usage_says_it():
    assert read_as("base.plan.usage", {"files": {"status": "near"}}, "es") == {"files": {"status": "Cerca"}}


def test_a_release_note_reaches_the_model_by_the_kind_its_list_shows():
    told = read_as("base.release_note.list", {"items": [{"kind": "improved"}, {"kind": "fixed"}]}, "es")
    assert told == {"items": [{"kind": "Mejora"}, {"kind": "Arreglo"}]}


@pytest.mark.parametrize("operation", ["base.role.create", "base.role.update", "base.role.detail"])
def test_a_role_reaches_the_model_by_the_type_its_list_shows(operation):
    assert read_as(operation, {"origin": "own"}, "es") == {"origin": "Propio"}


def test_a_role_s_permissions_reach_the_model_as_its_sheet_says_them():
    answer = {"apps": [{"permissions": [{"state": "approval"}, {"state": "on"}]}]}
    told = read_as("base.role.detail", answer, "es")
    assert told == {"apps": [{"permissions": [{"state": "Con aprobación"}, {"state": "Permitido"}]}]}


def test_the_steps_to_set_up_the_business_reach_the_model_as_the_checklist_says_them():
    answer = {"items": [{"state": "unavailable", "level": "legal"}, {"state": "done", "level": "functional"}]}
    assert read_as("base.setup.status", answer, "es") == {
        "items": [{"state": "Todavía no disponible", "level": "Necesario para facturar"}, {"state": "Hecho", "level": "Importante"}]
    }
    assert read_as("base.setup.status", {"items": [{"state": "pending"}]}, "es") == {"items": [{"state": "Pendiente"}]}


@pytest.mark.parametrize(
    ("operation", "path"),
    [
        ("base.business.get", "language"),
        ("base.help.get", "language"),
        ("base.blueprint.inspect", "language"),
        ("base.blueprint.list", "templates[].language"),
        ("base.profile.preferences_set", "language"),
        ("base.profile.preferences_set", "palette"),
        ("base.profile.preferences_set", "theme_mode"),
        ("base.profile.get", "palette"),
        ("base.profile.update", "palette"),
        ("base.role.assign", "role"),
    ],
)
def test_a_list_named_by_the_profile_or_the_roles_is_declared_by_the_answer(operation, path):
    [found] = [closed for closed in closed_lists(get(operation)) if closed.path == path]
    assert found.declared


@pytest.mark.parametrize("operation", ["base.profile.get", "base.profile.update"])
def test_the_role_of_my_profile_is_already_its_name_and_no_closed_list(operation):
    """«My profile» says the role by its name (the business's own as it named it, the basic one's in the reader's
    language), never by a code: the choices of a member's role do not make it a list of codes."""
    assert "role" not in [closed.path for closed in closed_lists(get(operation))]


@pytest.mark.parametrize(
    ("operation", "given", "taken"),
    [
        ("base.api_key.create", {"scopes": {"*": ["Leer", "Borrar"]}}, {"scopes": {"*": ["read", "delete"]}}),
        ("base.role.update", {"states": {"inventory.view": "Con aprobación"}}, {"states": {"inventory.view": "approval"}}),
    ],
)
def test_a_name_given_back_under_a_key_the_schema_does_not_list_is_taken_as_its_code(operation, given, taken):
    ctx = SimpleNamespace(language="es")
    assert json.loads(given_as_codes(ctx, get(operation), json.dumps(given))) == taken
