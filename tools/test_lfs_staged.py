"""Offline tests using a disposable Git index and synthetic pointer text."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("lfs_staged.py").resolve()
MIB = 1024 * 1024


def pointer(digit, size):
    return f"version https://git-lfs.github.com/spec/v1\noid sha256:{digit * 64}\nsize {size}\n"


class StagedTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.repo = Path(temp.name)
        self.run_cmd("git", "init", "-q", "--template=")

    def run_cmd(self, *args):
        env = {"PATH": os.environ["PATH"], "GIT_CONFIG_GLOBAL": os.devnull,
               "GIT_CONFIG_NOSYSTEM": "1"}
        return subprocess.check_output(args, cwd=self.repo, env=env, text=True)

    def stage(self, name, body):
        path = self.repo / name
        path.parent.mkdir(exist_ok=True)
        path.write_text(body, encoding="utf-8")
        self.run_cmd("git", "add", "--", name)
        return path

    def report(self, *args):
        return self.run_cmd(sys.executable, "-I", SCRIPT, *args)

    def test_staged_only_and_threshold(self):
        staged = self.stage("asset_sources/原画 1\n昼.png", pointer("a", 6 * MIB))
        self.stage("copy.png", pointer("a", 6 * MIB))
        self.stage("normal.png", "ordinary file")
        self.stage("note.txt", pointer("b", 40 * MIB) + "example")
        staged.write_text("unstaged edit", encoding="utf-8")
        self.stage("other.zip", pointer("c", 4 * MIB - 1))
        self.assertEqual(self.report("--warn-only"), "")
        self.stage("other.zip", pointer("c", 4 * MIB))
        before = self.run_cmd("git", "ls-files", "--stage")
        report = self.report("--warn-only")
        self.assertIn("WARN: Git LFS 追加候補 2 種類、合計 10,485,760 bytes", report)
        self.assertIn(r"原画 1\n昼.png", report)
        self.assertEqual(before, self.run_cmd("git", "ls-files", "--stage"))
        self.assertEqual(staged.read_text(encoding="utf-8"), "unstaged edit")

    def test_rename_copy_delete_and_replacement(self):
        self.stage("one.png", pointer("a", 15 * MIB))
        self.stage("two.png", pointer("b", 20 * MIB))
        self.stage("three.png", pointer("c", 25 * MIB))
        self.run_cmd("git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
                     "commit", "-qm", "base")
        self.run_cmd("git", "mv", "one.png", "new.png")
        self.stage("another.png", pointer("a", 15 * MIB))
        self.run_cmd("git", "rm", "-q", "two.png")
        self.assertIn("合計 0 bytes", self.report())
        self.stage("three.png", pointer("d", 2 * MIB))
        self.assertIn("1 種類、合計 2,097,152 bytes", self.report())
        self.assertEqual(self.report("--warn-only"), "")


if __name__ == "__main__":
    unittest.main()
