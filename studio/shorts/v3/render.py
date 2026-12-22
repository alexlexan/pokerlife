"""Isolated worker for one validated PokerLoop V3 hand."""

import json
from pathlib import Path
from edit_review import boundaries, samples
from PIL import ImageChops, ImageStat, ImageFilter, Image, ImageFont, ImageDraw
from functools import lru_cache
import math, sys, subprocess as sp

root = Path(__file__).parent
plan = json.loads(sys.stdin.readline())
src = Path(plan["source"])
out = Path(plan["output"])
fps = 30000 / 1001
cuts = plan["cuts"]
reveal = plan.get("reveal")
hold = reveal["frames"] if reveal else 0
meta = plan["events"]
events = [(e["at"], e["pot"], *e["stacks"], *e["labels"], e["turn"]) for e in meta]
hands = plan["hands"]
board = plan["board"]


def face(v):
    return "10" + v[1] if v.startswith("T") else v


gold = "#ffcf73"
white = "#f9fbff"
gray = "#b2c2d6"
red = "#ff536a"
mint = "#68edd2"


@lru_cache(None)
def font(size, style):
    family = "Unbounded" if style == 28 else "Onest"
    f = ImageFont.truetype(str(root / "fonts" / (family + ".woff2")), size)
    f.set_variation_by_axes([600 if style == 2 else 700])
    return f


def label(x, y, s, size, c=white, style=1, limit=850):
    while True:
        f = font(size, style)
        tracking = -0.03 * size if style == 28 else 0
        width = f.getlength(s) + tracking * (len(s) - 1)
        if width <= limit:
            break
        size -= 1
    _, top, _, bottom = f.getbbox(s)
    pen = x - width / 2
    for i, ch in enumerate(s):
        d.text(
            (
                round(pen + f.getlength(s[:i]) + tracking * i),
                round(y - (top + bottom) / 2),
            ),
            ch,
            c,
            font=f,
        )


def rect(x, y, w, h, r, c, line=None, n=2):
    d.rounded_rectangle((x, y, x + w - 1, y + h - 1), r, c, outline=line, width=n)


def suit(x, y, s, m, c):
    # Oversampled symbols in the cards
    def pts(a):
        return [(x + u * s, y + v * s) for u, v in a]

    def dot(u, v, r):
        d.ellipse(pts([(u - r, v - r), (u + r, v + r)]), c)

    if m == "d":
        d.polygon(pts([(0, -1.05), (0.83, 0), (0, 1.05), (-0.83, 0)]), c)
    if m in "hs":
        k = 1 if m == "h" else -1
        for i in [-1, 1]:
            dot(i * 0.42, -0.34 * k, 0.55)
        d.polygon(pts([(-0.89, -0.04 * k), (0.89, -0.04 * k), (0, 1.02 * k)]), c)
    if m == "c":
        dot(0, -0.52, 0.5)
        for i in [-1, 1]:
            dot(i * 0.48, 0.18, 0.5)
    if m in "cs":
        d.polygon(
            pts(
                [
                    (-0.08, 0.24),
                    (0.08, 0.24),
                    (0.22, 0.85),
                    (0.36, 0.99),
                    (-0.36, 0.99),
                    (-0.22, 0.85),
                ]
            ),
            c,
        )


def card(x, y, v, w=114, h=143, win=False):
    x0 = x - w // 2
    y0 = y - h // 2
    rect(x0, y0 + 5, w, h, 13, "#030914")
    if not v:
        rect(x0, y0, w, h, 13, "#152438", "#41536a")
        for j in range(-2, 3):
            for i in range(-1, 2):
                suit(x + i * 24, y + j * 24, 7, "d", "#364962")
        return
    rect(x0, y0, w, h, 13, "#ffe4a0" if win else white)
    col = "#d51b39" if v[-1] in "hd" else "#0c182b"
    label(x, y - h * 0.19, v[:-1], round(h * 0.46), col, 28, w - 12)
    suit(x, y + h * 0.244, h * 0.16, v[-1], col)


base = Image.new("RGBA", (1080, 1920))
d = ImageDraw.Draw(base)
for y in range(1920):
    a = min(1, max(0, (y - 915) / 275))
    glow = math.exp(-(((y - 1120) / 435) ** 2))
    d.line(
        (0, y, 1080, y),
        (
            int(6 + 9 * glow),
            int(12 + 15 * glow),
            int(23 + 24 * glow),
            round(255 * max(a * a * (3 - 2 * a), 0.57 * max(0, 1 - y / 240) ** 2)),
        ),
    )
