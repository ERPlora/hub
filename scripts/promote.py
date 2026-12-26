"""Takes develop to pre, and what pre has deployed to main, a batch at a time (.github/workflows/promote.yml).

    python3 -m scripts.promote

Each run does one step of each stage and never waits for a battery or a deploy: the state is on GitHub, so the next run
goes on from there.
A promotion is a snapshot: the branch release/<sha> on a commit and its pull request, which the merge queue of
the branch it enters tests whole, once for the batch, and merges with a merge commit.

From develop to pre: the tip, once MIN_CHANGES wait or the oldest has waited MAX_AGE_MIN minutes. A red batch is closed
and its first half is tried, then the half that is left: what passes enters pre, so an intermittent failure clears
itself. A red half may hold a change that a later one already fixed, so the tip is tried before that half is cut any
further, and once more before it is blamed if develop has moved since: a tip that passes takes everything in. With one
guilty change left, or after MAX_HALVINGS, it stops until a change whose title starts with «Revert» enters develop.
A branch that fails before the queue takes it was never tested whole: the same batch is tried once more, and the second
time somebody is told.
From pre to main: the newest commit of pre whose deploy ended in green, which asks /readyz last. A red batch is tried
once more and then waits for the next one that pre deploys.
What needs somebody opens a Bug (promotion_alarm.py). A target that already holds the changes gets no promotion.

Env: GH_TOKEN (the promotions' App), APP_SLUG (its name), ISSUES_TOKEN (the job's), GITHUB_REPOSITORY; optional PROMOTE_MAIN (auto, or manual:
main waits for NOW=main), NOW (pre or main: replaces what is open towards that branch with the newest, at once) and
RED_BRANCH (the branch whose run has just ended without passing: its promotion is leaving the queue).
"""

import os
import sys
from dataclasses import dataclass
from datetime import UTC, datetime
from itertools import pairwise

from scripts import promotion_github as github
from scripts.promotion_alarm import clear_alarm, raise_alarm
from scripts.promotion_github import Change, Promotion, PromotionError, Stage, names

TO_PRE, TO_MAIN = Stage("develop", "pre"), Stage("pre", "main")
MIN_CHANGES = 6
MAX_AGE_MIN = 30
MAX_HALVINGS = 4
TRIES = 2


@dataclass(frozen=True)
class Plan:
    """The next step when no promotion is open: a snapshot of a batch, or none, and why it stopped, if it did."""
    batch: tuple[Change, ...] = ()
    halving: int = 0
    stopped: str = ""
    healthy: bool = True
    reds: tuple[Promotion, ...] = ()  # the red promotions that explain the stop: the blamed batch first


@dataclass(frozen=True)
class Red:
    """A promotion that went red, and where it ends among the changes that wait."""
    end: int
    promotion: Promotion


def setting(name: str, default: str, known: tuple[str, ...]) -> str:
    value = os.environ.get(name) or default
    if value not in known:
        raise PromotionError(f"{name} is «{value}», not one of: {', '.join(filter(None, known))}")
    return value


def age_minutes(change: Change) -> float:
    return (datetime.now(UTC) - datetime.fromisoformat(change.date)).total_seconds() / 60


def reds_of_the_hunt(changes: list[Change], promotions: list[Promotion]) -> list[Red]:
    """The red batches still outside pre since the last promotion that started from the tip, newest first."""
    position = {change.sha: index for index, change in enumerate(changes)}
    reds = []
    for promotion in promotions:
        if promotion.state == "CLOSED" and promotion.head in position:
            reds.append(Red(position[promotion.head], promotion))
        if promotion.halving == 0:
            break
    return reds


def plan_for_pre(changes: list[Change], promotions: list[Promotion]) -> Plan:
    reds = reds_of_the_hunt(changes, promotions)
    if reds:
        return after_red(changes, reds, promotions[0])
    if len(changes) >= MIN_CHANGES or age_minutes(changes[0]) >= MAX_AGE_MIN:
        return Plan(tuple(changes))
    print(f"{len(changes)} changes wait for pre")
    return Plan()


