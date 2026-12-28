"""Regression cases for hesitation fragments that previously passed lint."""

from pathlib import Path
import unittest

from check_hesitation_fragments import ALLOWLIST, collect, segments_start_fragments


class HesitationFragmentsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.allowed = set(Path(ALLOWLIST).read_text(encoding="utf-8").splitlines())

    def test_missed_fragments_are_rejected(self):
        for text, expected in (
            ("……あ、く、暗いのは苦手だわ", "連続:あ、く、暗いのは苦手だわ"),
            ("……あ、ま、まだ間に合うかしら", "連続:あ、ま、まだ間に合うかしら"),
            ("……あ、こ、怖いわ", "連続:あ、こ、怖いわ"),
            ("『一緒に撮ろう』『い、一緒に……』。何度も練習した跡だ", "い、一"),
            ("え、あ、あつい", "連続:え、あ、あつい"),
            # 2026-12-19: 読点の後ろ・小さい字つき・…の断片も拾う
            ("えっと、き、来るかと思った", "き、来"),
            ("……城の人は眠っているので、た、たぶん、ばれません", "た、た"),
            ("きっ、来るかと思った", "きっ、来"),
            ("しゅ、集中して", "しゅ、集"),
            ("き…来るかと思った", "き…来"),
            ("……き……来るかと思った", "き…来"),
            # 2026-12-28: 句読点の代わりの半角スペース（#6371）でも同じに拾う
            ("……あ く 暗いのは苦手だわ", "連続:あ、く、暗いのは苦手だわ"),
            ("『一緒に撮ろう』『い 一緒に……』 何度も練習した跡だ", "い、一"),
            ("えっと き 来るかと思った", "き、来"),
            ("……城の人は眠っているので た たぶん ばれません", "た、た"),
            ("しゅ 集中して", "しゅ、集"),
        ):
            with self.subTest(text=text):
                self.assertIn(expected, set(segments_start_fragments(text)) - self.allowed)

    def test_interjections_and_corrected_fragments_pass(self):
        for text in (
            "……あ、…暗いのは苦手だわ",
            "……あ、…まだ間に合うかしら",
            "……あ、…怖いわ",
            "『一緒に撮ろう』『…一緒に……』。何度も練習した跡だ",
            "え、あ、つられただけです",
            "はい、さん、に、いち！",
            "……城の人は眠っているので、…たぶん、ばれません",
            "じゃ、行こう",
            "……そうだね……",
            "……ね……。",
            "え あ つられただけです",
            "はい さん に いち！",
            "じゃ 行こう",
            "……ん 待ってる",
            "GOOD を 3回 続ける",
        ):
            with self.subTest(text=text):
                self.assertFalse(set(segments_start_fragments(text)) - self.allowed)

    def test_player_facing_folders_are_scanned(self):
        files = {rel for where in collect().values() for rel, _ in where}
        for folder in ("data/", "remake/data/", "remake/js/"):
            with self.subTest(folder=folder):
                self.assertTrue(any(rel.startswith(folder) for rel in files))


if __name__ == "__main__":
    unittest.main()
