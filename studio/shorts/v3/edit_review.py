"""Frame indices and output timing for the edit contact sheet."""

FPS = 30000 / 1001


def samples(n):
    return sorted({0, n // 2, n - 1})


def boundaries(cuts):
    offset = 0
    previous_end = None
    for start, count, *_ in cuts:
        gap = 0 if previous_end is None else start - previous_end
        yield offset / FPS, gap
        offset += count
        previous_end = start + count / FPS
