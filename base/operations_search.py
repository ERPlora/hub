"""What does something a person asks, found by its words in the catalogue of operations.

It searches the index of ``base.operations_search_index``: the words of each operation (its name and its description,
in English) and of each task of the WORKBOOKs (its title and its steps, in English and in Spanish), which lead to the
operations the task uses. Nothing is asked outside, and what it finds is always of this code.
"""

import re
import unicodedata
from collections import defaultdict
from collections.abc import Callable, Mapping
from functools import lru_cache

import snowballstemmer

from base.operations_told import Catalog

#: The languages the WORKBOOKs are written in, as the stemmers call them.
ENGLISH, SPANISH = "english", "spanish"
#: How many operations are told, how many of them with their contract and how many tasks.
FOUND = 20
CONTRACTS = 5
TASKS = 5
#: What an operation's own words count beside those of the tasks it is used in: most say less of themselves than their
#: tasks do, and only in English.
OWN_WORDS = 0.6

_WORD = re.compile(r"[^\W_]+")
#: How many words keep their stem once cut: far more than the manuals say, and a bound on what people ask.
_KEPT_STEMS = 65_536

Scores = dict[str, float]


def stems(text: str, language: str) -> list[str]:
    """The words of ``text`` cut to their stem, so a plural or another form of a verb is the same word."""
    return [_stem(word.casefold(), language) for word in _WORD.findall(text)]


@lru_cache(maxsize=_KEPT_STEMS)
def _stem(word: str, language: str) -> str:
    """The manuals say each word many times: it is cut once."""
    # A stemmer keeps the word it is cutting, so two threads never share one.
    return _without_accents(snowballstemmer.stemmer(language).stemWord(word))


def _without_accents(word: str) -> str:
    return "".join(char for char in unicodedata.normalize("NFKD", word) if not unicodedata.combining(char))


def find(catalog: Catalog, index: Mapping, english: str, spanish: str, usable: Callable[[str], bool]) -> dict:
    """The operations ``usable`` lets through that fit best the same words said in English and in Spanish, the best with
    their contract, and the tasks that led to them, by the ``index`` of ``catalog``."""
    in_english, in_spanish = stems(english, ENGLISH), stems(spanish, SPANISH)
    own = {name: score for name, score in _scores(index["operations"], in_english).items() if usable(name)}
    called = {task_id: [name for name in task["operations"] if usable(name)] for task_id, task in index["tasks"].items()}
    tasks = _added(*(
        {task_id: score for task_id, score in _scores(index[language], words).items() if called[task_id]}
        for language, words in ((ENGLISH, in_english), (SPANISH, in_spanish))
    ))
    best = _best(_added(_of_operations(tasks, called), own, weights=(1, OWN_WORDS)))[:FOUND]
    led = [f"{task_id} {index['tasks'][task_id]['title']}: {', '.join(called[task_id])}" for task_id in _best(tasks)[:TASKS]]
    return {**catalog.told(best, contracts=CONTRACTS), "tasks": led}


def _scores(weighed: Mapping[str, Scores], words: list[str]) -> Scores:
    """What the texts that say ``words`` score, by the weight each word has in each text."""
    scores: Scores = defaultdict(float)
    for word in words:
        for name, weight in weighed.get(word, {}).items():
            scores[name] += weight
    return scores


def _of_operations(tasks: Scores, called: Mapping[str, list[str]]) -> Scores:
    """Each operation with the score of the best of ``tasks`` that uses it."""
    scores: Scores = {}
    for task_id, score in tasks.items():
        for name in called[task_id]:
            scores[name] = max(score, scores.get(name, 0))
    return scores


def _added(*several: Scores, weights: tuple[float, ...] = (1, 1)) -> Scores:
    """The sum of ``several``, each first put between 0 and its weight: longer questions and longer texts score more."""
    added: Scores = defaultdict(float)
    for scores, weight in zip(several, weights, strict=True):
        top = max(scores.values(), default=1)
        for name, score in scores.items():
            added[name] += weight * score / top
    return added


def _best(scores: Scores) -> list[str]:
    return sorted(scores, key=lambda name: (-scores[name], name))
