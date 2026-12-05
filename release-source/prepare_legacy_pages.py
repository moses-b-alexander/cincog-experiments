"""Build the old Pages address with redirects and the original downloadable evidence."""

import hashlib
import json
import shutil
import sys
from html import escape
from pathlib import Path


PORTFOLIO = "https://moses-b-alexander.github.io/projects/cincog/"
MISSING_LETTERS = PORTFOLIO + "missing-letters-probabilities/"
BENCH = MISSING_LETTERS + "probability-bench.html"
ATLAS = MISSING_LETTERS + "checkpoint-atlas.html"
DESTINATIONS = {
    "index.html": PORTFOLIO,
    "archive.html": MISSING_LETTERS + "index.html",
    "pilot/index.html": MISSING_LETTERS + "index.html",
    "methods.html": MISSING_LETTERS + "methods.html",
    "word-graphs.html": MISSING_LETTERS + "word-graphs.html",
    "missing-letters/index.html": MISSING_LETTERS + "index.html",
    "missing-letters/cases.html": BENCH,
    "missing-letters/methods.html": MISSING_LETTERS + "methods.html",
    "missing-letters/word-graphs.html": MISSING_LETTERS + "word-graphs.html",
}


def prepare(source: Path, output: Path) -> None:
    shutil.copytree(source, output)
    for page in output.rglob("*.html"):
        relative = page.relative_to(output).as_posix()
        destination = escape(DESTINATIONS[relative], quote=True)
        carry_hash = relative not in {"archive.html", "methods.html", "pilot/index.html"}
        suffix = "location.search + location.hash" if carry_hash else "location.search"
        forward = f"location.replace(document.querySelector('link[rel=canonical]').href + {suffix});"
        fallback = f'<a href="{destination}">Continue to the project</a>'
        refresh = f'<noscript><meta http-equiv="refresh" content="0;url={destination}"></noscript>'
        if relative == "missing-letters/cases.html":
            forward = f"""const hash = location.hash;
    const atlas = /^#(?:atlas(?:$|-)|a2-)/.test(hash);
    const target = atlas ? "{ATLAS}" : "{BENCH}";
    const section = hash === "#atlas" || hash === "#bench" ? "" : hash;
    location.replace(target + location.search + section);"""
            fallback = f'<a href="{BENCH}">Probability bench</a> · <a href="{ATLAS}">Checkpoint atlas</a>'
            refresh = ""
        page.write_text(f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Missing Letters Probabilities</title>
  <link rel="canonical" href="{destination}">
  <script>{forward}</script>
  {refresh}
  <link rel="stylesheet" href="/assets/portfolio/footer.css">
</head>
<body>
  <main><p>{fallback}</p></main>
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
