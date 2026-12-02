"""The day's split of the tips, from figures alone: no database, so the preview and the approval share it.

First each person hands over their tip-outs to another role (never more than their tips of the day), then each pool
takes the rest of its people's tips, with the pool's tips of no sale or person, and shares it by points times clocked
hours or by points alone. Cents left by rounding go to the largest fractions, so every sum adds up.
"""

from collections.abc import Sequence
from dataclasses import dataclass, field
from decimal import Decimal
from fractions import Fraction
from math import floor
from uuid import UUID


@dataclass(frozen=True)
class Person:
    """One person's figures of the day, in cents; ``worked``: seconds clocked that day, ``None`` without a working day."""

    member_id: UUID
    role_id: UUID | None
    tips: int = 0
    declared: int = 0
    sales: int = 0
    worked: int | None = None

    @property
    def own(self) -> int:
        return self.tips + self.declared


@dataclass(frozen=True)
class Handover:
    """A tip-out: each person of ``from_role`` gives ``percent`` of their sales (or their tips) to ``to_role``."""

    from_role: UUID
    to_role: UUID
    percent: Decimal
    of_sales: bool


@dataclass(frozen=True)
class Pool:
    """A rule: its roles with their points (none: no pool), how its people share, and its tip-outs."""

    points: dict[UUID, Decimal]
    by_hours: bool
    handovers: tuple[Handover, ...] = ()


@dataclass
class Share:
    gives: int = 0
    receives: int = 0


@dataclass
class _Day:
    people: Sequence[Person]
    shares: dict[UUID, Share] = field(default_factory=dict)
    left: dict[UUID, int] = field(default_factory=dict)

    def give(self, person: Person, amount: int) -> None:
        self.left[person.member_id] -= amount
        self.shares[person.member_id].gives += amount

    def receive(self, receivers: list[Person], weights: list[Fraction], amount: int) -> None:
        for person, part in zip(receivers, allocate(amount, weights), strict=True):
            self.shares[person.member_id].receives += part


def allocate(amount: int, weights: list[Fraction]) -> list[int]:
    """``amount`` in whole cents in proportion to ``weights`` (some above zero): the largest remainders take the cents
    left, the first one on a tie."""
    total = sum(weights)
    exact = [amount * weight / total for weight in weights]
    parts = [floor(value) for value in exact]
    by_remainder = sorted(range(len(parts)), key=lambda index: -(exact[index] - parts[index]))
    for index in by_remainder[: amount - sum(parts)]:
        parts[index] += 1
    return parts


def _weight(person: Person, points: Decimal, by_hours: bool) -> Fraction:
    if person.worked is None:
        return Fraction(0)
    return Fraction(points) * (person.worked if by_hours else 1)


def _hand_over(day: _Day, pool: Pool, handover: Handover) -> None:
    receivers = [person for person in day.people if person.role_id == handover.to_role and person.worked is not None]
    weights = [_weight(person, Decimal(1), pool.by_hours) for person in receivers]
    if not any(weights):
        return
    for person in day.people:
        if person.role_id != handover.from_role:
            continue
        base = person.sales if handover.of_sales else person.own
        amount = min(floor(Fraction(base) * Fraction(handover.percent) / 100 + Fraction(1, 2)), day.left[person.member_id])
        if amount > 0:
            day.give(person, amount)
            day.receive(receivers, weights, amount)


def _share_pool(day: _Day, pool: Pool, jar: int) -> None:
    members = [person for person in day.people if person.role_id in pool.points]
    weights = [_weight(person, pool.points[person.role_id], pool.by_hours) for person in members]
    pot = jar
    for person in members:
        pot += day.left[person.member_id]
        day.give(person, day.left[person.member_id])
    day.receive(members, weights, pot)


def _receiving(day: _Day, pool: Pool) -> bool:
    return any(
        _weight(person, pool.points[person.role_id], pool.by_hours)
        for person in day.people
        if person.role_id in pool.points
    )


def split(people: Sequence[Person], pools: Sequence[Pool], unassigned: int) -> tuple[dict[UUID, Share], int]:
    """Each person's share of the day (``people`` in the order a tie favours) and what stays unassigned of the pool's
    tips of no person."""
    day = _Day(people, {person.member_id: Share() for person in people}, {p.member_id: p.own for p in people})
    for pool in pools:
        for handover in pool.handovers:
            _hand_over(day, pool, handover)
    sharing = [pool for pool in pools if pool.points and _receiving(day, pool)]
    jars = allocate(unassigned, [Fraction(1)] * len(sharing)) if sharing else []
    for pool, jar in zip(sharing, jars, strict=True):
        _share_pool(day, pool, jar)
    return day.shares, 0 if sharing else unassigned
