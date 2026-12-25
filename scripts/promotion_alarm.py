"""The visible notice of a promotion that needs somebody: one open Bug per branch, closed once the promotions go on.

It is written with the token of the job (ISSUES_TOKEN), so the promotions' own App needs no permission on issues.
"""

import os

from scripts.promotion_github import Stage, ask, ask_json, repository


def job_token() -> str:
    return os.environ["ISSUES_TOKEN"]


def title(stage: Stage) -> str:
    return f"Promoción a {stage.target} parada"


def open_alarm(stage: Stage) -> dict | None:
    rows = ask_json("issue", "list", "-R", repository(), "--state", "open", "--label", "prio:P0", "--limit", "200",
                    "--json", "number,title,body,comments", token=job_token())
    return next((row for row in rows if row["title"] == title(stage)), None)


def raise_alarm(stage: Stage, key: str, text: str) -> None:
    """Tells it once: the key marks what is already told in the open issue or in its comments."""
    marker = f"<!-- {key} -->"
    issue = open_alarm(stage)
    if issue is None:
        ask("api", f"repos/{repository()}/issues", "-f", f"title={title(stage)}", "-f", f"body={body(stage, text)}\n{marker}",
            "-f", "type=Bug", "-f", "labels[]=prio:P0", token=job_token())
    elif marker not in issue["body"] + "".join(comment["body"] for comment in issue["comments"]):
        ask("api", f"repos/{repository()}/issues/{issue['number']}/comments", "-f", f"body={text}\n{marker}",
            token=job_token())
    print(f"::warning::{text.splitlines()[0]}")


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
