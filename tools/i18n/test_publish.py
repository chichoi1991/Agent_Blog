from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import shutil
import subprocess
import unittest

import publish


class Publication(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        for folder in ("_data", "_chapters", "_chapters_en", "en"):
            (self.root / folder).mkdir()
        for name in ("navigation.yml", "i18n.yml"):
            shutil.copy(publish.ROOT / "_data" / name, self.root / "_data")
        (self.root / "_data/classification.yml").write_text("posts: {}\nseries: {}\n")
        for name in ("workshops.html", "column.html", "catblog.html"):
            for prefix in ("", "en"):
                shutil.copy(publish.ROOT / prefix / name, self.root / prefix)
        self.source = self.root / "source.md"
        self.source.write_text("## 도입\n\nCopilot Studio와 MCP 사용\n\n```js\nx()\n```\n\n"
                               "[문서](https://example.org)\n\n![그림](test.png)\n", encoding="utf8")
        (self.root / "test.png").write_bytes(b"fixture")
        self.args = SimpleNamespace(id="sample", source=self.source, title="제목", description="설명",
                                    topics=["column"], products=[], tags=[], date="2026-12-01", release_url=None)
        self.stage = self.root / "_local-notes/sample"
        self.target = self.root / "_chapters_en/sample.md"

    def translate(self):
        publish.prepare(self.root, self.args)
        meta, body = publish.read(self.stage / "ko.md")
        meta.update(lang="en", title="Title", short_title="Title", description="Description")
        body = body.replace("도입", "Intro").replace("와 MCP 사용", " and MCP").replace("문서", "Docs").replace("그림", "Figure")
        (self.stage / "en.md").write_bytes(publish.encode(meta, body))

    def test_preserves_manual_translation_and_detects_changes(self):
        self.translate()
        publish.apply(self.root, "sample")
        self.assertIn("/assets/articles/sample/", self.target.read_text(encoding="utf8"))
        self.assertEqual(len(list((self.root / "assets/articles/sample").iterdir())), 1)
        publish.prepare(self.root, self.args)  # unchanged: existing draft is not touched
        ko = self.root / "_chapters/sample.md"
        ko.write_bytes(ko.read_bytes() + b"edit\n")
        with self.assertRaisesRegex(ValueError, "source changed"):
            publish.check(self.root)
        edited = self.target.read_bytes() + b"manual edit\n"
        self.target.write_bytes(edited)
        with self.assertRaisesRegex(ValueError, "protected"):
            publish.apply(self.root, "sample")
        self.assertEqual(self.target.read_bytes(), edited)

    def test_translation_failure_and_late_validation_restore_pair(self):
        self.translate()
        publish.apply(self.root, "sample")
        previous = self.target.read_bytes()
        draft = self.stage / "en.md"
        for old, new in [(b"x()", b"y()"), (b"MCP", b"MPC"), (b"example.org", b"example.com")]:
            draft.write_bytes(previous.replace(old, new))
            with self.assertRaises(ValueError):
                publish.apply(self.root, "sample")
            self.assertEqual(self.target.read_bytes(), previous)
        draft.write_bytes(previous.replace(b"Title", b"New title"))
        (self.root / "_data/classification.yml").write_text("posts: {missing: {}}\nseries: {}")
        with self.assertRaisesRegex(ValueError, "classification"):
            publish.apply(self.root, "sample")
        self.assertEqual(self.target.read_bytes(), previous)

    def test_auto_sources_cannot_be_columns(self):
        with self.assertRaisesRegex(ValueError, "Only original"):
            publish.classification({"category": "catblog", "topics": ["column"]}, publish.navigation(self.root))
        with self.assertRaisesRegex(ValueError, "CAT is reserved"):
            publish.classification({"category": "article", "topics": ["catblog"]}, publish.navigation(self.root))

    @unittest.skipUnless(shutil.which("pandoc"), "Pandoc required for local Word import")
    def test_docx(self):
        docx = self.root / "draft.docx"
        subprocess.run(["pandoc", self.source.name, "-o", str(docx)], cwd=self.root, check=True)
        images = {}
        body = publish.import_body(docx, "sample", images)
        self.assertIn("Copilot Studio", body)
        self.assertIn("/assets/articles/sample/", body)
        self.assertEqual(len(images), 1)
