import json
from pathlib import Path
import sys
import unittest

V3 = Path(__file__).resolve().parents[1] / "shorts/v3"
sys.path.insert(0, str(V3))
from edit_review import boundaries, samples
from pipeline import check
from shorts_equity import equity, score


class TestShorts(unittest.TestCase):
    def setUp(self):
        self.p = json.loads((V3 / "reference.json").read_text())

    def test_reference(self):
        self.assertEqual(len(check(self.p)), 1590)
        self.assertEqual(
            [
                round(100 * equity(*self.p["hands"], self.p["board"][:n]))
                for n in (0, 3, 4, 5)
            ],
            [63, 93, 100, 100],
        )

    def test_edit_example(self):
        plan = json.loads((V3 / "edit-example.json").read_text())
        self.assertEqual(len(check(plan)), 1549)
        times = list(boundaries(plan["cuts"]))
        self.assertEqual(len(times), 18)
        self.assertAlmostEqual(times[15][0], 1288 * 1001 / 30000)
        self.assertAlmostEqual(times[15][1], 0, places=3)

    def test_edit_samples(self):
        self.assertEqual(samples(1), [0])
        self.assertEqual(samples(2), [0, 1])
        self.assertEqual(samples(100), [0, 50, 99])
        self.assertAlmostEqual(list(boundaries([[12, 30], [14, 12]]))[1][1], 0.999)

    def test_reveal(self):
        plan = json.loads((V3 / "reveal-example.json").read_text())
        timeline = check(plan)
        self.assertEqual(len(timeline), 1524)
        self.assertEqual(timeline[-131:], [timeline[-1]] * 131)
        for key, bad in [("player", -1), ("player", True), ("frames", 10),
                         ("frames", 301), ("title", "♠")]:
            with self.subTest(key=key, bad=bad), self.assertRaisesRegex(ValueError, "reveal"):
                check(dict(plan, reveal=dict(plan["reveal"], **{key: bad})))

    def test_split(self):
        self.assertEqual(equity(*self.p["hands"], "Ac Kc Qc Jc Tc".split()), 0.5)
        self.assertGreater(
            score("Ac 2c 3c 4c 5c 3d 3s".split()), score("Ah Ad Ac As Jc 3d 4s".split())
        )

    def test_duplicate(self):
        self.p["board"][1] = "Ah"
        with self.assertRaisesRegex(ValueError, "duplicate"):
            check(self.p)

    def test_ledger(self):
        self.p["events"][4]["pot"] += 1
        with self.assertRaisesRegex(ValueError, "conservation"):
            check(self.p)

    def test_cut(self):
        self.p["events"][1]["at"] = 616
        with self.assertRaisesRegex(ValueError, "hidden"):
            check(self.p)

    def test_fold(self):
        p = self.p
        p["cuts"] = p["cuts"][:2]
        p["board"] = p["flips"] = []
        p["events"] = p["events"][:1]
        p["events"].append(
            dict(
                at=622,
                street="PREFLOP",
                turn=-1,
                pot=550000,
                stacks=[1475000, 4375000],
                labels=["FOLD", "WIN"],
                winner=1,
                finish="fold",
            )
        )
        self.assertEqual(len(check(p)), 222)
        del p["events"][-1]["finish"]
        with self.assertRaisesRegex(ValueError, "showdown"):
            check(p)
