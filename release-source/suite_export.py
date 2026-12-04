"""Check and embed the curated, self-contained Missing Letters export."""

from collections import Counter
from hashlib import sha256
from html import escape
from io import BytesIO
import json
import math
from pathlib import PurePosixPath
import re
from zipfile import ZipFile

PUBLIC_FILES = ("results.json", "coverage.json", "morning.md", "redo.json", "records.zip", "checksums.json")
STUDIES = {
    1: ("Six-letter deletion", 752),
    2: ("Eight-letter halves", 423),
    3: ("Eight-letter alternating", 564),
}


def require(test, message):
    if not test:
        raise ValueError(message)


def safe_text(data, name):
    # Native wire JSON and ordinary relative evidence paths are public inputs.
    # Reject local-account paths, obvious credential values, and filesystem URLs.
    text = data.decode("utf8")
    require(
        not re.search(
            r"(?:[A-Za-z]:[\\/]+(?:Users|Windows|Program Files)|/(?:home|Users)/[^/ ]+|file://|Bearer\s+[\w.\-]{16,}|gh[pousr]_[A-Za-z\d]{20,}|github_pat_[A-Za-z\d_]{20,})",
            text,
            re.I,
        ),
        f"Private path or credential in {name}",
    )
    return text


def check_zip(data):
    with ZipFile(BytesIO(data)) as z:
        require(
            bool(z.namelist()) and len(set(z.namelist())) == len(z.namelist()),
            "Empty or ambiguous replay ZIP",
        )
        for info in z.infolist():
            name = info.filename
            p = PurePosixPath(name)
            require(
                not p.is_absolute() and ".." not in p.parts and "\\" not in name and ":" not in name,
                "Unsafe archive path",
            )
            if not info.is_dir():
                safe_text(z.read(info), name)


def validate(root, roster):
    require(all((root / name).is_file() for name in PUBLIC_FILES), "Incomplete Missing Letters export")
    assets = {name: (root / name).read_bytes() for name in PUBLIC_FILES}
    sums = json.loads(safe_text(assets["checksums.json"], "checksums.json"))
    require(
        sums["schema_version"] == 1 and set(sums["files"]) == set(PUBLIC_FILES) - {"checksums.json"},
        "Unexpected public checksum inventory",
    )
    for name, expected in sums["files"].items():
        require(sha256(assets[name]).hexdigest() == expected, "File checksum mismatch: " + name)
    result, coverage = [
        json.loads(safe_text(assets[name], name)) for name in ("results.json", "coverage.json")
    ]
    safe_text(assets["morning.md"], "morning.md")
    safe_text(assets["redo.json"], "redo.json")
    check_zip(assets["records.zip"])
    require(
        result["schema_version"] == coverage["schema_version"] == 1
        and result["run_id"] == coverage["run_id"],
        "Inconsistent export identity",
    )
    by_digest = {item["manifest_sha256"]: item["tag"] for item in roster["checkpoints"]}
    require(len(by_digest) == 47, "Incomplete model allowlist")
    rows = result["outcomes"]
    require(len({row["row"] for row in rows}) == len(rows), "Duplicate logical rows")
    by_study = Counter(row["study"] for row in rows)
    require(by_study == {k: n for k, (_, n) in STUDIES.items()}, "Incomplete or changed schedule")
    pairs = result["contrasts"]
    ids = set(row["row"] for row in rows)
    require(
        all(c["left_row"] in ids and c["right_row"] in ids for c in pairs),
        "Contrast references an unknown row",
    )
    menus = result["menus"]
    require(
        set(menus) == {"six32", "parity_default"}
        and len(set(menus["six32"])) == len(menus["six32"]) == 32
        and len(set(menus["parity_default"])) == len(menus["parity_default"]) == 64,
        "Unexpected registered menus",
    )
    for row in rows:
        require(
            by_digest.get(row["canonical_sha256"]) == row["checkpoint"],
            "Row uses an unregistered checkpoint",
        )
        menu = menus[row["bank"]]
        require(
            row["target"] in menu and row["status"] and row["disclosure"] in ("hidden", "shown"),
            "Incomplete registered row",
        )
        ps = row["probabilities"]
        if ps is None:
            require(
                row["guess"] is None
                and row["correct"] is None
                and row["compatible_mass"] is None
                and row["target_probability"] is None,
                "Missing response contributes metrics",
            )
            continue
        require(
            len(ps) == len(menu)
            and all(type(p) in (float, int) and 0 <= p <= 1 for p in ps)
            and abs(math.fsum(ps) - 1) <= 1e-6,
            "Incomplete native vector",
        )
        require(
            ps[menu.index(row["target"])] == row["target_probability"]
            and row["guess"] in menu
            and ps[menu.index(row["guess"])] == max(ps),
            "Native score or choice mismatch",
        )
    for study in coverage["studies"]:
        members = [r for r in rows if r["study"] == study["study"]]
        require(
            len(members) == study["planned"]
            and sum(r["probabilities"] is not None for r in members) == study["admitted"],
            "Coverage omits scheduled outcomes",
        )
    require({s["study"] for s in coverage["studies"]} == set(STUDIES), "Missing study coverage")
    return result, coverage, assets


