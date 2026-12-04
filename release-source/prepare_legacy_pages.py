"""Build the old Pages address with redirects and the original downloadable evidence."""

import hashlib
import json
import shutil
import sys
from html import escape
from pathlib import Path


PORTFOLIO = "https://moses-b-alexander.github.io/projects/cincog/"
RETIRED_PAGES = {
    "archive.html": "missing-letters/",
    "methods.html": "missing-letters/methods.html",
    "pilot/": "missing-letters/",
    "word-graphs.html": "missing-letters/word-graphs.html",
}


def prepare(source: Path, output: Path) -> None:
    shutil.copytree(source, output)
    for page in output.rglob("*.html"):
        relative = page.relative_to(output).as_posix()
        if page.name == "index.html":
            relative = relative.removesuffix("index.html")
        destination = escape(PORTFOLIO + RETIRED_PAGES.get(relative, relative), quote=True)
        suffix = "location.search" if relative in RETIRED_PAGES else "location.search + location.hash"
        page.write_text(f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Missing Letter Probabilities</title>
  <link rel="canonical" href="{destination}">
  <script>location.replace(document.querySelector('link[rel="canonical"]').href + {suffix});</script>
  <noscript><meta http-equiv="refresh" content="0;url={destination}"></noscript>
  <link rel="stylesheet" href="/assets/portfolio/footer.css">
</head>
<body>
  <main><p><a href="{destination}">Continue to the project</a></p></main>
  <footer class="portfolio-footer">© 2026 Moses B. Alexander</footer>
</body>
</html>
""", encoding="utf-8")

    manifest_path = output / "site-manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    for entry in manifest["files"]:
        data = (output / entry["path"]).read_bytes()
        entry.update(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    prepare(Path(sys.argv[1]), Path(sys.argv[2]))
