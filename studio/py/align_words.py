"""Estimate missing Whisper word intervals inside bounded gaps on the existing timeline."""

from itertools import groupby


METHOD = "neighbor_bounds_v1"
MIN_WORD_MS = 10
MAX_GAP_MS = 500


def restored_word_timings(words, segments, duration):
    aligned = [dict(word) for word in words]
    missing_groups = groupby(enumerate(aligned), key=lambda item: (
        item[1]["startMs"] is None, item[1]["tokenRefs"][0]["segment"],
    ))
    for (missing, segment_index), items in missing_groups:
        if not missing:
            continue
        group = list(items)
        first, last = group[0][0], group[-1][0]
        segment = segments[segment_index]
        left, right = segment["offsets"]["from"], segment["offsets"]["to"]
        left, right = max(0, left), min(duration, right)
        if first and aligned[first - 1]["endMs"] is not None:
            left = max(left, aligned[first - 1]["endMs"])
        if last + 1 < len(aligned) and aligned[last + 1]["startMs"] is not None:
            right = min(right, aligned[last + 1]["startMs"])
        if not MIN_WORD_MS * len(group) <= right - left <= MAX_GAP_MS:
            continue

        boundaries = [left]
        for index, (_, word) in enumerate(group[1:], 1):
            remaining = len(group) - index
            previous = boundaries[-1]
            earliest, latest = previous + MIN_WORD_MS, right - MIN_WORD_MS * remaining
            points = [segments[ref["segment"]]["tokens"][ref["token"]].get("offsets") for ref in word["tokenRefs"]]
            anchors = [point["from"] for point in points if point and point["from"] == point["to"]
                       and earliest <= point["from"] <= latest]
            boundaries.append(min(anchors) if anchors else previous + (right - previous) // (remaining + 1))
        boundaries.append(right)
        for (_, word), start, end in zip(group, boundaries, boundaries[1:]):
            word.update(startMs=start, endMs=end, timingSource=METHOD)
    return aligned