brand = font(37, 28)
name = "PokerLoop"
suit(87, 91, 21, "s", "#ff3d8b")
width = brand.getlength(name) - 0.03 * 37 * (len(name) - 1)
label(121 + width / 2, 91, name, 37, white, 28)
x = 121 + width
d.line((x + 24, 73, x + 24, 109), gray, 2)
label(x + 113, 91, plan["series"], 31, white, 1, 212)
for x in (100, 786):
    d.line((x, 1672, x + 91, 1672), "#856e47", 3)
for i in [-1, 0, 1]:
    suit(490 + i * 24, 1752, 9 if not i else 5, "d", gold if not i else "#796340")
from shorts_equity import equity


# The board is passed one street at a time to avoid leaking future cards.
@lru_cache(None)
def percents(n):
    p = round(100 * equity(*hands, board[:n]))
    return (p, 100 - p)


@lru_cache(18)
def panel(k, n, phase):
    global d
    im = base.copy()
    d = ImageDraw.Draw(im)
    _, _, a, b, left, right, turn = events[k]
    street = meta[k]["street"]
    rect(754, 56, 236, 70, 35, "#0c182b", "#495467")
    label(872, 91, street, 32, gold)
    for j, cx in enumerate((278, 700)):
        name, balance, act, hand = (
            plan["names"][j],
            (a, b)[j],
            (left, right)[j],
            hands[j],
        )
        won = meta[k].get("winner") == j
        active = turn == j
        edge = gold if active or won else red if meta[k].get("glow") == j else "#33445b"
        rect(
            cx - 197,
            1152,
            394,
            286,
            26,
            "#1c2b43" if active else "#122036",
            edge,
            4 if active or won else 2,
        )
        if active:
            d.ellipse((cx - 173, 1181, cx - 157, 1197), gold)
        label(cx - 74, 1189, name, 32, white, 28, 145)
        bb = balance / plan["bigBlind"]
        ink = gold if active or won else gray
        if plan.get("approximateStacks"):
            # The Latin subset of Onest has no approximation glyph.
            text = f"{round(bb):d} BB"
            cx_text = cx + 102
            x0 = cx_text - font(36, 1).getlength(text) / 2 - 30
            for y in (1184, 1194):
                d.line([(x0 + x, y - 2.7 * math.sin(x * math.pi / 10)) for x in range(21)], ink, 3)
            label(cx_text, 1189, text, 36, ink, 1, 128)
        else:
            label(cx + 87, 1189, f"{round(bb,1):g} BB", 36, ink, 1, 160)
        for z, v in enumerate(hand):
            x = cx - 116 + z * 125
            step = max(0, min(10, phase - z * 8)) if reveal and reveal["player"] == j else 10
            box = (x - 61, 1221, x + 61, 1374)
            if 0 < step < 10:
                under = im.crop(box)
            if step < 5:
                card(x, 1297, None, 112, 143)
                rect(x-54, 1227, 108, 140, 12, None, "#ff6495", 3)
                d.ellipse((x-30,1267,x+30,1327), "#111c33")
                suit(x, 1297, 21, "s", "#ff4785")
            else:
                card(x, 1297, face(v), 112, 143, won and v in meta[k].get("highlight", []))
            if 0 < step < 10:
                tile = im.crop(box)
                im.paste(under, box)
                width = max(2, round(122 * abs(math.cos(math.pi * step / 10))))
                im.paste(tile.resize((width, 153)), (x - width // 2, 1221))
        if meta[k].get("guestLabel") and not reveal:
            pass
        elif not reveal or phase >= 18:
            pct = percents(n)[j]
            label(cx + 126, 1297, f"{pct}%", 44, mint if pct > 50 else white, 1, 109)
        elif reveal["player"] == j:
            label(cx + 126, 1297, "?", 52, gold, 28, 90)
        else:
            label(cx + 126, 1297, "YOU", 29, mint, 28, 104)
        color = (
            mint
            if act.startswith(("CALL", "+"))
            else (
                red
                if act.startswith(("ALL-IN", "-"))
                else gold if act.startswith(("BET", "RAISE")) else gray
            )
        )
        label(cx, 1403, act, 39, color, 1, 352)
    if guest_label := meta[k].get("guestLabel"):
        guest = plan["guest"]
        edge = gold if turn == 2 else "#33445b"
        rect(80, 1720, 820, 90, 22, "#122036", edge, 3)
        label(209, 1765, guest["name"], 31, white, 28, 206)
        for x, v in zip((351, 411), guest["hand"]):
            card(x, 1765, face(v), 48, 62)
        label(570, 1765, guest_label, 36, gold if turn == 2 else gray, 1, 239)
        guest_bb = meta[k]["guestStack"] / plan["bigBlind"]
        guest_text = f"{round(guest_bb):d} BB" if plan.get("approximateStacks") else f"{round(guest_bb, 1):g} BB"
        label(801, 1765, guest_text, 33, gray, 1, 150)
    label(316, 1672, "POT", 41, gray)
    return im


@lru_cache(24)
def hud(k, title, flips, pot, rise, phase):
    global d
    n = sum(f >= 5 for f in flips)
    if n < 3:
        n = 0
    im = panel(k, n, phase).copy()
    d = ImageDraw.Draw(im)
    if title:
        accent = {"ALL-IN": red, "CALL": mint}.get(title, gold)
        label(490, 1060 + rise, title, 76, accent, 28, 836)
    label(574, 1672, f"{pot:,}", 55, gold, 28, 376)
    for i, (v, phase) in enumerate(zip(board + [None] * (5 - len(board)), flips)):
        x = 223 + i * 133
        y = 1534
        win = v in meta[k].get("highlight", [])
        if win:
            rect(x - 63, y - 81, 126, 162, 18, gold)
        box = (x - 58, y - 75, x + 58, y + 81)
        if 0 < phase < 10:
            under = im.crop(box)
        card(x, y, face(v) if phase >= 5 else None, 114, 148, win)
        if 0 < phase < 10:
            tile = im.crop(box)
            im.paste(under, box)
            w = max(2, round(116 * abs(math.cos(math.pi * phase / 10))))
            im.paste(tile.resize((w, 156)), (x - w // 2, y - 75))
    return im


def focus(frame, k, age):
    # Fade the action indicator independently of cards and text.
    turn = events[k][-1]
    old = events[k - 1][-1] if k else turn
    if old == turn or age >= 0.32:
        return frame
    alpha = 0.5 - 0.5 * math.cos(math.pi * age / 0.32)
    frame = frame.copy()
    for j, cx in enumerate((278, 700)):
        if j not in (old, turn):
            continue
        strength = alpha if j == turn else 1 - alpha
        if meta[k].get("winner") == j:
            continue
        if meta[k].get("glow") == j:
            continue
        tile = Image.new("RGBA", (394, 286))
        pen = ImageDraw.Draw(tile)
        pen.rounded_rectangle(
            (0, 0, 393, 285),
            26,
            outline=(
                *[
                    round(a + (b - a) * strength)
                    for a, b in zip((51, 68, 91), (255, 207, 115))
                ],
                255,
            ),
            width=4,
        )
        pen.ellipse(
            (24, 29, 40, 45),
            tuple(
                round(a + (b - a) * strength)
                for a, b in zip((18, 32, 54), (255, 207, 115))
            ),
        )
        frame.alpha_composite(tile, (cx - 197, 1152))
    return frame


def chip_art(color):
    tile = Image.new("RGBA", (192, 192))
    p = ImageDraw.Draw(tile)
    p.ellipse((8, 18, 184, 190), "#03081299")
    p.ellipse((8, 5, 184, 181), color, "#fffae4", 5)
    for ang in range(0, 360, 45):
        p.arc((12, 9, 180, 177), ang, ang + 19, "#fff2d6", 23)
    p.ellipse((40, 37, 152, 149), outline="#fff2d6", width=6)
    p.ellipse((51, 48, 141, 138), outline="#fff2d6", width=2)
    return tile


chips = [chip_art("#b77615"), chip_art("#cb2a54")]
glow = Image.new("L", (506, 398))
ImageDraw.Draw(glow).rounded_rectangle((56, 56, 449, 341), 26, outline=255, width=13)
glow = glow.filter(ImageFilter.GaussianBlur(14))


def animate(frame, k, age):
    frame = focus(frame, k, age)
    if "glow" in meta[k]:
        frame = frame.copy()
        strength = min(1, age / 0.2) * (0.55 + 0.4 * math.cos(4 * age))
        halo = Image.new("RGBA", glow.size, (255, 29, 73))
        halo.putalpha(glow.point(lambda v: round(v * strength)))
        frame.alpha_composite(halo, (25 + 422 * meta[k]["glow"], 1096))
    if "chips" not in meta[k] or age > 0.72:
        return frame
    frame = frame.copy()
    right = meta[k]["chips"] == 1
    for i in range(3 if "glow" in meta[k] else 2):
        u = (age - i * 0.075) / 0.55
        if not 0 < u < 1:
            continue
        ease = u * u * (3 - 2 * u)
        scale = min(1, u * 7, (1 - u) * 7)
        x = round(124 - 48 * math.sin(math.pi * u) + 90 * ease**4)
        if right:
            x = 978 - x
        y = round(1440 + 234 * ease)
        size = max(2, round(46 * scale))
        tile = (
            chips[int(right)]
            .rotate(145 * u, resample=Image.Resampling.BICUBIC)
            .resize((size, size), Image.Resampling.LANCZOS)
        )
        frame.alpha_composite(tile, (x - size // 2, y - size // 2))
    return frame


def overlay(t, phase=0):
    k = max(i for i, e in enumerate(events) if t >= e[0])
    start, pot = events[k][:2]
    if k and t - start < 0.34:
        prev = events[k - 1][1]
        pot = round((pot + (prev - pot) * (1 - (t - start) / 0.34) ** 3) / 1000) * 1000
    title = meta[k].get("title", "")
    if "questionAt" in meta[k] and t >= meta[k]["questionAt"]:
        title = "CALL OR FOLD?"
        start = meta[k]["questionAt"]
    rise = round(22 * max(0, 1 - (t - start) / 0.23) ** 3) if title else 0
    flips = tuple(
        0 if s > t else min(10, round((t - s) * fps))
        for s in plan["flips"] + [math.inf] * (5 - len(board))
    )
    if phase:
        title = reveal.get("title", "REVEAL") if phase >= 18 else ""
        rise = 0
    return animate(hud(k, title, flips, pot, rise, min(phase, 18)), k, t - events[k][0])


def frames(start, n, y, left, extra):
    filters = f"crop=1440:924:{left}:{y}"
    if extra:
        filters += f",trim=end_frame={n},tpad=stop_mode=clone:stop={extra}"
        n += extra
    if preview:
        indices = samples(n)
        filters += ",select='" + "+".join(f"eq(n,{i})" for i in indices) + "'"
        n = len(indices)
    return sp.Popen(
        [
            "ffmpeg",
            "-v",
            "error",
            "-ss",
            str(start),
            "-i",
            str(src),
            "-frames:v",
            str(n),
            "-vf",
            filters,
            "-fps_mode",
            "passthrough" if preview else "auto",
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "-",
        ],
        stdout=sp.PIPE,
    )


preview = plan.get("preview", False)
if not preview:
    enc = sp.Popen(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            "1080x1920",
            "-r",
            "30000/1001",
            "-i",
            "-",
            "-an",
            "-vf",
            "scale=out_color_matrix=bt709,format=yuv420p",
            "-colorspace",
            "bt709",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "16",
            "-movflags",
            "+faststart",
            str(out),
        ],
        stdin=sp.PIPE,
    )
else:
    # Keep both sides of each splice adjacent in reading order.
    review = Image.new("RGB", (1104, 225 * ((len(cuts) + 1) // 2)), "#091322")
    labels = ImageDraw.Draw(review)
    times = list(boundaries(cuts))
    previous = None
    sheet = Image.new("RGB", (1080, 480 * ((len(cuts) + 3) // 4)))
for idx, (start, n, c, h0, h1, y) in enumerate(cuts):
    left = 600 if abs(c-1320) + max(h0,h1)*540/1190 <= 720 else 2 * max(0, min(560, round((c-720)/2)))
    extra = hold if idx == len(cuts)-1 else 0
    dec = frames(start, n, y, left, extra)
    n += extra
    for i in (samples(n) if preview else range(n)):
        t = start + i / fps
        im = Image.frombytes("RGB", (1440, 924), dec.stdout.read(1440 * 924 * 3))
        h = h0 + (h1 - h0) * i / n
        cx = c - left
        half = h * 540 / 1190
        view = im.resize(
            (1080, 1190), Image.Resampling.BICUBIC, (cx - half, 0, cx + half, h)
        )
        bg = Image.new("RGB", (1080, 1920))
        bg.paste(view)
        layer = overlay(t, max(0, i - (n - extra)))
        bg.paste(layer, (0, 0), layer)
        if preview:
            if i == n // 2:
                sheet.paste(bg.resize((270, 480)), (idx % 4 * 270, idx // 4 * 480))
            x, row = idx % 2 * 552, idx // 2 * 225
            if i == 0:
                at, gap = times[idx]
                note = ""
                # Compare the picture only, before adding the persistent HUD.
                if previous is not None and gap > 0.1:
                    delta = ImageChops.difference(previous, view.resize((32, 32)))
                    if sum(ImageStat.Stat(delta).mean) / 3 < 42:
                        note = "  CHECK JUMP"
                        print(f"{at:.2f}s: similar framing across {gap:.2f}s gap", flush=True)
                labels.text((x+5, row+5), f"{idx+1:02}   {at:.2f}s   /   {n} frames{note}",
                            fill="#ffb751" if note else "white", font_size=14)
            if i == n - 1:
                previous = view.resize((32, 32))
            thumb = bg.crop((0, 0, 1080, 1190)).resize((178, 196))
            for col, frame in enumerate((0, n // 2, n - 1)):
                if i == frame:
                    review.paste(thumb, (x + 4 + col * 180, row + 24))
        else:
            enc.stdin.write(bg.tobytes())
    if dec.wait():
        raise RuntimeError("decoding failed")
if not preview:
    enc.stdin.close()
    if enc.wait():
        raise RuntimeError("encoding failed")
else:
    sheet.save(out, quality=95)
    review.save(out.with_name("cuts.jpg"), quality=93)
