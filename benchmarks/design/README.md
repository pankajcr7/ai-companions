# Design comparison · 12 paired briefs

This is an offline evaluation harness, not a model runner. It never calls a provider, runs generated sites, or opens a workspace database. Use the repo's Node 22 installation and existing backend dependencies (sharp). Work outside the checkout. Never give a reviewer the run root.

## Try the plumbing, at zero model cost

From the repository root, with a fresh private directory name:

    node benchmarks/design/bench.mjs demo /tmp/design-practice
    node benchmarks/design/bench.mjs score /tmp/design-practice /tmp/design-practice/sample.json

Open /tmp/design-practice/review/index.html locally to try the ballot. The deliberately identical gray PNGs, synthetic timings and all-A votes test the grader only. A practice pack can never pass the gate.

## Run a real comparison

1. Freeze the baseline and candidate revisions. Pre-register one exact provider/model snapshot, tool access, temperature, sampling seed where available, settings identifier, maximum seconds, maximum USD and 0 or 1 repair for **both** sides. Get budget approval before generating anything. Include planning, assets, retries and review in cost and elapsed time. Run the two versions in separate clean projects; alternate generation order. Do not hand-select best attempts.
2. Run `node benchmarks/design/bench.mjs init /tmp/design-run`. Each inputs/ID/brief.json contains a synthetic prompt and critical flow; send **prompt and flow** as the same request to both versions, attaching only that input folder's palette.png when present. Withhold the track and version labels. Six cases use the shared synthetic four-color reference. Use an isolated environment and synthetic data; do not run untrusted project code on your computer.
3. Fill out the private receipt.json in each baseline/ID and candidate/ID. Leave inputSHA256 unchanged. Record the actual version, model, settings identifier and caps (maxUSD, maxSeconds, maxRepairs) and the real seconds, USD and repair count. Manually verify the specified flow in an approved isolated preview or device. Set flow to pass, fail or untested and put a check record or a reason in evidence. Never infer a pass from a screenshot. When the output is unavailable, record fail, the actual spend/time, and capture a neutral failure screen instead of dropping the pair. A source that doesn't support flow checks stays untested. Receipts are operator attestations, not provider telemetry.
4. Save standard sRGB PNGs in those same folders, with no author, browser chrome, variant labels or personal content visible. Capture at 1× scale: marketing and product **desktop.png** (1440×900) and **phone.png** (390×844); mobile **step-1.png**, **step-2.png**, **step-3.png** (390×844 each). Always use the same state, viewport, font readiness, waiting time and fixture data. Record the final allowed attempt.
5. Run `node benchmarks/design/bench.mjs blind /tmp/design-run`. The command checks input fingerprints, reported model/settings/limits, receipts and all 56 screenshots before creating a pack. It removes PNG metadata, mixes the order, puts the candidate on A exactly twice per track, and writes a private answer key. Keep that key unchanged so another reviewer can reproduce scoring. Only share **review/** with a reviewer you trust. Inspect images for visible identifiers first.
6. The reviewer opens review/index.html locally, compares full-size images, marks A/B/tie/neither and a concrete reason for every pair, then saves votes.json. Alternatively complete a copy of review/ballot.json by hand. Collect one independent ballot at a time before unblinding; don't pool repeated votes as additional briefs.
7. Score privately: `node benchmarks/design/bench.mjs score /tmp/design-run /path/to/votes.json`. The JSON includes all preferences, reasons, regressions, unknowns, budget overruns, elapsed time, costs and USD per passed flow (all spending divided by passed flows). Ties and neither do not count as wins. The conservative pilot gate requires ≥8/12 candidate wins, 12/12 passing candidate flows, no untested baseline flows, and no overruns. Report the tradeoffs, not just the gate. These fixtures are a small directional pilot, not statistical proof or a claim about generated native apps.
