"""Local authoring only. Copilot translates a staged draft; this tool never calls a model."""
import argparse
import hashlib
import json
import re
import subprocess
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote

import yaml

ROOT = Path(__file__).resolve().parents[2]
ID = re.compile(r"[a-z][a-z0-9-]*")
CODE = re.compile(r"^ {0,3}(`{3,}|~{3,})[^\n]*\n.*?^ {0,3}\1[ \t]*$|(`+)[^\n]*?\2", re.M | re.S)
IMAGE = re.compile(r'!\[([^\]\n]*)\]\(([^)\n]+)\)')
LINK = re.compile(r"""\]\(((?:[^()\n]|\([^()\n]*\))+)\)|(?:href|src)=["']([^"']+)|^\[[^\]]+\]:\s*(\S+)|<(https?://[^>]+)>""", re.M)
INTERNAL = re.compile(r"""{%\s*include content-url.html key=["']([^"']+)["']\s*%}""")
RELEASE = re.compile(r"https://github\.com/[\w.-]+/[\w.-]+/releases/(?:download|tag|latest/download)/[^\s<>\"']+")
IMAGE_TYPES = {".png", ".jpg", ".jpeg", ".gif", ".webp"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(path):
    text = path.read_text(encoding="utf-8-sig")
    match = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    require(match, f"Invalid front matter: {path}")
    return yaml.safe_load(match[1]), match[2]


def encode(meta, body):
    # Flat JSON values are also YAML and keep arrays on one line for check-parity.mjs.
    header = "".join(f"{k}: {json.dumps(v, ensure_ascii=False, default=str)}\n" for k, v in meta.items())
    return f"---\n{header}---\n{body.rstrip()}\n".encode()


def fingerprint(meta, body):
    fields = {k: v for k, v in sorted(meta.items()) if k != "translation_hash"}
    return digest(encode(fields, body))


def collection(root, folder):
    docs = {}
    for path in (root / folder).glob("*.md"):
        meta, body = read(path)
        key = meta.get("content_id", meta.get("slug", path.stem))
        require(isinstance(key, str) and key and key not in docs, f"Invalid or duplicate ID: {path}")
        docs[key] = path, meta, body
    return docs


def navigation(root):
    nav = yaml.safe_load((root / "_data/navigation.yml").read_text(encoding="utf8"))
    seen = set()
    for axis in ("topics", "products"):
        for item in nav[axis]:
            key = item["id"]
            require(ID.fullmatch(key) and key not in seen, f"Duplicate or invalid navigation ID: {key}")
            seen.add(key)
            require(item["icon"] and isinstance(item["hidden"], bool), f"Missing icon/visibility: {key}")
            for lang in ("ko", "en"):
                require(item[lang]["name"] and item[lang]["description"], f"Missing {lang}: {key}")
                if item.get("target"):
                    pages = root / ("en" if lang == "en" else ".")
                    require(any(read(f)[0].get("content_id") == item["target"] for f in pages.glob("*.html")),
                            f"Missing target: {key} ({lang})")
    return nav


def classification(meta, nav):
    for axis in ("topics", "products"):
        values = meta.get(axis, [])
        valid = {item["id"] for item in nav[axis]}
        require(isinstance(values, list) and set(values) <= valid and len(set(values)) == len(values),
                f"Invalid {axis}: {values}")
    if "column" in meta.get("topics", []):
        require(meta.get("category") == "article" and meta.get("author") == "chichoi"
                and meta.get("origin") == "author" and not meta.get("source_url") and not meta.get("source_blog")
                and "workshop" not in meta["topics"], "Only original chichoi articles can be columns")
    if meta.get("category") == "article":
        require("catblog" not in meta.get("topics", []), "CAT is reserved for the CAT publishing pipeline")
    if "release_url" in meta:
        require(RELEASE.fullmatch(meta["release_url"]), "Expected a GitHub Releases link")


def verify_translation(ko, en, nav):
    km, kb = ko
    em, eb = en
    for key in ("title", "short_title", "description"):
        require(km.get(key) and em.get(key) and not re.search("[가-힣]", em[key]), f"Translate {key}")
    require(eb.strip() and kb.strip() != eb.strip(), "Missing English translation")
    localized = {"title", "short_title", "description", "lang", "translation_mode", "source_hash", "translation_hash"}
    require({k: v for k, v in km.items() if k not in localized} ==
            {k: v for k, v in em.items() if k not in localized}, "Shared metadata changed")
    require(km["lang"] == "ko" and em["lang"] == "en", "Language mismatch")
    require([m[0] for m in CODE.finditer(kb)] == [m[0] for m in CODE.finditer(eb)], "Code changed")
    require(LINK.findall(kb) == LINK.findall(eb) and INTERNAL.findall(kb) == INTERNAL.findall(eb), "Links changed")
    for item in nav["products"]:
        term = item["en"]["name"]
        if term in kb:
            require(term in eb, f"Missing product name: {term}")
    for term in ("MCP", "API", "CLI", "SDK", "OAuth", "Work IQ"):
        if re.search(rf"(?<![a-zA-Z]){term}(?![a-zA-Z])", kb):
            require(term in eb, f"Missing term: {term}")


def check(root):
    nav = navigation(root)
    ui = yaml.safe_load((root / "_data/i18n.yml").read_text(encoding="utf8"))
    def keys(obj):
        return {k: keys(v) if isinstance(v, dict) else bool(v) for k, v in obj.items()}
    require(keys(ui["ko"]) == keys(ui["en"]), "UI translation keys differ")
    ko, en = collection(root, "_chapters"), collection(root, "_chapters_en")
    ids = ko.keys() | en.keys()
    rules = yaml.safe_load((root / "_data/classification.yml").read_text(encoding="utf8"))
    for group in rules.values():
        for meta in group.values():
            classification(meta, nav)
    require(rules["posts"].keys() <= ids, "Unknown classification ID")
    require(rules["series"].keys() <= {m.get("parent") for _, m, _ in ko.values()}, "Unknown series ID")
    for docs in (ko, en):
        for path, meta, body in docs.values():
            classification(meta, nav)
            if meta.get("category") == "article":
                require(meta.get("topics"), f"{path.name}: missing topics")
                for _, url in IMAGE.findall(CODE.sub("", body)):
                    ref = re.fullmatch(r"\{\{ '/(assets/[^']+)' \| relative_url \}\}", url)
                    require(ref and (root / ref[1]).resolve().is_relative_to((root / "assets").resolve())
                            and (root / ref[1]).is_file(), f"{path.name}: missing local image {url}")
            for target in INTERNAL.findall(body):
                require(target in ids, f"{path.name}: unknown content_id {target}")
    for key, (_, em, eb) in en.items():
        if em.get("translation_mode") != "copilot":
            continue
        require(key in ko, f"{key}: missing source")
        _, km, kb = ko[key]
        require(em.get("source_hash") == fingerprint(km, kb), f"{key}: source changed; retranslate")
        require(em.get("translation_hash") == fingerprint(em, eb), f"{key}: edited translation; mark manual")
        verify_translation((km, kb), (em, eb), nav)
    for key, (_, km, _) in ko.items():
        if km.get("category") == "article" and km.get("origin") == "author":
            require(key in en, f"{key}: missing English edition")
    print(f"OK: {len(ids)} IDs, {len(ko)} KO, {len(en)} EN")


def import_body(source, key, images):
    with TemporaryDirectory() as temp:
        folder = source.parent
        if source.suffix.lower() == ".docx":
            folder = Path(temp).resolve()
            body = subprocess.run(["pandoc", str(source), "--from=docx", "--to=gfm-raw_html",
                                   "--extract-media=.", "--wrap=none"], cwd=folder, check=True,
                                  stdout=subprocess.PIPE).stdout.decode("utf8").replace("\r\n", "\n")
        else:
            require(source.suffix.lower() == ".md", "Expected .md or .docx")
            body = source.read_text(encoding="utf-8-sig")
            if body.startswith("---\n"):
                _, body = read(source)

        def image(match):
            alt, url = match.groups()
            if url.startswith("{{ '/assets/") and url.endswith("' | relative_url }}"):
                return match[0]
            file = (folder / unquote(url.strip("<>"))).resolve()
            require(file.is_relative_to(folder) and file.suffix.lower() in IMAGE_TYPES, f"Unsupported local image: {url}")
            data = file.read_bytes()
            name = digest(data)[:24] + file.suffix.lower()
            images[name] = data
            return f"![{alt}]({{{{ '/assets/articles/{key}/{name}' | relative_url }}}})"

        pieces, pos = [], 0
        for code in CODE.finditer(body):
            pieces.extend([IMAGE.sub(image, body[pos:code.start()]), code[0]])
            pos = code.end()
        pieces.append(IMAGE.sub(image, body[pos:]))
        body = "".join(pieces)
        require(not re.search(r"(?i)<img\b|!\[[^\]]*\]\[", CODE.sub("", body)), "Use inline local Markdown images")
        return body


def prepare(root, args):
    key = args.id
    require(ID.fullmatch(key), "Expected a lowercase kebab-case ID")
    meta = dict(layout="chapter", lang="ko", content_id=key, category="article", origin="author",
                author="chichoi", title=args.title, short_title=args.title, description=args.description,
                topics=args.topics, products=args.products, tags=args.tags,
                date=args.date, order=int(args.date.replace("-", "")))
    if args.release_url:
        meta["release_url"] = args.release_url
    classification(meta, navigation(root))
    images = {}
    body = import_body(args.source.resolve(), key, images)
    require(body.strip(), "Empty source")
    current = collection(root, "_chapters_en").get(key)
    if current:
        path, old, text = current
        require(old.get("translation_mode") == "copilot" and old.get("translation_hash") == fingerprint(old, text),
                f"Manual translation protected: {path}")
        if fingerprint(meta, body) == old.get("source_hash"):
            print(f"{key}: unchanged")
            return
    stage = root / "_local-notes" / key
    stage.mkdir(parents=True, exist_ok=False)
    (stage / "ko.md").write_bytes(encode(meta, body))
    (stage / "images").mkdir()
    for name, data in images.items():
        (stage / "images" / name).write_bytes(data)
    print(stage, fingerprint(meta, body))


def apply(root, key):
    require(ID.fullmatch(key), "Invalid ID")
    stage = root / "_local-notes" / key
    km, kb = read(stage / "ko.md")
    em, eb = read(stage / "en.md")
    nav = navigation(root)
    require(km["content_id"] == key and km["category"] == "article" and km["origin"] == "author"
            and km["author"] == "chichoi" and km["topics"], "Not a staged author article")
    classification(km, nav)
    verify_translation((km, kb), (em, eb), nav)
    em.update(translation_mode="copilot", source_hash=fingerprint(km, kb))
    em["translation_hash"] = fingerprint(em, eb)
    changes = {}
    for folder, meta, body in [("_chapters", km, kb), ("_chapters_en", em, eb)]:
        current = collection(root, folder).get(key)
        path = root / folder / f"{key}.md"
        if current:
            path, old, text = current
            require(old.get("category") == "article" and old.get("origin") == "author"
                    and old.get("author") == "chichoi", f"Protected source: {path}")
            if folder == "_chapters_en":
                require(old.get("translation_mode") == "copilot"
                        and old.get("translation_hash") == fingerprint(old, text), f"Manual translation protected: {path}")
        else:
            require(not path.exists(), f"Filename already used: {path}")
        changes[path] = encode(meta, body)
    for image in (stage / "images").iterdir():
        data = image.read_bytes()
        require(image.suffix in IMAGE_TYPES and image.stem == digest(data)[:24], "Staged image changed")
        changes[root / "assets/articles" / key / image.name] = data
    previous = {}
    success = False
    try:
        for path, data in changes.items():
            path.parent.mkdir(parents=True, exist_ok=True)
            previous[path] = path.read_bytes() if path.exists() else None
            path.write_bytes(data)
        check(root)
        success = True
    finally:
        if not success:
            for path, data in previous.items():
                if data is None:
                    path.unlink(missing_ok=True)
                else:
                    path.write_bytes(data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="command", required=True)
    draft = commands.add_parser("prepare")
    draft.add_argument("source", type=Path)
    for flag in ("id", "title", "description"):
        draft.add_argument("--" + flag, required=True)
    draft.add_argument("--topics", nargs="+", required=True)
    draft.add_argument("--products", nargs="*", default=[])
    draft.add_argument("--tags", nargs="*", default=[])
    draft.add_argument("--date", type=lambda value: date.fromisoformat(value).isoformat(), default=date.today().isoformat())
    draft.add_argument("--release-url")
    commands.add_parser("apply").add_argument("id")
    commands.add_parser("check")
    args = parser.parse_args()
    if args.command == "prepare":
        prepare(ROOT, args)
    elif args.command == "apply":
        apply(ROOT, args.id)
    else:
        check(ROOT)