def after_red(changes: list[Change], reds: list[Red], latest: Promotion) -> Plan:
    red = min(item.end for item in reds)
    if any(change.is_revert for change in changes[red + 1:]):
        return Plan(tuple(changes), healthy=False)
    batch = changes[:red + 1]
    # A cut between a change and its revert would blame a change that is already out.
    first_cut = max((index for index, change in enumerate(batch) if change.is_revert), default=0)
    cuts = range(first_cut, red)
    # A batch that cannot be cut is tried twice: the first red may be an intermittent failure.
    stops = latest.state == "CLOSED" and (latest.halving >= MAX_HALVINGS or (not cuts and latest.halving > 0))
    if tip_is_due(changes, reds, latest, stops):
        return Plan(tuple(changes), latest.halving, healthy=False)
    if stops:
        blamed = next(item.promotion for item in reds if item.end == red)
        widest = max(reds, key=lambda item: item.end)
        return Plan(stopped=f"{'Culpable' if len(batch) == 1 else 'Quedan sospechosas'}: {names(batch)}.", healthy=False,
                    reds=(blamed, widest.promotion) if widest.end > red else (blamed,))
    if latest.halving >= MAX_HALVINGS:
        return Plan(tuple(changes), healthy=False)
    cut = cuts[(len(cuts) - 1) // 2] if cuts else red
    return Plan(tuple(changes[:cut + 1]), latest.halving + 1, healthy=False)


def tip_is_due(changes: list[Change], reds: list[Red], latest: Promotion, stops: bool) -> bool:
    """Whether the smallest red batch, just tried, may be red for something that a later change already fixed."""
    ends = [item.end for item in reds]
    if latest.halving == 0 or reds[0].promotion != latest or ends[0] != min(ends) or ends[0] == len(changes) - 1:
        return False
    # Halves only get smaller, so a red one that ends after the one before it was the tip.
    tried = any(newer > older for newer, older in pairwise(ends))
    return not tried or (stops and max(ends) < len(changes) - 1)


def plan_for_main(changes: list[Change], promotions: list[Promotion], now: bool) -> Plan:
    outside = {change.sha for change in changes}
    last: dict[str, dict] = {}  # the last deploy that ended of each commit, newest first
    for run in github.deploys(TO_MAIN.source):
        if run["sha"] in outside and run["status"] == "completed" and run["conclusion"] != "cancelled":
            last.setdefault(run["sha"], run)
    over = list(last.values())
    green = next((run["sha"] for run in over if run["conclusion"] == "success"), "")
    healthy = not over or over[0]["conclusion"] == "success"
    if not healthy:
        raise_alarm(TO_MAIN, over[0]["url"], f"El despliegue de `pre` ha salido en rojo y ese lote no llega a `main`:"
                                             f" {over[0]['url']}")
    if not green:
        return Plan(healthy=healthy)
    reds = [promotion for promotion in promotions if promotion.state == "CLOSED" and promotion.head == green]
    batch = tuple(github.changes(TO_MAIN, green))
    if len(reds) >= TRIES and not now:
        return Plan(stopped=f"El lote ha salido en rojo {TRIES} veces hacia `main`, aunque pasó en `pre`:"
                            f" {names(batch)}.", healthy=False)
    if not now and setting("PROMOTE_MAIN", "auto", ("auto", "manual")) == "manual":
        print(f"::notice::{green[:7]} is deployed in pre and waits for the go-ahead: run promote.yml with main")
        return Plan(healthy=healthy)
    return Plan(batch, healthy=healthy and not reds)


def follow(stage: Stage, promotion: Promotion) -> bool:
    """Looks at the open promotion; true when it had to be closed, so the next one can go at once."""
    view = github.settled_view(promotion)
    # GitHub may take it out of the queue as merged a moment before the pull request reads so.
    if view["queued"] or view["removed"] == "merged":
        return False
    if "conflict" in view["removed"] or view["mergeable"] == "CONFLICTING":
        raise_alarm(stage, f"conflict {promotion.number}", f"#{promotion.number} está en conflicto con"
                    f" `{stage.target}`, que tiene algo que `develop` no conoce: se trae a `develop` con una PR"
                    " fusionada con merge commit y se lanza `promote.yml` a mano.")
        return False
    if view["removed"] == "manual":
        raise_alarm(stage, f"manual {promotion.number}", f"Alguien sacó #{promotion.number} de la cola a mano: se lanza"
                    f" `promote.yml` a mano con `{stage.target}` cuando pueda seguir.")
        return False
    if view["removed"]:
        close_red(stage, promotion)
        return True
    if not failed_before_the_queue(stage, promotion) and not view["waiting"]:
        github.enqueue(promotion)
    return False


def failed_before_the_queue(stage: Stage, promotion: Promotion) -> bool:
    """Tries the same batch once more when the run of ci on its branch, not the battery, went red, and then tells it."""
    reds = github.red_branch_runs(promotion)
    retired = sum(other.untested and other.head == promotion.head for other in github.promotions(stage))
    # The run of the second try may not be there yet: a red one that is already accounted for is not its own.
    if len(reds) <= retired:
        return False
    if retired:
        raise_alarm(stage, f"branch {promotion.number}", f"La comprobación de la rama de #{promotion.number} ha fallado"
                    f" dos veces y el lote no llega a la cola: {reds[0]}. Al relanzar esa ejecución y pasar, la"
                    " promoción sigue sola.")
        return True
    batch = github.changes(stage, promotion.head)
    github.retire_untested(promotion, f"No llegó a la cola de fusión: falló la comprobación de su rama, {reds[0]}. El"
                                      " mismo lote se intenta otra vez en una PR nueva.")
    github.open_promotion(stage, batch, promotion.halving)
    return True


def close_red(stage: Stage, promotion: Promotion) -> None:
    suspects = names(github.changes(stage, promotion.head)) or "ninguna"
    github.close_promotion(promotion, f"La batería completa ha salido en rojo con este lote:"
                                      f" {github.queue_run(stage, promotion)}. `{stage.target}` no se ha tocado."
                                      f" Sospechosas: {suspects}.")


def advance(stage: Stage, now: bool) -> None:
    promotions = github.promotions(stage)
    opened = next((promotion for promotion in promotions if promotion.state == "OPEN"), None)
    if opened and not now:
        if not follow(stage, opened):
            return
        promotions = github.promotions(stage)
    promotions = [promotion for promotion in promotions if not promotion.untested]
    plan = plan_for(stage, promotions, now)
    if plan.stopped:
        blamed, *widest = plan.reds or promotions[:1]
        text = f"{plan.stopped} La batería completa cae en {github.queue_run(stage, blamed)}"
        if widest:
            text += (f" y, con los cambios que le siguen, en {github.queue_run(stage, widest[0])}: si allí caen otras"
                     " pruebas, este fallo puede estar ya arreglado y el que queda ser de un cambio posterior.")
        raise_alarm(stage, f"stopped {blamed.number}", text)
    elif plan.healthy and promotions and promotions[0].state == "MERGED":
        clear_alarm(stage)
    if plan.batch:
        promote(stage, plan, opened if now else None)


def plan_for(stage: Stage, promotions: list[Promotion], now: bool) -> Plan:
    changes = github.changes(stage)
    if not changes:
        return Plan()
    if stage == TO_MAIN:
        return plan_for_main(changes, promotions, now)
    return Plan(tuple(changes)) if now else plan_for_pre(changes, promotions)


def promote(stage: Stage, plan: Plan, replaced: Promotion | None) -> None:
    method = github.queue_method(stage)
    if method != "MERGE":
        raise PromotionError(f"the merge queue of {stage.target} merges with «{method}», not with a merge commit:"
                             f" {stage.source} would never read as promoted")
    if github.deploys_are_frozen():
        print("deploy.yml is switched off: nothing is promoted")
        return
    if replaced:
        github.close_promotion(replaced, f"La sustituye una promoción de lo último de `{stage.source}`.")
    github.open_promotion(stage, list(plan.batch), plan.halving)
    opened = next((item for item in github.promotions(stage) if item.state == "OPEN"), None)
    if opened:
        follow(stage, opened)


def main() -> int:
    """One step of each stage; one that fails does not hold the other."""
    failed = 0
    for stage in (TO_PRE, TO_MAIN):
        try:
            now = setting("NOW", "", ("", TO_PRE.target, TO_MAIN.target))
            setting("PROMOTE_MAIN", "auto", ("auto", "manual"))
            advance(stage, now == stage.target)
        except PromotionError as error:
            print(f"::error::{stage.source} to {stage.target}: {error}", file=sys.stderr)
            failed = 1
    return failed


if __name__ == "__main__":
    sys.exit(main())
