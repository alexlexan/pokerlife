"""Heads-up Hold'em equity. Enumerate legal runouts and split ties equally."""

from itertools import combinations
from functools import lru_cache
from math import comb

ranks = "23456789TJQKA"
deck = [r + s for s in "cdhs" for r in ranks]
bits = {c: 1 << (deck.index(c) % 13) for c in deck}
suits = {c: deck.index(c) // 13 for c in deck}


@lru_cache(None)
def straight(m):
    for i in range(8, -1, -1):
        if (m >> i) & 31 == 31:
            return i + 5
    return 4 if m & 4111 == 4111 else 0


@lru_cache(None)
def high(m, k):
    while m.bit_count() > k:
        m &= m - 1
    return m


def score(cards):
    masks = [0] * 4
    a = b = c = d = 0
    for card in cards:
        x = bits[card]
        d |= c & x
        c |= b & x
        b |= a & x
        a |= x
        masks[suits[card]] |= x
    for m in masks:
        if m.bit_count() >= 5:
            v = straight(m)
            return (8, v) if v else (5, high(m, 5))
    if d:
        return 7, d, high(a ^ d, 1)
    if c and (b != c or c.bit_count() > 1):
        top = high(c, 1)
        return 6, top, high(b ^ top, 1)
    st = straight(a)
    if st:
        return 4, st
    if c:
        return 3, c, high(a ^ c, 2)
    if b.bit_count() > 1:
        pairs = high(b, 2)
        return 2, pairs, high(a ^ pairs, 1)
    if b:
        return 1, b, high(a ^ b, 3)
    return 0, high(a, 5)


def equity(left, right, board=()):
    left, right, board = map(tuple, (left, right, board))
    used = set(left + right + board)
    if (
        len(left) != 2
        or len(right) != 2
        or len(board) > 5
        or len(used) != 4 + len(board)
        or not used.issubset(deck)
    ):
        raise ValueError("Invalid or duplicate cards")
    unseen = [x for x in deck if x not in used]
    total = comb(len(unseen), 5 - len(board))
    points = 0
    for runout in combinations(unseen, 5 - len(board)):
        l = score(left + board + runout)
        r = score(right + board + runout)
        points += 2 if l > r else int(l == r)
    return points / (2 * total)
