"""Moments when the screen of a video changes: a new card, bet, stack or hand.

The video is read once at 2 frames a second as a 48x27 grey thumbnail. Cells that keep moving all the time (a face
camera, a timer) are ignored; a change in any other cell marks an event, and the frame is taken once the picture
has settled. Returns times in milliseconds, at least MIN_GAP_MS and at most MAX_GAP_MS apart.

A replayer can show a whole hand, from the deal to the river, in under ten seconds: frames taken every ten
seconds miss most of it.
"""

import subprocess

WIDTH, HEIGHT, RATE = 48, 27, 2
CELL_CHANGE = 14          # a cell differs when its brightness moved by this much (of 255)
RESTLESS = 0.25           # a cell that differs from the previous sample this often is a camera or a clock
MIN_GAP_MS, MAX_GAP_MS = 1500, 30_000


def thumbnails(source):
    size = WIDTH * HEIGHT
    process = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(source), "-vf",
                                f"fps={RATE},scale={WIDTH}:{HEIGHT}:flags=area,format=gray", "-f", "rawvideo", "-"],
                               stdout=subprocess.PIPE)
    frames = []
    while len(chunk := process.stdout.read(size)) == size:
        frames.append(chunk)
    process.wait()
    return frames


def changed(first, second, cells):
    return any(abs(first[cell] - second[cell]) >= CELL_CHANGE for cell in cells)


def events(source):
    frames = thumbnails(source)
    size, step = WIDTH * HEIGHT, 1000 // RATE
    moves = [0] * size
    for before, after in zip(frames, frames[1:]):
        for cell in range(size):
            if abs(before[cell] - after[cell]) >= CELL_CHANGE:
                moves[cell] += 1
    calm = [cell for cell in range(size) if moves[cell] < RESTLESS * max(1, len(frames) - 1)]
    times, kept, index = [0], frames[0] if frames else None, 1
    while index < len(frames):
        at = index * step
        if changed(kept, frames[index], calm) and at - times[-1] >= MIN_GAP_MS or at - times[-1] >= MAX_GAP_MS:
            if index + 1 < len(frames) and changed(frames[index], frames[index + 1], calm):
                index += 1   # one more step lets an animation finish
            times.append(index * step)
            kept = frames[index]
        index += 1
    return times


if __name__ == "__main__":
    import sys
    found = events(sys.argv[1])
    print(len(found), "событий")
