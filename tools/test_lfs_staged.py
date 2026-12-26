"""Offline tests using a disposable Git index and synthetic pointer text."""
import os
from pathlib import Path
import shutil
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

    def run_cmd(self, *args, **kwargs):
        env = {"PATH": os.environ["PATH"], "GIT_CONFIG_GLOBAL": os.devnull,
               "GIT_CONFIG_NOSYSTEM": "1"}
        return subprocess.check_output(args, cwd=self.repo, env=env, text=True, **kwargs)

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

    def test_conflicting_sizes_before_excluding_head(self):
        self.stage("old.png", pointer("a", 10 * MIB))
        self.run_cmd("git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
                     "commit", "-qm", "base")
        for first, second in [(1, 10 * MIB), (10 * MIB, 1)]:
            with self.subTest(first=first):
                self.stage("a.png", pointer("a", first))
                self.stage("b.png", pointer("a", second))
                with self.assertRaises(subprocess.CalledProcessError) as error:
                    self.run_cmd(sys.executable, "-I", SCRIPT, "--warn-only", stderr=subprocess.PIPE)
                self.assertIn("Conflicting Git LFS sizes", error.exception.stderr)
                self.assertEqual(error.exception.output, "")

    def test_advisory_output_failure_does_not_mask_safety_failure(self):
        tools = self.repo / "tools"
        tools.mkdir()
        shutil.copy2(SCRIPT, tools)
        safety = tools / "check_git_safety.sh"
        safety.write_text("#!/bin/sh\nexit 0\n")
        safety.chmod(0o755)
        hook = SCRIPT.parents[1] / ".githooks/pre-commit"
        self.stage("large.png", pointer("b", 10 * MIB))
        read_fd, write_fd = os.pipe()
        os.close(read_fd)
        with os.fdopen(write_fd, "wb") as broken:
            def run_hook():
                return subprocess.run(["bash", hook], cwd=self.repo, stderr=broken).returncode
            self.assertEqual(run_hook(), 0)
            safety.write_text("#!/bin/sh\nexit 19\n")
            self.assertEqual(run_hook(), 19)


if __name__ == "__main__":
    unittest.main()
