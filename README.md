# Cincog

The [Cincog home page](https://moses-b-alexander.github.io/projects/cincog/) introduces the project, the published Missing Letters experiment, and the planned software engineering and football hierarchy cases.

[Play Missing Letters](https://moses-b-alexander.github.io/projects/cincog/missing-letters/) opens the Kev pilot. The [probability bench](https://moses-b-alexander.github.io/projects/cincog/missing-letters/cases.html#bench) and [checkpoint atlas](https://moses-b-alexander.github.io/projects/cincog/missing-letters/cases.html#atlas) explore the December 1 panel. The [word graphs](https://moses-b-alexander.github.io/projects/cincog/missing-letters/word-graphs.html) let you explore which words share the same clue and which letters each rule retains. The [Experiment methods page](https://moses-b-alexander.github.io/projects/cincog/missing-letters/methods.html) describes the three registered studies, their metrics, and the approved checkpoints on the local machine.

The [Kev BASEBALL trial](site/archive/kev-known-halves.zip) contains its three disclosed-rule decisions and all 14 evidence files. The [five-model pilot](site/pilot/records.zip) and [Kev walkthrough replay kit](site/downloads/cincog-c4-reproduce.zip) are also available. The [roster](MODELS.md) gives measured GPU and host RAM allocations for all qualified models.

The [study results](site/suite/results.json) record native probabilities across checkpoints. The [offline replay](site/suite/records.zip), [coverage ledger](site/suite/coverage.json) and [checksums](site/suite/checksums.json) accompany the results. The active panel uses the November 29 D: model-store run. Its 47 checkpoints completed 752 deletion, 423 halves and 564 alternating conditions. See the [trial timings](site/timing/timings.md), [execution audit](site/execution/execution-audit.json) and [offline W&B summaries](site/execution/wandb-readable.json). The published repository includes the reviewed suite export in `release-source/web/suite/`. To build with a new reviewed export, refresh the corresponding timing files, collection clock, protocol samples and execution summaries in `release-source/web/` and pass `--suite PATH` to the build command.

## Inspect locally

Open `site/index.html`, or run `python -m http.server 8769 --directory site`
and visit `http://localhost:8769/`. All page assets are local to the site.

## Rebuild and publish

Extract the linked Missing Letters reproduction kit into `kit/`. It supplies both inputs
to the build. From the repository root, run:

```console
python release-source/build.py --wheel kit/wheel/cincog_framework_lab-0.1.0-py3-none-any.whl --c4 kit/evidence/c4-kev.json --output build
node release-source/test_ui.cjs build/site
```

Choose a fresh output directory for each build. The packager checks the
original wheel and trace hashes, builds the kit and emits the curated
repository tree under `build/github-pages/`. The kit README explains how to
verify all displayed probabilities and replay the recorded episode.

The public portfolio serves the project under `/projects/cincog/`. Publish page
changes in the portfolio repository. This presentation repository preserves the
standalone release and its evidence downloads. Dispatch **Publish Cincog evidence**
to refresh its original Pages address. The workflow forwards each HTML route to
the portfolio, carries over query strings and fragments, and publishes the archived
downloads at their existing URLs.
The presentation uses runtime 0.1.0. Its provenance is in
`site/evidence/provenance.json`.
