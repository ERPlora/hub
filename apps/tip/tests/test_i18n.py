"""Every visible text of the tips app has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps import tip
from apps.tip import queries, schemas, services
from apps.tip.models import Declaration, Payout, Pool, PoolShare, Rule, RuleRole, RuleTipOut, Settings, Tip
from apps.tip.queries import policy
from apps.tip.queries import pools as pool_reads
from apps.tip.schemas import split
from apps.tip.services import declarations, drawer, payouts, pools, rules
from apps.tip.services import tips as tip_services
from base.tests.po import (
    catalogue_key,
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    model_texts,
    module_texts,
    operation_titles,
    untranslated,
)

LOCALE = Path(apps.get_app_config("tip").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set[str]:
    """Every lazy text the app shows (store, permissions, admin, choices, error messages), by its catalogue key."""
    config = apps.get_app_config("tip")
    lazies = [
        *config_texts(config),
        *config.permissions.values(),
        *module_texts(queries, schemas, services),
        *model_texts((Settings, Tip, Rule, RuleRole, RuleTipOut, Declaration, Pool, PoolShare, Payout)),
        *Payout.Way.labels,
        *Tip.Status.labels,
        *Rule.SplitBy.labels,
        *RuleTipOut.Base.labels,
    ]
    return {catalogue_key(text) for text in lazies} | operation_titles(tip.__name__.rsplit(".", 1)[-1])


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=40, with_context=2) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts():
    with translation.override("es"):
        assert str(apps.get_app_config("tip").verbose_name) == "Propinas"
        assert str(Tip.Status.VOIDED.label) == "Anulada"
        assert str(drawer.CASH_REGISTER_CLOSED) == (
            "La caja está cerrada: abre una sesión de caja para anotar una propina en efectivo."
        )
        assert str(tip_services.SALE_VOIDED) == "Esa venta está anulada: no admite propina."
        assert str(schemas.SAY_REASON) == "Escribe el motivo."
        assert str(schemas.SAME_SUGGESTION) == "Esa sugerencia ya está."
        assert str(queries.MEMBER_NOT_LINKED) == (
            "Tu usuario no está vinculado a ninguna ficha de Personal: pide a un responsable que la vincule en Personal."
        )


def test_spanish_texts_of_the_split():
    with translation.override("es"):
        assert str(declarations.NO_SHIFT_TODAY) == "No tienes una jornada fichada hoy."
        assert str(policy.ATTENDANCE_OFF) == "Control horario no está activo: el reparto sale de las jornadas fichadas."
        assert str(policy.DAY_WITHOUT_TIPS) == "Ese día no tiene propinas."
        assert str(rules.ROLE_IN_A_POOL) == "Ese puesto ya está en un bote."
        assert str(rules.RULE_NAME_TAKEN) == "Ya hay una regla con ese nombre."
        assert str(rules.SAME_ROLE) == "Un puesto no puede dar y recibir en el mismo reparto."
        assert str(split.SOME_POINTS) == "Algún puesto del bote tiene que tener puntos."
        assert str(split.NOTHING_TO_SPLIT) == "Elige los puestos del bote o añade un reparto a otro puesto."
        assert [str(label) for label in Rule.SplitBy.labels] == ["Por horas fichadas", "A partes iguales"]


def test_spanish_texts_of_approving_and_paying():
    with translation.override("es"):
        assert str(pools.NO_RULES) == "Sin reparto: cada propina es de quien atendió."
        assert str(pools.ALREADY_SETTLED) == "Ese día ya está repartido."
        assert str(pools.NOT_SETTLED) == "Ese día no está repartido."
        assert str(pools.SHIFTS_NOT_CLOSED) == (
            "Hay jornadas de ese día sin cerrar o por revisar: corrígelas en Control horario antes de aprobar."
        )
        assert str(pools.ALREADY_PAID) == "Ese día ya tiene propinas pagadas."
        assert str(pool_reads.TO_ADD) == "Ese día ya está repartido: reábrelo para añadir propinas."
        assert str(pool_reads.TO_CHANGE) == "Ese día ya está repartido: reábrelo para cambiar sus propinas."
        assert str(payouts.OVER_PENDING) == "No se puede pagar más de lo pendiente."
        assert str(drawer.PAY_OUT_CLOSED) == "La caja está cerrada: abre una sesión de caja para pagar en efectivo."
        assert [str(label) for label in Payout.Way.labels] == ["En efectivo, de la caja", "Por otra vía"]
