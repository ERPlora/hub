"""The day's split of the tips, worked out from figures alone (TIP-F08 to TIP-F10): first each person hands over their
tip-outs to another role, then each pool is shared by points, by clocked hours or in equal parts. No database: the
preview hands it the day's figures."""

from decimal import Decimal
from uuid import UUID

from apps.tip.queries.split import Handover, Person, Pool, split

WAITER, BAR, KITCHEN, HOST = (UUID(int=n) for n in (1, 2, 3, 4))
ANA, BEA, CARLOS, DANI = (UUID(int=n) for n in (11, 12, 13, 14))
HOUR = 3600


def shares(people, pools, unassigned=0):
    """``{member: (gives, receives)}`` of those with any, and what stays unassigned."""
    found, left = split(people, pools, unassigned)
    return {member: (share.gives, share.receives) for member, share in found.items() if share.gives or share.receives}, left


def pool(points, by_hours=True, handovers=()):
    return Pool(points={role: Decimal(str(value)) for role, value in points.items()}, by_hours=by_hours,
                handovers=tuple(handovers))


def test_without_rules_each_one_keeps_their_own_and_the_pool_s_tips_stay_unassigned():
    people = [Person(ANA, WAITER, tips=600, worked=4 * HOUR)]
    assert shares(people, [], unassigned=500) == ({}, 500)


def test_a_pool_by_hours_gives_each_one_their_points_times_their_hours():
    people = [
        Person(ANA, WAITER, tips=600, worked=4 * HOUR),
        Person(BEA, WAITER, tips=0, worked=2 * HOUR),
        Person(CARLOS, KITCHEN, tips=0, worked=4 * HOUR),
    ]
    assert shares(people, [pool({WAITER: 1, KITCHEN: 0.5})]) == (
        {ANA: (600, 300), BEA: (0, 150), CARLOS: (0, 150)},
        0,
    )


def test_a_pool_in_equal_parts_gives_each_one_their_points_whatever_their_hours():
    people = [
        Person(ANA, WAITER, tips=400, worked=4 * HOUR),
        Person(BEA, WAITER, tips=100, declared=100, worked=HOUR),
        Person(CARLOS, KITCHEN, worked=8 * HOUR),
    ]
    assert shares(people, [pool({WAITER: 1, KITCHEN: 0.5}, by_hours=False)]) == (
        {ANA: (400, 240), BEA: (200, 240), CARLOS: (0, 120)},
        0,
    )


def test_a_role_with_no_points_puts_in_its_tips_and_receives_nothing():
    people = [Person(ANA, WAITER, tips=300, worked=HOUR), Person(DANI, HOST, tips=300, worked=HOUR)]
    assert shares(people, [pool({WAITER: 1, HOST: 0})]) == ({ANA: (300, 600), DANI: (300, 0)}, 0)


def test_whoever_did_not_clock_in_that_day_puts_in_their_tips_and_receives_nothing():
    people = [Person(ANA, WAITER, tips=300), Person(BEA, WAITER, tips=100, worked=HOUR)]
    assert shares(people, [pool({WAITER: 1})]) == ({ANA: (300, 0), BEA: (100, 400)}, 0)


def test_in_equal_parts_too_whoever_did_not_clock_in_that_day_receives_nothing():
    people = [Person(ANA, WAITER, tips=300), Person(BEA, WAITER, tips=100, worked=HOUR)]
    assert shares(people, [pool({WAITER: 1}, by_hours=False)]) == ({ANA: (300, 0), BEA: (100, 400)}, 0)


def test_the_cents_left_by_rounding_go_to_the_largest_fractions_and_the_sum_always_adds_up():
    people = [Person(ANA, WAITER, tips=100, worked=HOUR), Person(BEA, WAITER, worked=HOUR),
              Person(CARLOS, WAITER, worked=HOUR)]
    assert shares(people, [pool({WAITER: 1})]) == ({ANA: (100, 34), BEA: (0, 33), CARLOS: (0, 33)}, 0)
    weighted = [Person(ANA, WAITER, tips=1000, worked=HOUR), Person(BEA, WAITER, worked=2 * HOUR)]
    assert shares(weighted, [pool({WAITER: 1})]) == ({ANA: (1000, 333), BEA: (0, 667)}, 0)


