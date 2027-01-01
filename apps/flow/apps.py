"""The flow app: automations — «when this happens, do that» — and the engine that runs them (WORKBOOK.md).

An automation starts on an event of another app, on a schedule, on a date or by hand, and runs its steps
in one column: other apps' actions and reads, by their operation's name (so it requires none of them), a
condition that ends it quietly when not met, and waits.
"""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy, pgettext_lazy
from live.meta import BellCounter, Category, DeviceNotice, Help, LiveAppConfig, Nav

from apps.flow.events import QUESTION_ASKED, WAITING_EVENTS
from apps.flow.screen_lists import SCREEN_LISTS

#: The actor prefix of what a run does (``flow_run:<id>``): the outbox keeps it, the loop guard reads it.
RUN_ACTOR = "flow_run:"


class FlowConfig(LiveAppConfig):
    name = "apps.flow"
    label = "flow"
    blueprint_stays = {
        "FlowRun": "history",
        "Draft": "internal",
        "Secret": "outside",
        "Question": "history",
    }
    kind = "app"
    verbose_name = _("Automations")
    # Registered in the shell (ION_ICONS); `git-branch` waits in UI-REQUESTS.md.
    icon = "ion:sync-outline"
    category = Category.ORGANIZATION
    premium = False
    # The public store's texts, which register_apps writes to shared.app.
    summary = _(
        "Rules that run on their own when something happens, on a schedule or by hand: repetitive work, done for you."
    )
    # The store's card says what it does today: it starts when something happens in the business (FLOW-F21), at a
    # time, on a date or by hand, and the assistant drafts one when asked (FLOW-F17).
    description = _(
        "Automations runs the repetitive work for you: when something happens in your business, every day, week or "
        "month at a time, on a date, or when you run it, it does what you told it, such as leaving a task or a note "
        "on a customer's card. Start from a ready-made card or ask the assistant to draft one, allow it only what it "
        "needs, try it without effects, turn it on and read in plain words what it did each time."
    )
    # A salon and a restaurant both automate their follow-ups and their opening and closing chores.
    verticals = ["hair_salon", "restaurant"]
    # The agent does the «Ask the agent» steps. Other apps' actions and reads are called by their operation's name,
    # never by their models: an automation that names an app that is off fails with its reason, visible in its history.
    requires = ["agent"]
    # What another app's reaction records in answer to a run's work keeps the run's actor (base.relay passes it on), so
    # the loop guard follows a chain through that app too (FLOW-F21).
    carried_actors = [RUN_ACTOR]
    # What the agent does here (apps.agent.work): the owner reads it before assigning it.
    agent_work = _("Does the steps of your automations that need to think: it reads, decides and carries on.")
    default_auto_field = "django.db.models.BigAutoField"
    # The state of an automation as its row says it: what the assistant reads beside the code of its `state`.
    choices = {
        "state": (
            ("active", pgettext_lazy("automation state", "Active")),
            ("paused", pgettext_lazy("automation state", "Paused")),
            ("unfinished", pgettext_lazy("automation state", "Unfinished")),
        ),
        # The lists of its screens that no field holds.
        **SCREEN_LISTS,
    }
    # What these words mean to the Hub's assistant (base.assistant.relevance.synonyms). An automation (flow.flow), its steps and
    # the question it waits on (flow.question) are named by their phrases and never by the word: «automatización» shares
    # its stem with «automático» («la respuesta automática»), «pasos» with «pasó» («¿qué pasó con…?», so no «qué paso»
    # nor «de paso») and «pregunta» with its verb («se les pregunta»). A run is its «ejecución» (flow.run), the
    # assistant's draft its «borrador» (flow.draft; «borra», «bórralo» and «borrada» stem apart from it) and a
    # ready-made one an app brings its «receta» or «prefabricada» (flow.recipe).
    assistant_synonyms = (
        (
            "flujo", "flow", "an automation", "a new automation", "the automation", "this automation",
            "that automation", "each automation", "any automation", "the automations", "my automations",
            "your automations", "which automations", "what automations",
            *(f"{one} automatizacion" for one in ("la", "una", "esta", "esa", "cada", "alguna", "ninguna", "otra")),
            *(f"{one} automatizacion" for one in ("nueva", "mi", "tu", "su", "de")),
            *(f"{many} automatizaciones" for many in ("las", "unas", "estas", "esas", "todas", "otras", "que")),
            *(f"{many} automatizaciones" for many in ("cuantas", "mis", "tus", "sus", "nuestras", "de")),
        ),
        ("ejecucion", "ejecuciones", "run", "runs"),
        (
            "step", "steps", "paso a paso",
            *(f"{one} paso" for one in ("el", "un", "ese", "este", "cada", "primer", "ultimo", "otro", "algun")),
            *(f"{one} paso" for one in ("ningun", "mi", "tu", "su")),
            *(f"{many} pasos" for many in ("los", "unos", "esos", "estos", "todos", "otros", "nuevos", "que")),
            *(f"{many} pasos" for many in ("cuantos", "mis", "tus", "sus", "de")),
        ),
        (
            "question", "questions",
            *(f"{one} pregunta" for one in ("la", "una", "esa", "esta", "cada", "primera", "ultima", "otra", "alguna")),
            *(f"{one} pregunta" for one in ("ninguna", "mi", "tu", "su")),
            *(f"{many} preguntas" for many in ("las", "unas", "esas", "estas", "todas", "otras", "nuevas", "que")),
            *(f"{many} preguntas" for many in ("cuantas", "mis", "tus", "sus", "de")),
        ),
        ("borrador", "borradores", "draft", "drafts"),
        ("receta", "recetas", "prefabricada", "prefabricadas", "recipe", "recipes"),
    )
    # Viewing, managing, and answering what an automation asks (FLOW-F29): what is asked of employees,
    # and what is asked of managers.
    permissions = {
        "flow.view": _("View automations, their runs and drafts"),
        "flow.manage": _(
            "Create, change, turn on, run and delete automations, and answer what they ask whoever runs the business"
        ),
        "flow.answer": _("Answer what automations ask employees"),
        "flow.answer_manager": _("Answer what automations ask managers"),
    }
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included). An automation acts
    # in the name of the business with nobody watching: only the owner and the admin see,
    # change or run them; a manager and an employee only answer the questions asked of their role.
    role_permissions = {
        "hub_owner": ["flow.*"],
        "hub_admin": ["flow.*"],
        "hub_manager": ["flow.answer", "flow.answer_manager"],
        "hub_employee": ["flow.answer"],
    }
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with `icon =`
    # as the module's own icon.
    navigation = [
        Nav("automations", _("Automations"), "ion:sync-outline", "/flow/automations", permission="flow.answer")
    ]
    # FLOW-F40: whoever may answer a question an automation waits on is told by the bell and by the installed app; both
    # lead to «Waiting for your answer», on top of the page.
    bell = [
        BellCounter(
            key="waiting_for_you",
            operation="flow.question.count_pending",
            route="/flow/automations",
            label=_("Automations waiting for your answer"),
            icon="ion:sync-outline",
            permission="flow.answer",
            refresh_on=WAITING_EVENTS,
            severity="warning",
            title=ngettext_lazy(
                "%(count)d automation is waiting for your answer",
                "%(count)d automations are waiting for your answer",
                "count",
            ),
            body=_("Nothing goes ahead until you say yes or no."),
            action_label=_("Answer now"),
            due="earliest",
        )
    ]
    notices = [
        DeviceNotice(
            key="waiting_for_you",
            operation="flow.question.notices",
            title=[_("An automation is waiting for your answer")],
            body=["{flow_name}", "{asks}"],
            route="/flow/automations",
            permission="flow.answer",
            refresh_on=[QUESTION_ASKED],
        )
    ]
    help = Help(
        flow_videos={
            "FLOW-F03": {"es": ["hS1JnwqhazQ"], "en": ["rgUpHImGgqo"]},
            "FLOW-F04": {"es": ["KdyrsnAob04"], "en": ["tiQFY0PelRI"]},
            "FLOW-F06": {"es": ["kQOTaBEa8RA"], "en": ["1S10qfeVOsU"]},
            "FLOW-F07": {"es": ["kQOTaBEa8RA"], "en": ["1S10qfeVOsU"]},
            "FLOW-F08": {"es": ["nA4uhWRGg8k"], "en": ["Pe0hL47mrTU"]},
            "FLOW-F09": {"es": ["lBF8f3kE-RI"], "en": ["VV7E694ofOg"]},
            "FLOW-F10": {"es": ["lBF8f3kE-RI"], "en": ["VV7E694ofOg"]},
            "FLOW-F11": {"es": ["nsf883pzXH8"], "en": ["69FcCkAcanY"]},
            "FLOW-F12": {"es": ["sadTUoif9WM"], "en": ["bnK30N45oRM"]},
            "FLOW-F13": {"es": ["k-whftpZ9jo"], "en": ["PeHMnFjK6xM"]},
            "FLOW-F14": {"es": ["lBF8f3kE-RI"], "en": ["VV7E694ofOg"]},
            "FLOW-F15": {"es": ["01L8dfo7kt8"], "en": ["Hvd4w9HTfEs"]},
            "FLOW-F16": {"es": ["01L8dfo7kt8", "FWKrFLyO27Q"], "en": ["Hvd4w9HTfEs", "AO3r6TmVNvM"]},
            "FLOW-F24": {"es": ["FWKrFLyO27Q"], "en": ["AO3r6TmVNvM"]},
            "FLOW-F25": {"es": ["nsf883pzXH8"], "en": ["69FcCkAcanY"]},
            "FLOW-F29": {"es": ["2p5vlYMyigE"], "en": ["lwZwDu24gjc"]},
            "FLOW-F33": {"es": ["hS1JnwqhazQ"], "en": ["rgUpHImGgqo"]},
            "FLOW-F34": {"es": ["hS1JnwqhazQ"], "en": ["rgUpHImGgqo"]},
            "FLOW-F35": {"es": ["DGub4fEPBzE"], "en": ["XOpfDSEqGQg"]},
        },
    )
    # FLOW-F16, FLOW-F22, FLOW-F23 and FLOW-F30: the worker runs them as the system (cron in UTC), in each business it
    # serves, in its database and on its scope (base.hub_visits), in the first time of their cron at which their
    # ``pending`` says something is due: an automation's time, the end of a wait or of a call's lease, a question's
    # deadline, a finished run the history forgets. While nothing is, never.
    scheduled_tasks = [
        {
            "name": "fire_due",
            "operation": "flow.schedule.fire_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "flow.schedule.next_fire",
        },
        {
            "name": "resume_due",
            "operation": "flow.run.resume_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "flow.run.next_resume",
        },
        # FLOW-F16: the history forgets the finished runs older than 90 days, at most once an hour.
        {
            "name": "prune",
            "operation": "flow.run.prune",
            "cron": "17 * * * *",
            "catch_up": "collapse",
            "pending": "flow.run.next_prune",
        },
        # FLOW-F30: the questions nobody answered in time.
        {
            "name": "expire_questions",
            "operation": "flow.question.expire_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "flow.question.next_expiry",
        },
    ]

    def ready(self) -> None:
        # The words of the events, which System shows too: base imports no app, so this app hands them over. Imported
        # here because phrasing reads the apps' registry, ready only now.
        from apps.flow import phrasing
        from base import event_words

        event_words.provide(phrasing.event_words)

    def blueprint_datasets(self) -> list:
        """What of Automations travels in an export of the business (BASE-F35): its automations, paused and with no
        permission given."""
        from apps.flow import blueprint  # base.blueprint loads the apps' models, not loaded yet when this module is

        return blueprint.DATASETS

    agent_waiting_resume = "flow.run.resume_due"

    def agent_waiting_since(self):
        """Since when the oldest turn of the agent nobody has begun waits (``base.agent_waits``)."""
        from apps.flow import queries  # the models are not loaded yet when this module is

        return queries.scheduled_pending.agent_waiting_since()
