from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py"))

from score_gold import score, tokens


class ScoreGoldTest(unittest.TestCase):
    def same(self, reference, heard):
        self.assertEqual(score(reference, heard)["places"], [])

    def test_numbers_have_one_form(self):
        self.assertEqual(tokens("полтора миллиона"), tokens("— 1,5 млн"))
        self.assertEqual(tokens("двадцать пять тысяч"), tokens("25 000"))
        self.assertEqual(tokens("25к"), ["25000"])
        self.assertEqual(tokens("110 к угу"), ["110000", "угу"])
        self.assertEqual(tokens("5 к 1"), ["5", "к", "1"])
        self.assertEqual(tokens("двенадцать с половиной"), tokens("12,5"))
        self.assertEqual(tokens("десять восемь"), ["10", "8"])
        self.assertNotEqual(tokens("2.7"), tokens("27"))

    def test_spelling_is_not_an_error(self):
        self.same("3-бет, колл и блеф", "трибэт кол и блиф")
        self.same("туз король на блайнде", "тускороль на блайнде")
        self.same("чек-рейзит валеты", "чекрейзит валлеты")

    def test_wrong_words_and_facts_count(self):
        result = score("реально двойки можно было накрывать", "реально двойки можно не открывать")
        self.assertEqual(result["facts"], 1)
        result = score("ну даму он коллирует", "ну дому он коллирует")
        self.assertEqual((result["errors"], result["facts"]), (1, 1))
        result = score("поставил бет на дамы", "поставил бета на даму")
        self.assertEqual((result["errors"], result["facts"]), (2, 0))
        result = score("вот так вот получилось", "вот так получилось")
        self.assertEqual((result["errors"], result["facts"]), (1, 0))

    def test_unintelligible_reference_matches_anything(self):
        self.same("поставил [нрзб] и выиграл", "поставил в обиде там и выиграл")


if __name__ == "__main__":
    unittest.main()
