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
from check_speech import parse_whisper, words_from_whisper
from hypotheses import fact_differs, judge_candidate, keys, pass_conflicts, spot_check_windows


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

        # A short gap around the token point of an untimed word is that word (Kravchenko 05:45, «Но»).
        short = {**segment, "tokens": [segment["tokens"][0], {"offsets": {"from": 500, "to": 500}},
                                       *segment["tokens"][2:]]}
        signals = signals_for([words[0], words[1]], [short], [{"startMs": 0, "endMs": 700}], 1000, {})
        self.assertNotIn("speech_gap", [signal["code"] for signal in signals])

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
        # Low confidence is re-read too: with a clean semantic read it can close without a listener.
        self.assertEqual(retry_windows(windows, "fast"), [windows[0], *windows[2:]])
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

    def test_scoring_matches_findings_by_time_and_text_across_asr_runs(self):
        feedback = {"case": "test", "split": "calibration", "findings": [
            {"id": "fixed", "kind": "mishearing", "status": "confirmed", "startMs": 1000, "endMs": 1500,
             "before": "Что по-либою?", "after": "Что по риверу?"},
            {"id": "queued", "kind": "critical_fact", "status": "confirmed", "startMs": 3000, "endMs": 3500,
             "before": "растушку", "after": "крестушку"},
            {"id": "right", "kind": "term", "status": "confirmed", "startMs": 5000, "endMs": 5500,
             "before": "Здраты", "after": "страта"},
            {"id": "missed", "kind": "critical_fact", "status": "confirmed", "startMs": 7000, "endMs": 7500,
             "before": "Пятерку побей", "after": "Пятерка бубей"},
            {"id": "doubt", "kind": "term", "status": "tentative", "startMs": 0, "endMs": 1,
             "before": "a", "after": "b"},
        ]}
        words = [{"text": text, "startMs": start, "endMs": start + 400} for text, start in [
            ("по-либою?", 1000), ("растушку", 3000), ("страта", 5000), ("Пятерку", 7000), ("побей", 7300)]]
        queue = {"profileSha256": "p", "durationMs": 10000, "listenMs": 600, "windows": [
            {"status": "listen", "startMs": 2800, "endMs": 3800, "signals": []},
            {"status": "auto_fixed", "startMs": 800, "endMs": 1800, "signals": []},
        ]}
        corrections = [{"startMs": 1000, "endMs": 1400, "before": "по-либою?", "after": "по риверу?"}]
        result = score(queue, corrections, words, feedback)
        self.assertEqual({item["id"]: item["bucket"] for item in result["results"]},
                         {"fixed": "auto_fixed", "queued": "queued", "right": "already_correct", "missed": "missed"})
        self.assertEqual((result["missedCritical"], result["recall"]), (1, round(2 / 3, 3)))

    def test_hypothesis_is_accepted_only_when_audio_supports_it_and_no_fact_changes(self):
        self.assertEqual(judge_candidate("по-либою?", "по риверу?", "Что по риверу? Пятерка.", "high"), "accept")
        self.assertEqual(judge_candidate("Пятерку побей", "Пятерка бубей", "Пятерка бубей", "high"), "confirm")
        self.assertEqual(judge_candidate("на высшей тройке", "на вышедшей тройке", "на высшей тройке", "medium",
                                         "просто бетуют ли они тёрн на высшей тройке"), "reject")
        # The unprompted re-read hears something else: the original is not confirmed either.
        self.assertEqual(judge_candidate("на дорогу четверть", "вот, четверть", "Ну да, на дорогу четверть", "low",
                                         "Четверд. Да, четверд."), "open")
        self.assertEqual(judge_candidate("на высшей тройке", "на вышедшей тройке", "на высшей тройке", "high"),
                         "open")
        self.assertEqual(judge_candidate("растушку", "бубну (?)", "растушку", "low", "растушку"), "reject")
        self.assertEqual(judge_candidate("растушку", "бубну (?)", "бубну", "low"), "open")

    def test_hypothesis_lessons_from_calibration(self):
        # «мейн» elsewhere in the clip does not support replacing «по мне» (Kravchenko 08:05).
        self.assertNotEqual(judge_candidate("по мне прошёл.", "мейн прошёл", "5000 мейн, я проходил тоже, с первой "
                                            "пули по мне прошёл.", "medium", "", False), "accept")
        # A real word turned into another real word only the prompted re-read hears goes to a listener.
        self.assertEqual(judge_candidate("ценимся на даму,", "целимся в даму", "мы целимся в даму", "medium",
                                         "мы ценимся на даму", False), "confirm")
        # The same Whisper repeating a non-word does not clear it (Merit 02:47, «грифовать»).
        self.assertEqual(judge_candidate("начнет грифовать мои ауты,", "начнет блефовать в мои ауты",
                                         "начнет грифовать мои ауты", "medium", "начнёт грифовать мои ауты",
                                         True), "open")
        self.assertEqual(judge_candidate("на высшей тройке", "на вышедшей тройке", "на высшей тройке", "medium",
                                         "на высшей тройке", False), "reject")

    def test_soft_signal_closes_only_after_clean_semantic_read_and_same_retry(self):
        window = {"original": "она иногда бета и терн", "alternatives": {"glossary": "она иногда бета и терн"},
                  "signals": [{"code": "low_confidence", "wordId": "w2", "text": "бета"}]}
        self.assertEqual(disposition(window), "listen")
        self.assertEqual(disposition(window, semantic_pass=True), "resolved")
        flagged = {**window, "signals": window["signals"] + [
            {"code": "semantic_suspect", "wordIds": ["w2"], "text": "бета", "candidate": "бетает",
             "confidence": "medium", "hinted": "она иногда бетает терн"}]}
        self.assertEqual(disposition(flagged, semantic_pass=True), "listen")  # бет is an action: confirm

    def test_fact_comparison_ignores_spelling_but_not_cards_suits_or_negation(self):
        same = [("шестьо", "6-о"), ("2", "две"), ("чекрейзнуть", "чекрейснуть"), ("чекбэхайнд", "чек бихаинд"),
                ("он такой непростой", "он не такой простой")]
        different = [("король-7", "король-8"), ("Пятерку побей", "Пятерка бубей"), ("не коллируем", "коллируем"),
                     ("растушку", "крестушку"), ("Плохой угол, да", "Неплохой год, да")]
        for first, second in same:
            self.assertFalse(fact_differs(keys(first), keys(second)), (first, second))
        for first, second in different:
            self.assertTrue(fact_differs(keys(first), keys(second)), (first, second))
        self.assertEqual(judge_candidate("чекбэхайнд,", "чек-бихайнд", "Я тоже сыграл чек-бихайнд", "high",
                                         "Я тоже сыграл чек бихаинд"), "accept")
        self.assertEqual(judge_candidate("Пихает ауин?", "Пихает олл-ин?", "Пихает олл-ин?", "high",
                                         "Пихает алвин?"), "confirm")

    def test_letter_split_between_tokens_is_restored(self):
        letter = "ш".encode()
        raw = (b'{"transcription": [{"text": " \xd1\x88\xd0\xb5\xd1\x81\xd1\x82\xd1\x8c", '
               b'"offsets": {"from": 0, "to": 500}, "tokens": ['
               b'{"text": " ' + letter[:1] + b'", "p": 0.9, "offsets": {"from": 0, "to": 100}}, '
               b'{"text": "' + letter[1:] + "есть".encode() + b'", "p": 0.9, "offsets": {"from": 100, "to": 500}}]}]}')
        result = parse_whisper(raw)
        self.assertEqual(result["transcription"][0]["text"].strip(), "шесть")
        self.assertEqual([word["text"] for word in words_from_whisper(result["transcription"], 1000)], ["шесть"])

    def test_second_pass_conflict_only_on_poker_facts(self):
        first = [{"id": f"w{i}", "text": text, "startMs": i * 500, "endMs": i * 500 + 400}
                 for i, text in enumerate(["у", "тебя", "король-7", "шестьо", "две", "там"])]
        second = [{"id": f"x{i}", "text": text, "startMs": i * 500, "endMs": i * 500 + 400}
                  for i, text in enumerate(["у", "тебя", "король-8", "6-о", "2", "вот"])]
        conflicts = pass_conflicts(first, second)
        self.assertEqual([(item["text"], item["candidate"]) for item in conflicts], [("король-7", "король-8")])

    def test_spot_checks_avoid_the_queue_and_repeat_for_the_same_audio(self):
        segments = [{"offsets": {"from": i * 5000, "to": i * 5000 + 4000}, "text": "раз два три четыре"}
                    for i in range(20)]
        windows = [{"startMs": 0, "endMs": 20000}]
        first = spot_check_windows(segments, windows, 100000, 3, "audio")
        self.assertEqual(first, spot_check_windows(segments, windows, 100000, 3, "audio"))
        self.assertEqual(len(first), 3)
        self.assertTrue(all(item["startMs"] >= 20000 for item in first))