def full_panel_readout(result, coverage):
    if result["run_id"] != "full-47-native" or coverage["overall"]["pending"]:
        return ""
    rows = result["outcomes"]
    indexed = {row["row"]: row for row in rows}
    pairs = [
        (indexed[c["left_row"]], indexed[c["right_row"]])
        for c in result["contrasts"]
        if c["contrast"] == "shown_minus_hidden" and c["complete"]
    ]
    shown = sum(left["correct"] for left, right in pairs)
    hidden = sum(right["correct"] for left, right in pairs)
    gained = sum(left["correct"] and not right["correct"] for left, right in pairs)
    lost = sum(right["correct"] and not left["correct"] for left, right in pairs)

    def exact(study, target, rule):
        selected = [
            r
            for r in rows
            if r["study"] == study
            and r["target"] == target
            and r["rule"] == rule
            and r["probabilities"] is not None
        ]
        return f'{sum(r["correct"] for r in selected)} of {len(selected)}'

    lines = [
        f"<li><b>Six letters.</b> Across {len(pairs)} matched checkpoint–word cases, C recovered the target "
        f"{hidden} times with the deletion rule hidden and {shown} times with it shown. "
        f"Disclosure changed {gained} incorrect answers to correct ones and {lost} correct answers to incorrect ones.</li>",
        f'<li><b>Eight-letter halves.</b> For BRUSHING, {exact(2,"brushing","first")} checkpoints chose the target '
        f'from BRUS, compared with {exact(2,"brushing","last")} from HING. For PROMPTED, '
        f'{exact(2,"prompted","first")} chose the target from PROM and {exact(2,"prompted","last")} from PTED.</li>',
    ]
    lines.append(
        "<li><b>Alternating letters.</b> Keeping positions 2, 4, 6 and 8 leaves ANNS from EARNINGS. "
        "Only EARNINGS fits that clue and rule in the 64-word menu. "
        f'{exact(3,"earnings","even")} checkpoints chose EARNINGS from ANNS, compared with '
        f'{exact(3,"earnings","whole")} when they saw the whole word.</li>'
    )
    return (
        '<section class="suite-readout" aria-labelledby="suite-full-title"><h3 id="suite-full-title">'
        "Full roster · selected targets</h3><p>These counts use the full roster. "
        "The filters below apply to the decision table and its paired comparisons.</p><ul>"
        + "".join(lines)
        + "</ul></section>"
    )


def render(assets, site, result, coverage):
    dest = site / "suite"
    dest.mkdir(exist_ok=True)
    for name in PUBLIC_FILES:
        (dest / name).write_bytes(assets[name])
    # Keep file:// inspection available. Load this script only near the results section.
    view = {
        "results": {
            key: result[key] for key in ("run_id", "menus", "outcomes", "contrasts", "diagnostics")
        },
        "coverage": {key: coverage[key] for key in ("run_id", "failures")},
    }
    view["coverage"]["attempts"] = [
        {key: a[key] for key in ("source_row", "attempt", "issued")} for a in coverage["attempts"]
    ]
    (dest / "observations.js").write_text(
        "window.C4_OBSERVATIONS="
        + json.dumps(view, ensure_ascii=True, separators=(",", ":"), allow_nan=False).replace(
            "<", "\\u003c"
        )
        + ";\n",
        encoding="utf8",
        newline="\n",
    )
    fields = (
        "planned",
        "admitted",
        "issued",
        "retries",
        "reused",
        "failed",
        "unknown",
        "blocked",
        "pending",
    )
    labels = (
        "Scheduled rows",
        "Admitted rows",
        "Requests issued",
        "Retry requests",
        "Rows reusing receipts",
        "Failed rows",
        "Unknown rows",
        "Blocked rows",
        "Pending rows",
    )
    parts = [
        '<div class="table-scroll"><table><caption>Suite coverage · '
        + escape(str(result["run_id"]))
        + '</caption><thead><tr><th scope="col">Study</th>'
    ]
    parts.extend('<th scope="col">' + label + "</th>" for label in labels)
    parts.append("</tr></thead><tbody>")
    for s in sorted(coverage["studies"], key=lambda s: s["study"]):
        parts.append('<tr><th scope="row">' + STUDIES[s["study"]][0] + "</th>")
        parts.extend("<td>" + format(s[k], ",") + "</td>" for k in fields)
        parts.append("</tr>")
    parts.append('</tbody><tfoot><tr><th scope="row">All three studies</th>')
    parts.extend("<td>" + format(coverage["overall"][k], ",") + "</td>" for k in fields)
    parts.append("</tr></tfoot></table></div>")
    archive = site / "archive.html"
    archive_html = archive.read_text(encoding="utf8")
    require(archive_html.count("<!--suite-full-panel-->") == 1, "Full-panel placement missing")
    archive.write_text(
        archive_html.replace("<!--suite-full-panel-->", full_panel_readout(result, coverage)),
        encoding="utf8",
        newline="\n",
    )
    f = site / "methods.html"
    html = f.read_text(encoding="utf8")
    require(html.count("<!--suite-coverage-->") == 1, "Coverage placement missing")
    f.write_text(html.replace("<!--suite-coverage-->", "".join(parts)), encoding="utf8", newline="\n")
