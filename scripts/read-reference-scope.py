"""Read public detail-page descriptions for one inventory URL or local demo ID."""
import codecs
import json
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen


class Description(HTMLParser):
    def __init__(self):
        super().__init__()
        self.text = ""
        self.head_done = False

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "meta" and values.get("name", "").lower() == "description":
            self.text = values.get("content", "")

    def handle_endtag(self, tag):
        if tag == "head":
            self.head_done = True


def describe(url):
    request = Request(url, headers={"User-Agent": "Fieldwork catalog review"})
    with urlopen(request, timeout=20) as response:
        decoder = codecs.getincrementaldecoder(response.headers.get_content_charset() or "utf-8")(errors="replace")
        parser = Description()
        while not (parser.text or parser.head_done):
            data = response.read(8192)
            if not data:
                break
            parser.feed(decoder.decode(data))
        return parser.text or "(No public description on this page.)"


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python scripts/read-reference-scope.py <local-demo-id or inventory URL>")
    root = Path(__file__).resolve().parents[1]
    entries = json.loads((root / "docs/inventory.json").read_text())["entries"]
    term = sys.argv[1].removeprefix("#")
    matches = [row for row in entries if term in row["localIds"] or term == row["url"]]
    if not matches:
        sys.exit("No public reference is mapped to that URL or demo ID.")
    for row in matches:
        print(row["url"])
        print(describe(row["url"]))
