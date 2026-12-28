#!/usr/bin/env python3
"""プレビュー配信と、textだけの保存が本心・演出を保持することを検査。"""
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import text_editor_server as server


class TextEditorServerTests(unittest.TestCase):
    def test_text_save_keeps_inner_and_direction(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "fixture.json"
            source = {"dialogues": [{"dialogue_id": "sample", "lines": [
                {"speaker": "hiyori", "text": "発言", "inner": "本心", "fx": "shake"},
            ], "branches": {"a": [{"speaker": "hajime", "text": "分岐", "type": "note"}]}}]}
            path.write_text(json.dumps(source, ensure_ascii=False))
            with patch.object(server, "DIALOGUE_DIR", Path(tmp)):
                lines = server.load_lines(path.name)
                self.assertEqual(lines[0]["inner"], "本心")
                self.assertEqual(lines[1]["type"], "note")
                server.save_line(path.name, lines[0]["path"], "演出\n[imp]発言[/imp]",
                                 version=lines[0]["version"], original="発言")
            expected = source
            expected["dialogues"][0]["lines"][0]["text"] = "演出\n[imp]発言[/imp]"
            self.assertEqual(json.loads(path.read_text()), expected)

    def test_edit_one_duplicate_in_branch_preserving_raw_bytes(self):
        raw = ('{\r\n "dialogues": [ {"lines":[{"text":"同じ"}],'
               ' "branches":{"a/b~":[{"text":"同じ"},{"fx":"\\u0041", "text":"同じ"}]}} ]\r\n}')
        with tempfile.TemporaryDirectory() as tmp, patch.object(server, "DIALOGUE_DIR", Path(tmp)):
            path = Path(tmp) / "fixture.json"
            path.write_bytes(raw.encode())
            row = server.load_lines(path.name)[-1]
            new = '改行\n「"」\\🔥'
            expected = raw.replace(' "text":"同じ"', ' "text":' + json.dumps(new, ensure_ascii=False))
            args = {"version": row["version"], "original": "同じ"}
            server.save_line(path.name, row["path"], new, **args)
            self.assertEqual(path.read_bytes(), expected.encode())
            with self.assertRaises(server.data.Conflict):
                server.save_line(path.name, "0/lines/0", "古い版", **args)
            self.assertEqual(path.read_bytes(), expected.encode())

    def test_refuse_malformed_path_and_interrupted_write(self):
        raw = b'{"dialogues":[{"lines":[{"text":"old"},{"type":"choice","text":""}]}]}'
        with tempfile.TemporaryDirectory() as tmp, patch.object(server, "DIALOGUE_DIR", Path(tmp)):
            path = Path(tmp) / "fixture.json"
            path.write_bytes(raw)
            for key in ("0/lines/-1", "0/lines/1", "0/lines/00", "0/other/0", "0/lines/0/x"):
                with self.assertRaises(ValueError):
                    server.save_line(path.name, key, "new", version=server.data.version(raw), original="old")
            with self.assertRaises(ValueError):
                server.load_lines("../fixture.json")
            with patch.object(server.data.os, "replace", side_effect=OSError("full")), self.assertRaises(OSError):
                server.save_line(path.name, "0/lines/0", "new", version=server.data.version(raw), original="old")
            self.assertEqual(path.read_bytes(), raw)
            self.assertEqual(list(Path(tmp).iterdir()), [path])

    def test_review_snapshot_cannot_save_a_moved_or_different_row(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(server, "ROOT", Path(tmp)), patch.object(
                server, "DIALOGUE_DIR", Path(tmp)), patch.object(server, "git_status", return_value={
                    "branch": "test", "head": "head", "changed": [], "staged": []}):
            file = Path(tmp) / "scene.json"
            raw = {"dialogues": [{"dialogue_id": "sample", "lines": [
                {"text": "前。"}, {"text": "同じ。"}, {"type": "condition"}, {"text": "後。"}],
                "branches": {"path": [{"text": "同じ。"}, {"text": "分岐。"}]}}]}
            file.write_text(json.dumps(raw))
            work = server.Workspace()
            query = {"file": file.name, "rule": "punctuation"}
            result = work.review.extract(query, [file.name])
            rows = result["rows"]
            self.assertFalse(rows[1]["after"])
            self.assertFalse(rows[3]["before"])
            item = {"file": file.name, "path": rows[3]["path"], "version": rows[3]["version"],
                    "original": "同じ。", "text": "変更", "review": {"index": 1, "token": result["token"]}}
            with self.assertRaises(ValueError):
                work.save(item)
            work.review.mark(dict(item["review"], state="保留", previous="未確認"))
            item["review"]["index"] = 3
            work.save(item)
            page = work.review.page(result["token"], 0)
            self.assertEqual(page["total"], 5)
            self.assertEqual([r["state"] for r in page["rows"]], ["未確認", "保留", "未確認", "修正済み", "未確認"])
            self.assertEqual(page["rows"][4]["before"][0]["text"], "変更")
            resumed = server.Workspace().review.extract(query, [file.name])
            self.assertEqual(resumed["total"], 4)
            self.assertEqual(resumed["rows"][1]["state"], "保留")
            raw["dialogues"][0]["lines"].insert(0, {"text": "差し込み。"})
            file.write_text(json.dumps(raw))
            moved = file.read_bytes()
            with self.assertRaises(server.data.Conflict):
                work.save(item)
            self.assertEqual(file.read_bytes(), moved)
            fresh = work.review.extract(query, [file.name])
            self.assertEqual(fresh["rows"][2]["state"], "要再確認")

    def test_ledger_separates_decision_draft_and_file_write(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(server, "DIALOGUE_DIR", Path(tmp)), patch.object(
                server, "git_status", return_value={"branch": "test", "head": "head", "changed": [], "staged": []}):
            file = Path(tmp) / "test.json"
            raw = {"dialogues": [{"dialogue_id": "scene", "lines": [
                {"text": "前"}, {"speaker": "yoru", "text": "本文"}, {"text": "後"}]}]}
            orig = json.dumps(raw, ensure_ascii=False)
            file.write_text(orig, encoding="utf-8")
            work = server.Workspace()
            work.review.db = Path(tmp) / "test.sqlite3"
            ledger = work.ledger
            record = {"id": "test", "theme": "説明過多", "file": "data/dialogue/test.json", "scene": "scene",
                      "speaker": "針間ヨル", "prev": "前", "original": "本文", "next": "後",
                      "reason": "理由", "proposal": "案", "revision": "test"}
            entries = [record, dict(record, theme="別件"), dict(record, theme="文脈違い", prev="別の行")]
            payload = {"source": json.dumps({"format": "suien-dialogue-review", "version": 1, "entries": entries})}
            plan = ledger.preview(payload)
            self.assertEqual(plan["counts"]["一致"], 2)
            self.assertFalse(ledger.entries)
            ledger.apply(plan)
            page = ledger.extract({})
            token = page["token"]
            request = {"token": token, "index": 0, "ledger": True}
            ledger.decide(dict(request, decision="採用", reason="採用理由"))
            self.assertEqual(file.read_text(encoding="utf-8"), orig)
            row = page["rows"][0]
            save = {"file": file.name, "path": row["path"], "original": "本文", "text": "案",
                    "version": row["version"], "review": request}
            with self.assertRaises(server.data.Conflict):
                work.save(dict(save, review=dict(request, index=2)))
            self.assertFalse(work.changes)
            work.save(save)
            self.assertEqual(file.read_text(encoding="utf-8"), orig.replace("本文", "案"))
            self.assertEqual([r["state"] for r in ledger.page(token, 0)["rows"]],
                             ["修正済み", "要再確認", "要再確認"])
            previous = ledger.export()
            plan = ledger.preview(payload)
            self.assertEqual(plan["counts"]["競合"], 1)
            with self.assertRaises(ValueError):
                ledger.apply(plan)
            self.assertEqual(server.Ledger(work.review).export(), previous)

    def test_revisit_never_applies_an_old_decision_or_writes_the_dialogue(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(server, "DIALOGUE_DIR", Path(tmp)), patch.object(
                server, "git_status", return_value={"branch": "test", "head": "head", "changed": [], "staged": []}):
            file = Path(tmp) / "test.json"
            doc = {"dialogues": [{"dialogue_id": "scene", "lines": [
                {"text": "前"}, {"speaker": "yoru", "text": "曲を 渡す"}, {"text": "後"}]}]}
            raw = json.dumps(doc, ensure_ascii=False)
            file.write_text(raw, encoding="utf-8")
            work = server.Workspace()
            work.review.db = Path(tmp) / "marks.sqlite3"
            ledger = work.ledger
            record = {"id": "old", "theme": "口調", "file": "data/dialogue/test.json", "scene": "scene",
                      "speaker": "yoru", "prev": "前。", "original": "曲を、渡す。", "next": "後。",
                      "reason": "理由", "proposal": "案", "decision": "採用", "revision": "old"}
            payload = {"source": json.dumps({"format": "suien-dialogue-review", "version": 1, "entries": [record]})}
            plan = ledger.preview(payload)
            self.assertEqual(plan["comparable"], 1)
            ledger.apply(plan)
            page = ledger.extract({"ledgerState": "区切り差"})
            row = page["rows"][0]
            self.assertFalse(row["editable"])
            request = {"token": page["token"], "index": 0, "hint": row["currentHint"]}
            with self.assertRaises(server.data.Conflict):
                ledger.revisit(dict(request, hint=dict(request["hint"], original="別の台詞")))
            ledger.revisit(request)
            self.assertEqual(file.read_text(encoding="utf-8"), raw)
            saved = server.Ledger(work.review).export()["entries"]
            self.assertEqual([(r["decision"], r["original"]) for r in saved],
                             [("採用", "曲を、渡す。"), ("未選択", "曲を 渡す")])
            cover = {"file": file.name, "scene": "scene", "theme": "口調", "version": row["currentHint"]["revision"]}
            ledger.cover(cover)
            file.write_text(raw.replace("曲を 渡す", "曲を、渡す"), encoding="utf-8")
            self.assertEqual(ledger.recheck(cover)["counts"]["区切り差"], 1)
            with self.assertRaises(server.data.Conflict):
                ledger.cover(cover)
            file.write_text(raw.replace("曲を 渡す", "曲を変える"), encoding="utf-8")
            self.assertEqual(ledger.recheck(cover)["counts"]["変更あり"], 1)
            self.assertEqual(ledger.extract({"ledgerState": "区切り差"})["total"], 0)

    def test_commit_never_takes_another_change(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(server, "ROOT", Path(tmp)):
            directory = Path(tmp) / "data/dialogue"
            directory.mkdir(parents=True)
            file = directory / "scene.json"
            file.write_text('{"dialogues":[{"lines":[{"text":"old"}]}]}', encoding="utf-8")

            def local(*args):
                return subprocess.check_output(["git", *args], cwd=tmp, text=True)

            local("init", "-q", "-b", "editor-test")
            local("config", "user.name", "Editor Test")
            local("config", "user.email", "editor@example.invalid")
            local("config", "commit.gpgsign", "false")
            local("add", "data")
            local("commit", "-qm", "base")
            with patch.object(server, "DIALOGUE_DIR", directory), patch.object(
                    server, "do_validate", return_value=(True, "OK")):
                work = server.Workspace()
                item = {"file": file.name, "path": "0/lines/0", "version": server.data.version(file.read_bytes()),
                        "original": "old", "text": "new"}
                item["version"] = work.save(item)["version"]
                snap = work.status()["snapshot"]
                self.assertTrue(work.validate(False)["ok"])
                work.save(dict(item, original="new", text="latest"))
                self.assertEqual(work.status()["checks"]["dialogue"], "再検査が必要")
                with patch.object(server, "do_validate", return_value=(False, "failed")):
                    self.assertFalse(work.commit("failed check", False, work.status()["snapshot"])[0])
                self.assertEqual(work.status()["changes"][0]["before"], "old")
                self.assertFalse(work.commit("outdated", False, snap)[0])
                snap = work.status()["snapshot"]
                (Path(tmp) / "other").write_text("another change")
                local("add", "other")
                self.assertFalse(work.commit("mixed", False, snap)[0])
                self.assertEqual(local("diff", "--cached", "--name-only"), "other\n")
                local("restore", "--staged", "other")
                self.assertTrue(work.commit("only mine", False, snap)[0])
                self.assertEqual(local("diff", "--name-only", "HEAD^", "HEAD"), "data/dialogue/scene.json\n")
                self.assertEqual(work.status()["changes"], [])

    def test_preview_allowlist_is_present_and_confined(self):
        self.assertNotIn("/AGENTS.md", server.PREVIEW_FILES)
        self.assertNotIn("/remake/../AGENTS.md", server.PREVIEW_FILES)
        for route, relative in server.PREVIEW_FILES.items():
            with self.subTest(route=route):
                self.assertTrue((server.ROOT / relative).is_file())
                self.assertTrue((server.ROOT / relative).resolve().is_relative_to(server.ROOT))
        for kind in ("text", "inner", "layout"):
            self.assertIn(f"/remake/js/vn/{kind}.js", server.PREVIEW_FILES)


if __name__ == "__main__":
    unittest.main()
