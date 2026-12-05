"""Rule R1 of the noise-filter experiment (bench/jev-router-eval, noise-filter/analyze.py), applied to one run.
R1 = rank(behaves) + rank(severity order), both with the average rank for ties, higher is better. The experiment's
severity order is severity then confidence; these candidates carry no confidence, so it is severity alone
(high > medium > low). The bottom 30% of a run by R1 is the tail; ties at the boundary go to the later item."""

SEV_ORDER = {"high": 0, "medium": 1, "low": 2}
TAIL_SHARE = 0.3


def ranks(v):
    order = sorted(range(len(v)), key=lambda i: v[i])
    r = [0.0] * len(v)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]:
            j += 1
        for k in range(i, j + 1):
            r[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return r


def score(items):
    """Adds r1 (the rank sum) and r1_rank (1 = best, input order breaks ties) to each item, in place."""
    ra = ranks([o["behaves"] for o in items])
    rb = ranks([-SEV_ORDER[o["severity"]] for o in items])
    for o, x, y in zip(items, ra, rb):
        o["r1"] = x + y
    for pos, i in enumerate(sorted(range(len(items)), key=lambda i: (-items[i]["r1"], i)), start=1):
        items[i]["r1_rank"] = pos


def tail_size(n):
    """30% of n rounded half up, never the whole run: one candidate stays when there is any."""
    return min(int(TAIL_SHARE * n + 0.5), max(n - 1, 0))


def cut(items):
    """Sets kept on each item: False for the last tail_size(n) by r1_rank."""
    k = tail_size(len(items))
    for o in items:
        o["kept"] = o["r1_rank"] <= len(items) - k
