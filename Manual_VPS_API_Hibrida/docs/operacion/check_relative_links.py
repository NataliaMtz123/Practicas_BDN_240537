#!/usr/bin/env python3
"""Check local Markdown and HTML links under API/ without network access."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import re

ROOT = Path(__file__).resolve().parents[2]
MARKDOWN_LINK = re.compile(r"!?\[[^\]]*\]\((?:<([^>]+)>|([^\s)]+))[^)]*\)")


class HtmlLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        for name in ("href", "src"):
            if attrs.get(name):
                self.links.append(attrs[name])


def targets(path: Path):
    text = path.read_text(encoding="utf-8")
    if path.suffix.lower() == ".html":
        parser = HtmlLinks()
        parser.feed(text)
        return parser.links
    return [left or right for left, right in MARKDOWN_LINK.findall(text)]


broken = []
checked = 0
files = [ROOT / "README.md", *ROOT.joinpath("docs").rglob("*.md"), *ROOT.joinpath("docs").rglob("*.html")]
for source in files:
    for raw in targets(source):
        parsed = urlsplit(raw)
        if parsed.scheme or parsed.netloc or not parsed.path:
            continue
        target = (source.parent / unquote(parsed.path)).resolve()
        checked += 1
        if not target.exists():
            broken.append((source.relative_to(ROOT).as_posix(), raw))

print(f"Enlaces locales revisados: {checked}; rotos: {len(broken)}")
for source, target in broken:
    print(f"{source}: {target}")
raise SystemExit(1 if broken else 0)
