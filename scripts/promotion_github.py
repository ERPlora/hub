"""What the promotions (scripts/promote.py) read from GitHub and write to it, through the gh of the runner.

GH_TOKEN is the token of the promotions' own GitHub App: what the job's token does starts no workflow, and it can never
move a commit that changes one.
"""

import json
import os
import re
import subprocess
from collections.abc import Iterable
from dataclasses import dataclass
from itertools import count
from time import sleep

SNAPSHOT_PREFIX = "release/"
UNTESTED = "<!-- untested -->"
PAGE = 100
LOOKS, PAUSE_S = 12, 5  # a minute for the queue to take a red promotion out: it needs up to half of one
HISTORY = 20  # the promotions a step looks back at: more than the halvings and the tries of any batch

COMPARE_JQ = (
    '{total: .total_commits, commits: [.commits[] | {sha, headline: (.commit.message | split("\\n")[0]),'
    " date: .commit.committer.date, merge: ((.parents | length) > 1)}]}"
)
PULLS_JQ = (
    '[.[] | {number, state: (if .merged_at then "MERGED" else (.state | ascii_upcase) end), head: .head.sha,'
    ' branch: .head.ref, origin: (.head.repo.full_name // ""), author: (.user.login // ""), body: (.body // "")}]'
)
METHOD_QUERY = (
    "query($owner:String!,$name:String!,$branch:String!){repository(owner:$owner,name:$name)"
    "{mergeQueue(branch:$branch){configuration{mergeMethod}}}}"
)
QUEUE_QUERY = (
    "query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name)"
    "{pullRequest(number:$number){mergeable isInMergeQueue autoMergeRequest{enabledAt}"
    " timelineItems(last:1,itemTypes:[REMOVED_FROM_MERGE_QUEUE_EVENT])"
    "{nodes{...on RemovedFromMergeQueueEvent{reason}}}}}}"
)
QUEUE_JQ = (
    ".data.repository.pullRequest | {mergeable, queued: .isInMergeQueue, waiting: (.autoMergeRequest != null),"
    ' removed: ((.timelineItems.nodes[0].reason // "") | ascii_downcase)}'
)


class PromotionError(Exception):
    """This step cannot go on; the next run starts again from what GitHub says."""


@dataclass(frozen=True)
class Stage:
    source: str
    target: str


@dataclass(frozen=True)
class Change:
    sha: str
    headline: str
    date: str
    merge: bool

    @property
    def name(self) -> str:
        """Its pull request, or its commit: never its text, which anybody who opens a pull request writes."""
        number = re.search(r"\(#(\d+)\)$", self.headline)
        return f"#{number[1]}" if number else self.sha[:7]

    @property
    def is_revert(self) -> bool:
        return self.headline.startswith("Revert")


@dataclass(frozen=True)
class Promotion:
    number: int
    state: str
    head: str
    halving: int
    untested: bool = False  # closed before the queue ran the battery on it


def run_gh(*args: str, token: str = "") -> subprocess.CompletedProcess[str]:
    env = {**os.environ, "GH_TOKEN": token} if token else None
    return subprocess.run(["gh", *args], capture_output=True, text=True, check=False, env=env)


def repository() -> str:
    return os.environ["GITHUB_REPOSITORY"]


def ask(*args: str, token: str = "") -> str:
    done = run_gh(*args, token=token)
    if done.returncode != 0:
        reason = (done.stderr.strip() or "no reason given").splitlines()[-1]
        raise PromotionError(f"gh {' '.join(args[:2])}: {reason}")
    return done.stdout.strip()


def ask_json(*args: str, token: str = ""):
    return json.loads(ask(*args, token=token))


def changes(stage: Stage, head: str = "") -> list[Change]:
    """What the source, or one commit of it, has and the target does not, oldest first."""
    found: list[Change] = []
    while True:
        path = f"repos/{repository()}/compare/{stage.target}...{head or stage.source}"
        page = ask_json("api", f"{path}?per_page={PAGE}&page={len(found) // PAGE + 1}", "--jq", COMPARE_JQ)
        found += [Change(**commit) for commit in page["commits"]]
        if len(found) >= page["total"] or len(page["commits"]) < PAGE:
            return found


def own(batch: list[Change]) -> list[Change]:
    """The changes without the merge commits that only bring them, unless there is nothing else."""
    return [change for change in batch if not change.merge] or batch


def names(batch: Iterable[Change]) -> str:
    return ", ".join(change.name for change in own(list(batch)))


def bot() -> str:
    """The login the App's pull requests carry. The workflow takes it from the App's own token."""
    slug = os.environ.get("APP_SLUG")
    if not slug:
        raise PromotionError("APP_SLUG is empty: no pull request can be told to be a promotion")
    return f"{slug}[bot]"


def promotions(stage: Stage) -> list[Promotion]:
    """The latest promotions of the stage, newest first. Anybody may open a pull request here from a fork, with the
    branch, the title and the body of a promotion: only the App's own, from this repository, are promotions,
    while the branch is at the commit it names."""
    author, found = bot(), []
    for number in count(1):
        page = ask_json("api", f"repos/{repository()}/pulls?state=all&base={stage.target}&per_page={PAGE}&page={number}",
                        "--jq", PULLS_JQ)
        found += [promotion_of(row) for row in page if row["branch"] == SNAPSHOT_PREFIX + row["head"]
                  and (row["author"], row["origin"]) == (author, repository())]
        if len(page) < PAGE or len(found) >= HISTORY:
            break
    return sorted(found, key=lambda promotion: promotion.number, reverse=True)


