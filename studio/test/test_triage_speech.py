import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py"))

from align_words import METHOD, restored_word_timings
from asr_retry_cache import cache_path, restore_cached, store_cached
from build_ru_transcript import is_partial_omission
from lexical_review import add_lexical_windows, lexical_candidates
from triage_speech import (
    apply_confirmations, disposition, extend_unfinished_windows, fit_utterance_windows, listening_time,
    retry_windows, signals_for, windows_for,
)
from score_feedback import score


class SpeechTriageTest(unittest.TestCase):
    def test_short_retry_covers_the_source_utterance_within_budget(self):
        window = {"startMs": 309020, "endMs": 312050, "signals": [{"code": "weak_fact", "wordId": "w743"}]}
        segments = [{"offsets": {"from": 309200, "to": 312300}}]
        words = {"w743": {"tokenRefs": [{"segment": 0}]}}
        self.assertEqual(fit_utterance_windows([window], segments, words, 400000, 849), 0)
        self.assertEqual(fit_utterance_windows([window], segments, words, 400000, 850), 850)
        self.assertEqual((window["startMs"], window["endMs"]), (309020, 312900))
        self.assertEqual(window["utteranceOriginalBounds"], {"startMs": 309020, "endMs": 312050})

    def test_unfinished_retry_reaches_next_pause_once_and_charges_the_full_clip(self):
        window = {"startMs": 1000, "endMs": 4000, "audio": "01.wav",
                  "alternatives": {"glossary": "Выбираем между пасом и"}}
        vad = [{"startMs": 900, "endMs": 4500}, {"startMs": 4800, "endMs": 6300}]
        self.assertEqual(extend_unfinished_windows([window], vad, 3499), ([], 0))
        self.assertEqual(extend_unfinished_windows([window], vad, 3500), ([window], 3500))
        self.assertEqual(window["endMs"], 4500)
        self.assertEqual(window["firstAttempt"]["endMs"], 4000)
        self.assertEqual(extend_unfinished_windows([window], vad, 8000), ([], 0))

    def test_partial_omission_keeps_the_other_words(self):
        anchors = ["w1", "w2", "w3", "w4"]
        omitted = [{"id": "w2", "text": "на"}, {"id": "w3", "text": "дорогу"}]
        edit = {"before": "Да, на дорогу четверть.", "after": "Да, четверть.",
                "wordIds": ["w2", "w3"], "reason": "Проверено редактором"}
        self.assertTrue(is_partial_omission(edit, anchors, omitted))
        self.assertFalse(is_partial_omission({**edit, "after": "Да, на ривере четверть."}, anchors, omitted))
        self.assertFalse(is_partial_omission({**edit, "after": "Да."}, anchors, omitted))

    def test_lexical_review_flags_a_confident_join_and_respects_vocabulary(self):
        tokens = ["эквити", "рукатом", "король-дама", "истомин", "растушку", "грифовать"]
        words = [
            {"id": key, "text": key, "confidence": 0.9, "startMs": index * 1000, "endMs": index * 1000 + 500}
            for index, key in enumerate(tokens)
        ]
        known = {"рука", "том", "король", "дама"}.__contains__
        candidates = lexical_candidates(words, tokens, known, ["эквити"], ["истомин"],
                                        lambda key: False, {"грифовать"})
        self.assertEqual([item["wordId"] for item in candidates], ["рукатом", "растушку"])
        self.assertTrue(candidates[0]["pokerContext"])
        self.assertTrue(candidates[0]["possibleJoin"])
        self.assertNotIn("candidate", candidates[0])

    def test_lexical_budget_reuses_a_window_and_keeps_regular_review(self):
        windows = [{"startMs": 1000, "endMs": 6500, "signals": [{"code": "weak_fact"}]}]
        candidates = [
            {"code": "unusual_word", "startMs": start, "endMs": start + 500}
            for start in (2000, 3000, 10000)
        ]
        stats = add_lexical_windows(windows, candidates, 60_000)
        self.assertEqual(len(windows), 1)
        self.assertEqual(windows[0]["signals"], [{"code": "weak_fact"}, *candidates[:2]])
        self.assertEqual(stats, {"budgetMs": 6000, "selectedMs": 5500, "candidateCount": 3, "selectedCount": 2})
        lexical_only = {"status": "listen", "signals": [candidates[0]]}
        self.assertEqual(retry_windows([lexical_only], "fast"), [lexical_only])

    def test_adjacent_duplicate_uses_second_interval(self):
        segments = [
            {"text": "Да я шучу, нет, ну…", "offsets": {"from": 1000, "to": 2000}},
            {"text": "Да, я шучу, нет, ну...", "offsets": {"from": 2000, "to": 3000}},
        ]
        self.assertEqual(signals_for([], segments, [], 5000, {}), [
            {"code": "repeat", "startMs": 2000, "endMs": 3000, "text": "Да, я шучу, нет, ну..."},
        ])

    def test_glossary_and_weak_action_survive_confidence_filter(self):
        words = [
            {"id": "w1", "text": "дифферентно", "startMs": 1000, "endMs": 1500, "confidence": 0.67,
             "tokenRefs": [{"segment": 0}]},
            {"id": "w2", "text": "колл", "startMs": 1700, "endMs": 2000, "confidence": 0.4,
             "tokenRefs": [{"segment": 0}]},
        ]
        segments = [{"text": "дифферентно колл", "offsets": {"from": 1000, "to": 2000}}]
        vad = [{"startMs": 1000, "endMs": 2000}]
        signals = signals_for(words, segments, vad, 4000, {"дифферентно": "индифферентно"})
        self.assertEqual([item["code"] for item in signals], ["term_variant", "weak_fact"])
        self.assertEqual(signals[0]["candidate"], "индифферентно")
        window, = windows_for(signals, 4000)
        self.assertEqual((window["startMs"], window["endMs"]), (0, 3400))
        self.assertEqual(listening_time([window]), 3400)

    def test_missing_word_timing_is_separate_but_weak_action_still_needs_listening(self):
        words = [
            {"id": "w1", "text": "у", "startMs": None, "endMs": None, "confidence": 0.9,
             "tokenRefs": [{"segment": 0, "token": 0}]},
            {"id": "w2", "text": "колл", "startMs": None, "endMs": None, "confidence": 0.4,
             "tokenRefs": [{"segment": 0, "token": 1}]},
        ]
        segments = [{"text": "у колл", "offsets": {"from": 0, "to": 20000}, "tokens": [
            {"offsets": {"from": 10000, "to": 10000}}, {"offsets": {"from": 12000, "to": 12000}},
        ]}]
        signals = signals_for(words, segments, [], 24000, {})
        timing = [signal for signal in signals if signal["code"] == "missing_timing"]
        self.assertEqual([signal["wordId"] for signal in timing], ["w1", "w2"])
        self.assertEqual(windows_for(timing, 24000), [])
        window, = windows_for(signals, 24000)
        self.assertEqual((window["startMs"], window["endMs"]), (10600, 13400))
        self.assertEqual([signal["code"] for signal in window["signals"]], ["weak_fact"])

    def test_alignment_only_changes_missing_words_and_keeps_speech_gap_signals(self):
        segment = {
            "text": "я и он видел", "offsets": {"from": 0, "to": 1000},
            "tokens": [{"offsets": {"from": 0, "to": 200}}, {"offsets": {"from": 200, "to": 200}},
                       {"offsets": {"from": 330, "to": 330}}, {"offsets": {"from": 650, "to": 1000}}],
        }
        words = [
            {"id": f"w{index}", "text": text, "startMs": start, "endMs": end, "confidence": 0.9,
             "tokenRefs": [{"segment": 0, "token": index}]}
            for index, (text, start, end) in enumerate([("я", 0, 200), ("и", None, None),
                                                        ("он", None, None), ("видел", 650, 1000)])
        ]
        aligned = restored_word_timings(words, [segment], 1000)
        self.assertEqual((aligned[0], aligned[-1]), (words[0], words[-1]))
        self.assertEqual([(w["startMs"], w["endMs"], w["timingSource"]) for w in aligned[1:3]],
                         [(200, 330, METHOD), (330, 650, METHOD)])
        self.assertIsNone(words[1]["startMs"])
        shifted = [{**words[0], "endMs": 800}, *words[1:]]
        self.assertEqual(restored_word_timings(shifted, [segment], 1000), shifted)

        # A long VAD gap must remain open even if a separate timing hypothesis covers it.
        estimates = [words[0], {**aligned[1], "endMs": 900}]
        signals = signals_for(estimates, [segment], [{"startMs": 250, "endMs": 900}], 1000, {},
                              coverage_words=[words[0], words[1]])
        self.assertIn({"code": "speech_gap", "startMs": 350, "endMs": 900}, signals)

    def test_same_retry_text_does_not_clear_a_poker_fact(self):
        window = {
            "original": "На ривере пять.",
            "alternatives": {"plain": "На ривере пять", "glossary": "На ривере пять."},
        }
        self.assertEqual(disposition({**window, "signals": [{"code": "weak_fact"}]}), "listen")
        self.assertEqual(disposition({**window, "signals": [{"code": "low_confidence"}]}), "corroborated")
        self.assertEqual(disposition({**window, "signals": [{"code": "low_confidence"}],
                                      "alternatives": {"glossary": "На ривере пять."}}), "listen")

    def test_fast_limits_reruns_without_closing_review_items(self):
        windows = [
            {"status": "listen", "startMs": 0, "signals": [{"code": "low_confidence"}]},
            {"status": "operator_confirmed", "startMs": 1000, "signals": [{"code": "term_variant"}]},
            {"status": "listen", "startMs": 2000, "signals": [{"code": "weak_fact"}]},
            {"status": "listen", "startMs": 3000, "signals": [{"code": "speech_gap"}]},
        ]
        self.assertEqual(retry_windows(windows, "fast"), windows[2:])
        self.assertEqual(retry_windows(windows, "fast", 1), [windows[3]])
        self.assertEqual(retry_windows(windows, "fast", 0), [])
        self.assertEqual(retry_windows(windows, "comparison"), [windows[0], *windows[2:]])
        self.assertEqual(windows[0]["status"], "listen")

    def test_retry_cache_depends_on_audio_and_decoding_settings(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            audio, moved = root / "clip.wav", root / "renamed.wav"
            audio.write_bytes(b"first clip")
            moved.write_bytes(audio.read_bytes())
            fingerprint = {"model": "v1", "options": ["--prompt", "ривер"]}
            cache = cache_path(root / "cache", audio, fingerprint)
            self.assertEqual(cache, cache_path(root / "cache", moved, fingerprint))
            self.assertNotEqual(cache, cache_path(root / "cache", moved, {**fingerprint, "options": []}))
            moved.write_bytes(b"changed clip")
            self.assertNotEqual(cache, cache_path(root / "cache", moved, fingerprint))
            output, source = root / "restored.json", root / "fresh.json"
            self.assertFalse(restore_cached(cache, output))
            source.write_text('{"transcription": []}')
            store_cached(source, cache)
            self.assertTrue(restore_cached(cache, output))
            self.assertEqual(output.read_bytes(), source.read_bytes())
            cache.write_text('{"transcription": [')
            self.assertFalse(restore_cached(cache, output))

    def test_confirmed_term_does_not_clear_another_signal_in_the_window(self):
        resolved = {"status": "listen", "signals": [{"wordId": "w1"}]}
        pending = {"status": "listen", "signals": [{"wordId": "w2"}, {"code": "speech_gap"}]}
        words = [{"id": "w1", "text": "ауин?"}, {"id": "w2", "text": "чекбэхайнд"}]
        digest = hashlib.sha256(json.dumps(words, ensure_ascii=False, sort_keys=True,
                                           separators=(",", ":")).encode()).hexdigest()
        edits = [{"status": "confirmed_term", "wordIds": ["w1", "w2"], "baseInputHash": digest}]
        apply_confirmations([resolved, pending], edits, words)
        self.assertEqual(resolved["status"], "operator_confirmed")
        self.assertEqual(pending["status"], "listen")
        with self.assertRaisesRegex(ValueError, "Word anchors changed"):
            apply_confirmations([pending], edits, [{**words[0], "text": "another"}, words[1]])

    def test_scoring_uses_confirmed_findings_and_rejects_operator_leakage(self):
        source = {"sourceRevision": 1, "audioSha256": "audio", "rawTranscriptSha256": "raw"}
        feedback = {**source, "case": "test", "split": "calibration", "fullyReviewed": False, "findings": [
            {"id": "e1", "kind": "mishearing", "status": "confirmed", "wordIds": ["w1"]},
            {"id": "e2", "kind": "term", "status": "tentative", "wordIds": ["w2"]},
        ]}
        queue = {**source, "profileSha256": "profile", "durationMs": 8000, "listenMs": 1000, "windows": [
            {"status": "listen", "signals": [{"code": "low_confidence", "wordId": "w1"}]},
        ]}
        result = score(queue, feedback)
        self.assertEqual((result["detected"], result["confirmed"], result["unconfirmed"]), (1, 1, 1))
        with self.assertRaisesRegex(ValueError, "before applying"):
            score({**queue, "operatorEditsSha256": "edits"}, feedback)
