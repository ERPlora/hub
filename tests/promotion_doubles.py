"""A GitHub in memory for the tests of the promotions: it answers what `gh` would print, and does between two steps what
GitHub does (a queue merges a promotion or takes it out, a deploy of pre ends).

develop is a list of commits and `landed` how many of them pre has. pre is a list of merge commits, each with how many
commits of develop it holds, and `released` how many of them main has.
"""

import datetime as dt
import json
from subprocess import CompletedProcess


BOT, JOB = "erplora-promotions[bot]", "github-actions[bot]"


class FakeGitHub:
    def __init__(self):
        self.develop, self.landed = [], 0
        self.pre, self.released = [], 0
        self.prs, self.branches, self.deploys, self.issues = [], {}, [], []
        self.branch_runs = []
        self.methods = {"pre": "MERGE", "main": "MERGE"}
        self.frozen = False
        self.tokens = {}

    # What happens on GitHub between two steps.
    def land(self, count, minutes_ago=1, headline="Fix {n}"):
        when = dt.datetime.now(dt.UTC) - dt.timedelta(minutes=minutes_ago)
        for _ in range(count):
            n = len(self.develop) + 1
            self.develop.append({"sha": f"{n:07d}" + "a" * 33, "headline": f"{headline.format(n=n)} (#{n})",
                                 "date": when.strftime("%Y-%m-%dT%H:%M:%SZ"), "merge": False})

    def merge_into_pre(self, holds):
        self.landed = holds
        self.pre.append({"sha": f"e{len(self.pre) + 1:06d}" + "b" * 33, "holds": holds})

    def queue_verdict(self, green, base="pre", reason="failed_checks"):
        pr = next(pr for pr in self.prs if pr["queued"] and pr["base"] == base)
        pr["queued"] = False
        if not green:
            pr["removed"] = reason
            return
        pr["state"] = "MERGED"
        if base == "pre":
            self.merge_into_pre(1 + [commit["sha"] for commit in self.develop].index(pr["headRefOid"]))
        else:
            self.released = 1 + [merge["sha"] for merge in self.pre].index(pr["headRefOid"])

    def battery_ends_red(self, *lags, base="pre", reason="failed_checks"):
        """The battery ends and the queue acts a moment later: each lag is what one more look still shows: in the
        queue, in it again after an earlier exit, or out with no reason yet."""
        pr = next(pr for pr in self.prs if pr["queued"] and pr["base"] == base)
        self.queue_verdict(green=False, base=base, reason=reason)
        pr["lags"] = [{"queued": lag != "out", "removed": reason if lag == "again" else ""} for lag in lags]
        return f"gh-readonly-queue/{base}/pr-{pr['number']}-abc"

    def deploy_of_pre(self, conclusion, status="completed"):
        self.deploys.insert(0, {"sha": self.pre[-1]["sha"], "status": status, "conclusion": conclusion,
                                "url": f"https://runs/{len(self.deploys) + 1}"})

    def branch_verdict(self, conclusion):
        """The run of ci that the last push of a branch started ends."""
        self.branch_runs[0].update(status="completed", conclusion=conclusion)

    def promotions(self, base):
        """Each with its branch cut to seven digits of its commit."""
        return [(pr["headRefName"][:15], pr["state"], pr["queued"]) for pr in self.prs if pr["base"] == base]

    # What gh answers.
    def run(self, *args, token=""):
        kind = "graphql" if args[:2] == ("api", "graphql") else "api" if args[0] == "api" else "_".join(args[:2])
        self.tokens.setdefault(kind if kind != "api" else args[1].partition("?")[0], set()).add(token)
        answer = getattr(self, f"on_{kind}")(list(args))
        if isinstance(answer, CompletedProcess):
            return answer
        return CompletedProcess(args, 0, answer if isinstance(answer, str) else json.dumps(answer), "")

    def find(self, number):
        return next(pr for pr in self.prs if pr["number"] == int(number))

    def on_api(self, args):
        path, query = args[1].partition("?")[0].partition("ERPlora/hub/")[2], args[1].partition("?")[2]
        kind = path.partition("/")[0]
        return getattr(self, f"on_{kind}")(path, query, args)

    def on_compare(self, path, query, args):
        page = int(query.rpartition("page=")[2])
        base, head = path.removeprefix("compare/").split("...")
        ahead = {"pre": self.outside_pre, "main": self.outside_main}[base](head)
        return {"total": len(ahead), "commits": ahead[(page - 1) * 100:page * 100]}

    def on_actions(self, path, query, args):
        if path == "actions/workflows/deploy.yml":
            return "disabled_manually" if self.frozen else "active"
        if path == "actions/workflows/deploy.yml/runs":
            return self.deploys
        if "event=push" in query:
            branch = dict(pair.split("=") for pair in query.split("&"))["branch"]
            return [run for run in self.branch_runs if run["branch"] == branch]
        return [{"branch": f"gh-readonly-queue/{pr['base']}/pr-{pr['number']}-abc", "url": f"https://red/{pr['number']}"}
                for pr in reversed(self.prs) if pr.get("removed")]

    def on_git(self, path, query, args):
        if "DELETE" in args:
            del self.branches[path.removeprefix("git/")]
            return ""
        return self.create_ref(args) if path == "git/refs" else self.branches[f"refs/{path.removeprefix('git/ref/')}"]

    def on_pulls(self, path, query, args):
        if "PATCH" in args:
            given = dict(value.split("=", 1) for value in args[2:] if "=" in value)
            self.find(path.removeprefix("pulls/")).update(state=given["state"].upper(), body=given["body"], queued=False)
            return ""
        base = dict(pair.split("=") for pair in query.split("&"))["base"]
        page = int(dict(pair.split("=") for pair in query.split("&"))["page"])
        rows = [{"number": pr["number"], "state": pr["state"], "head": pr["headRefOid"], "branch": pr["headRefName"],
                 "body": pr["body"], "author": pr.get("author", BOT), "origin": pr.get("origin", "ERPlora/hub")}
                for pr in reversed(self.prs) if pr["base"] == base]
        return rows[(page - 1) * 100:page * 100]

    def create_ref(self, args):
        given = dict(value.split("=", 1) for value in args if "=" in value)
        if given["ref"] in self.branches:
            return CompletedProcess(args, 1, "", "gh: Reference already exists (HTTP 422)")
        self.branches[given["ref"]] = given["sha"]
        self.branch_runs.insert(0, {"branch": given["ref"].removeprefix("refs/heads/"), "status": "in_progress",
                                    "conclusion": None, "url": f"https://branch/{len(self.branch_runs) + 1}"})
        return "{}"

    def on_issues(self, path, query, args):
        given = dict(value.split("=", 1) for value in args[2:] if "=" in value)
        if path == "issues" and "title" not in given:
            return [{"number": issue["number"], "title": issue["title"], "body": issue["body"],
                     "author": issue.get("author", JOB)} for issue in self.issues if issue["state"] == "open"]
        if path == "issues":
            self.issues.append({"number": 900 + len(self.issues), "title": given["title"], "body": given["body"],
                                "type": given["type"], "labels": [given["labels[]"]], "state": "open", "comments": []})
            return "{}"
        number, _, rest = path.removeprefix("issues/").partition("/")
        issue = next(issue for issue in self.issues if issue["number"] == int(number))
        assert rest == "comments", path
        if "body" not in given:
            return [{"author": JOB, "body": body} if isinstance(body, str) else body for body in issue["comments"]]
        issue["comments"].append(given["body"])
        return "{}"

    def on_issue_close(self, args):
        issue = next(issue for issue in self.issues if issue["number"] == int(args[2]))
        issue["state"] = "closed"
        return ""

    def outside_pre(self, head):
        ahead = self.develop[self.landed:]
        shas = [commit["sha"] for commit in ahead]
        return ahead if head == "develop" else ahead[:shas.index(head) + 1] if head in shas else []

    def outside_main(self, head):
        start = self.pre[self.released - 1]["holds"] if self.released else 0
        ahead = []
        for merge in self.pre[self.released:]:
            ahead += self.develop[start:merge["holds"]]
            ahead.append({"sha": merge["sha"], "headline": "Merge pull request #1 from ERPlora/release/x",
                          "date": "2026-12-25T00:00:00Z", "merge": True})
            start = merge["holds"]
            if merge["sha"] == head:
                break
        return ahead

    def on_graphql(self, args):
        given = dict(value.split("=", 1) for value in args if "=" in value)
        if "branch" in given:
            return self.methods[given["branch"]]
        pr = self.find(given["number"])
        lag = pr["lags"].pop(0) if pr.get("lags") else {}
        return {"mergeable": pr.get("mergeable", "MERGEABLE"), "queued": pr["queued"], "waiting": False,
                "removed": pr.get("removed", ""), **lag}

    def on_pr_create(self, args):
        value = {flag: args[args.index(flag) + 1] for flag in ("--head", "--base", "--title", "--body")}
        self.prs.append({"number": 101 + len(self.prs), "state": "OPEN", "headRefName": value["--head"],
                         "headRefOid": self.branches[f"refs/heads/{value['--head']}"], "base": value["--base"],
                         "title": value["--title"], "body": value["--body"], "queued": False})
        return "https://pr"

    def on_pr_merge(self, args):
        pr = self.find(args[2])
        assert args[args.index("--match-head-commit") + 1] == pr["headRefOid"]
        pr["queued"] = True
        return ""

    def on_pr_close(self, args):
        pr = self.find(args[2])
        pr.update(state="CLOSED", queued=False, comment=args[args.index("--comment") + 1])
        return ""