def test_the_pool_s_tips_and_the_unassigned_ones_go_into_the_pool():
    people = [Person(ANA, WAITER, tips=100, worked=HOUR), Person(BEA, WAITER, worked=HOUR)]
    assert shares(people, [pool({WAITER: 1})], unassigned=500) == ({ANA: (100, 300), BEA: (0, 300)}, 0)


def test_with_two_pools_the_pool_s_tips_are_shared_in_equal_parts_between_them():
    people = [Person(ANA, WAITER, worked=HOUR), Person(CARLOS, KITCHEN, worked=HOUR)]
    found = shares(people, [pool({WAITER: 1}), pool({KITCHEN: 1})], unassigned=501)
    assert found == ({ANA: (0, 251), CARLOS: (0, 250)}, 0)


def test_a_pool_nobody_receives_from_leaves_each_one_their_own_and_the_pool_s_tips_unassigned():
    people = [Person(ANA, WAITER, tips=300), Person(DANI, HOST, tips=200, worked=HOUR)]
    assert shares(people, [pool({WAITER: 1, HOST: 0})], unassigned=100) == ({}, 100)


def test_a_tip_out_of_sales_goes_to_the_receiving_role_by_hours_and_is_not_pooled():
    out = Handover(from_role=WAITER, to_role=KITCHEN, percent=Decimal("2"), of_sales=True)
    people = [
        Person(ANA, WAITER, tips=600, sales=10_000, worked=4 * HOUR),
        Person(CARLOS, KITCHEN, worked=3 * HOUR),
        Person(DANI, KITCHEN, worked=HOUR),
    ]
    assert shares(people, [pool({}, handovers=[out])]) == ({ANA: (200, 0), CARLOS: (0, 150), DANI: (0, 50)}, 0)


def test_a_tip_out_never_gives_more_than_the_tips_of_that_day():
    out = Handover(from_role=WAITER, to_role=KITCHEN, percent=Decimal("2"), of_sales=True)
    people = [Person(ANA, WAITER, tips=500, declared=100, sales=100_000, worked=HOUR), Person(CARLOS, KITCHEN, worked=HOUR)]
    assert shares(people, [pool({}, handovers=[out])]) == ({ANA: (600, 0), CARLOS: (0, 600)}, 0)


def test_a_tip_out_of_tips_counts_what_was_declared_and_rounds_half_up():
    out = Handover(from_role=WAITER, to_role=BAR, percent=Decimal("12.5"), of_sales=False)
    people = [Person(ANA, WAITER, tips=100, declared=100, worked=HOUR), Person(BEA, BAR, worked=HOUR)]
    assert shares(people, [pool({}, handovers=[out])]) == ({ANA: (25, 0), BEA: (0, 25)}, 0)
    odd = [Person(ANA, WAITER, tips=20, worked=HOUR), Person(BEA, BAR, worked=HOUR)]
    assert shares(odd, [pool({}, handovers=[out])]) == ({ANA: (3, 0), BEA: (0, 3)}, 0)


def test_with_nobody_of_the_receiving_role_clocked_in_that_day_nothing_is_given():
    out = Handover(from_role=WAITER, to_role=KITCHEN, percent=Decimal("2"), of_sales=True)
    people = [Person(ANA, WAITER, tips=600, sales=10_000, worked=HOUR), Person(CARLOS, KITCHEN)]
    assert shares(people, [pool({}, handovers=[out])]) == ({}, 0)


def test_the_tip_outs_are_handed_over_before_the_pool_is_shared():
    out = Handover(from_role=WAITER, to_role=KITCHEN, percent=Decimal("10"), of_sales=False)
    people = [
        Person(ANA, WAITER, tips=1000, worked=HOUR),
        Person(BEA, WAITER, worked=HOUR),
        Person(CARLOS, KITCHEN, worked=HOUR),
    ]
    assert shares(people, [pool({WAITER: 1}, handovers=[out])]) == (
        {ANA: (1000, 450), BEA: (0, 450), CARLOS: (0, 100)},
        0,
    )