def promotion_of(row: dict) -> Promotion:
    halving = re.search(r"<!-- halving: (\d+) -->", row["body"])
    return Promotion(row["number"], row["state"], row["head"], int(halving[1]) if halving else 0,
                     UNTESTED in row["body"])


def owner_and_name() -> list[str]:
    owner, _, name = repository().partition("/")
    return ["-f", f"owner={owner}", "-f", f"name={name}"]


def queue_method(stage: Stage) -> str:
    return ask("api", "graphql", "-f", f"query={METHOD_QUERY}", *owner_and_name(), "-f", f"branch={stage.target}",
               "--jq", '.data.repository.mergeQueue.configuration.mergeMethod // "none"')


def queue_view(promotion: Promotion) -> dict:
    return ask_json("api", "graphql", "-f", f"query={QUEUE_QUERY}", *owner_and_name(), "-F",
                    f"number={promotion.number}", "--jq", QUEUE_JQ)


def settled_view(promotion: Promotion) -> dict:
    """Its view once the queue has acted. The end of a red battery starts this step some seconds before the queue takes
    the promotion out, and for a moment it is out with no reason given."""
    view = queue_view(promotion)
    if not re.match(rf"gh-readonly-queue/[^/]+/pr-{promotion.number}-", os.environ.get("RED_BRANCH", "")):
        return view
    for _ in range(LOOKS):
        if not view["queued"] and view["removed"]:
            break
        sleep(PAUSE_S)
        view = queue_view(promotion)
    return view


def deploys_are_frozen() -> bool:
    return ask("api", f"repos/{repository()}/actions/workflows/deploy.yml", "--jq", ".state") != "active"


def deploys(branch: str) -> list[dict]:
    """The latest runs of deploy.yml on a branch, newest first."""
    return ask_json("api", f"repos/{repository()}/actions/workflows/deploy.yml/runs?branch={branch}&per_page=50",
                    "--jq", "[.workflow_runs[] | {sha: .head_sha, status, conclusion, url: .html_url}]")


def red_branch_runs(promotion: Promotion) -> list[str]:
    """The runs of ci on its branch that did not pass, newest first; none unless the last one is among them."""
    runs = ask_json("api", f"repos/{repository()}/actions/workflows/ci.yml/runs?event=push"
                    f"&branch={SNAPSHOT_PREFIX}{promotion.head}&per_page=30",
                    "--jq", "[.workflow_runs[] | {status, conclusion, url: .html_url}]")
    red = [run["url"] for run in runs if run["status"] == "completed" and run["conclusion"] != "success"]
    return red if red and red[0] == runs[0]["url"] else []


def queue_run(stage: Stage, promotion: Promotion) -> str:
    """The red run of the merge queue for a promotion, or its pull request when there is none."""
    runs = ask_json("api", f"repos/{repository()}/actions/workflows/ci.yml/runs?event=merge_group&status=failure"
                    "&per_page=30", "--jq", "[.workflow_runs[] | {branch: .head_branch, url: .html_url}]")
    branch = f"gh-readonly-queue/{stage.target}/pr-{promotion.number}-"
    return next((run["url"] for run in runs if run["branch"].startswith(branch)),
                f"https://github.com/{repository()}/pull/{promotion.number}")


def open_promotion(stage: Stage, batch: list[Change], halving: int) -> None:
    """The branch at the last change of the batch, and its pull request. A run cut in the middle leaves the branch."""
    sha = batch[-1].sha
    branch = SNAPSHOT_PREFIX + sha
    done = run_gh("api", f"repos/{repository()}/git/refs", "-f", f"ref=refs/heads/{branch}", "-f", f"sha={sha}")
    if done.returncode != 0 and "already exists" not in done.stderr:
        raise PromotionError(f"could not create {branch}: {done.stderr.strip()}")
    if done.returncode != 0 and ask("api", f"repos/{repository()}/git/ref/heads/{branch}", "--jq", ".object.sha") != sha:
        raise PromotionError(f"{branch} already exists at another commit: somebody else made it, delete it")
    size = len(own(batch))
    items = "".join(f"- {change.name}\n" for change in own(batch))
    ask("pr", "create", "-R", repository(), "--base", stage.target, "--head", branch,
        "--title", f"Promoción a {stage.target}: {size} cambio{'' if size == 1 else 's'}",
        "--body", f"Cambios que ya están en `{stage.source}` y entran juntos en `{stage.target}`. La batería completa"
                  f" corre una vez para todo el lote en la cola de fusión; al pasar, se despliegan.\n\n{items}\n"
                  f"<!-- halving: {halving} -->\n")
    print(f"{branch} takes {names(batch)} to {stage.target}")


def enqueue(promotion: Promotion) -> None:
    ask("pr", "merge", str(promotion.number), "-R", repository(), "--match-head-commit", promotion.head)


def close_promotion(promotion: Promotion, comment: str) -> None:
    ask("pr", "close", str(promotion.number), "-R", repository(), "--comment", comment)


def retire_untested(promotion: Promotion, reason: str) -> None:
    """Closes it marked as untested. Its branch goes first: opened again on the old one, no run of ci would start."""
    ask("api", f"repos/{repository()}/git/refs/heads/{SNAPSHOT_PREFIX}{promotion.head}", "-X", "DELETE")
    ask("api", f"repos/{repository()}/pulls/{promotion.number}", "-X", "PATCH", "-f", "state=closed",
        "-f", f"body={reason}\n\n{UNTESTED}\n")
