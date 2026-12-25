"""The visible notice of a promotion that needs somebody: one open Bug per branch, closed once the promotions go on.

It is written with the token of the job (ISSUES_TOKEN), so the promotions' own App needs no permission on issues.
"""

import os
from urllib.parse import quote

from scripts.promotion_github import Stage, ask, ask_json, repository


AUTHOR = "github-actions[bot]"


def job_token() -> str:
    return os.environ["ISSUES_TOKEN"]


def title(stage: Stage) -> str:
    return f"Promoción a {stage.target} parada"


def own_rows(path: str, fields: str) -> list[dict]:
    """What the job's token wrote: anybody may open an issue with this title, or comment with the mark of a notice."""
    rows = ask_json("api", f"repos/{repository()}/{path}per_page=100", "--jq",
                    f'[.[] | {{author: .user.login, body: (.body // ""){fields}}}]', token=job_token())
    return [row for row in rows if row["author"] == AUTHOR]


def open_alarm(stage: Stage) -> dict | None:
    """By its title, whatever label somebody has given it since."""
    rows = own_rows(f"issues?state=open&creator={quote(AUTHOR)}&", ", number, title")
    return next((row for row in rows if row["title"] == title(stage)), None)


def raise_alarm(stage: Stage, key: str, text: str) -> None:
    """Tells it once: the key marks what is already told in the open issue or in its comments."""
    print(f"::warning::{text.splitlines()[0]}")
    marker = f"<!-- {key} -->"
    issue = open_alarm(stage)
    if issue is None:
        ask("api", f"repos/{repository()}/issues", "-f", f"title={title(stage)}", "-f", f"body={body(stage, text)}\n{marker}",
            "-f", "type=Bug", "-f", "labels[]=prio:P0", token=job_token())
        return
    comments = f"issues/{issue['number']}/comments"
    if all(marker not in row["body"] for row in [issue, *own_rows(f"{comments}?", "")]):
        ask("api", f"repos/{repository()}/{comments}", "-f", f"body={text}\n{marker}", token=job_token())


def clear_alarm(stage: Stage) -> None:
    issue = open_alarm(stage)
    if issue:
        ask("issue", "close", str(issue["number"]), "-R", repository(), "--comment",
            f"Las promociones a `{stage.target}` vuelven a avanzar.", token=job_token())


def body(stage: Stage, text: str) -> str:
    return (f"## Qué pasa\n\n{text}\n\n`{stage.target}` no se ha movido y su entorno sigue como estaba, pero no le llega"
            " ningún cambio nuevo.\n\n"
            "## Propuesta\n\nSi es un cambio, se revierte en `develop` con una PR cuyo título empiece por «Revert», y se"
            " reabre su issue. Si fue la máquina o la red, se lanza `promote.yml` a mano con esa rama. Esta issue se"
            " cierra sola cuando las promociones avanzan.\n\n"
            "## Origen\n\nLa abre `promote.yml`.\n\n## Flujo\n\nninguno — proceso: llevar los cambios a producción\n\n"
            "## Cómo se reproduce\n\n- Run: el enlazado arriba\n")
