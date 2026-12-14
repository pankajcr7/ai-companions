// Offline packaging and scoring only. Never launches candidate code or calls a model.
import assert from "node:assert/strict";
import { createHash, randomInt, randomUUID } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const sharp = createRequire(new URL("../../backend/package.json", import.meta.url))("sharp");
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const write = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + "\n", { flag: "wx", mode: 0o600 });
const directory = (dir) => mkdirSync(dir, { mode: 0o700 });
const variants = ["baseline", "candidate"];
const cases = read(new URL("./cases.json", import.meta.url));
const tracks = ["marketing", "product", "mobile"];
const web = [["desktop", 1440, 900], ["phone", 390, 844]];
const phone = [1, 2, 3].map((n) => ["step-" + n, 390, 844]);
const views = (c) => c.track === "mobile" ? phone : web;
const hasAsset = (c) => c.prompt.includes("palette.png");
const filled = (s) => typeof s === "string" && s.trim().length > 0;
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const hashInput = (c, file) => sha(JSON.stringify([c, views(c), hasAsset(c) ? sha(readFileSync(file)) : null]));
const sequence = (values) => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

async function init(root) {
  assert.equal(new Set(cases.map((c) => c.id)).size, 12);
  for (const track of tracks) assert.equal(cases.filter((c) => c.track === track).length, 4);
  assert.ok(!existsSync(root), "Start with a new directory outside the checkout");
  directory(root);
  directory(join(root, "inputs"));
  for (const side of variants) directory(join(root, side));
  const palette = Buffer.alloc(320 * 120 * 3);
  const colors = [0x11292d, 0xfff6da, 0xd74a28, 0x85b6ac];
  for (let i = 0; i < palette.length / 3; i++) palette.writeUIntBE(colors[Math.floor(i % 320 / 80)], i * 3, 3);
  const swatch = await sharp(palette, { raw: { width: 320, height: 120, channels: 3 } }).png().toBuffer();
  const inputs = {};
  for (const c of cases) {
    const folder = join(root, "inputs", c.id);
    directory(folder);
    write(join(folder, "brief.json"), c);
    const file = join(folder, "palette.png");
    if (hasAsset(c)) writeFileSync(file, swatch, { flag: "wx" });
    inputs[c.id] = hashInput(c, file);
    for (const side of variants) {
      const dest = join(root, side, c.id);
      directory(dest);
      write(join(dest, "receipt.json"), {
        inputSHA256: inputs[c.id], version: "", model: "", settings: "", maxSeconds: null, maxUSD: null, maxRepairs: 1,
        seconds: null, usd: null, repairs: null, flow: "untested", evidence: "",
      });
    }
  }
  write(join(root, "inputs.json"), inputs);
}

function receipt(root, side, c, input) {
  const data = read(join(root, side, c.id, "receipt.json"));
  const fail = side + "/" + c.id + ": incomplete or invalid receipt";
  assert.equal(data.inputSHA256, input, fail);
  assert.ok([data.version, data.model, data.settings].every(filled), fail);
  assert.ok(Number.isFinite(data.seconds) && data.seconds > 0 && Number.isFinite(data.usd) && data.usd >= 0, fail);
  assert.ok(Number.isFinite(data.maxSeconds) && data.maxSeconds > 0 && Number.isFinite(data.maxUSD) && data.maxUSD >= 0, fail);
  assert.ok([0, 1].includes(data.maxRepairs) && Number.isInteger(data.repairs) && data.repairs >= 0, fail);
  assert.ok(["pass", "fail", "untested"].includes(data.flow) && filled(data.evidence), fail);
  return data;
}

async function blind(root, dry = false) {
  const key = join(root, "answer-key.json");
  const review = join(root, "review");
  assert.ok(!existsSync(key) && !existsSync(review), "Already packed. Do not re-randomize an existing run.");
  const inputs = read(join(root, "inputs.json"));
  const metrics = {};
  const screenshots = new Map();
  let conditions;
  const versions = {};
  for (const c of cases) {
    const folder = join(root, "inputs", c.id);
    assert.deepEqual(read(join(folder, "brief.json")), c, "Changed brief " + c.id);
    assert.equal(hashInput(c, join(folder, "palette.png")), inputs[c.id], "Changed inputs " + c.id);
    metrics[c.id] = {};
    for (const side of variants) {
      const row = receipt(root, side, c, inputs[c.id]);
      const { model, settings, maxSeconds, maxUSD, maxRepairs } = row;
      const actual = { model, settings, maxSeconds, maxUSD, maxRepairs };
      conditions ??= actual;
      versions[side] ??= row.version;
      assert.equal(versions[side], row.version, "Inconsistent version");
      assert.deepEqual(actual, conditions, "Model, settings and budgets must be identical throughout");
      metrics[c.id][side] = row;
      for (const [name, width, height] of views(c)) {
        const source = join(root, side, c.id, name + ".png");
        const file = lstatSync(source);
        assert.ok(file.isFile() && file.size <= 10 * 1024 * 1024, "Expected a regular screenshot <=10 MiB");
        const bytes = readFileSync(source);
        assert.ok(bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")), "Only PNG screenshots are accepted");
        const png = sharp(bytes, { limitInputPixels: width * height });
        const info = await png.metadata();
        assert.ok(info.width === width && info.height === height && (info.pages ?? 1) === 1, "Wrong dimensions: " + source);
        // Re-encode without filenames, EXIF, text chunks or provider metadata.
        screenshots.set(source, await png.png().toBuffer());
      }
    }
  }
  assert.notEqual(versions.baseline, versions.candidate, "Use distinct version labels");
  const run = randomUUID();
  const left = new Set(tracks.flatMap((track) => sequence(cases.filter((c) => c.track === track)).slice(0, 2)));
  const pairs = sequence(cases).map((c, i) => ({
    pair: String(i + 1).padStart(2, "0"), id: c.id, candidate: left.has(c) ? "A" : "B",
  }));
  directory(review);
  const publicPairs = [];
  for (const { pair, id, candidate } of pairs) {
    const c = cases.find((entry) => entry.id === id);
    const dest = join(review, pair);
    directory(dest);
    for (const label of ["A", "B"]) {
      directory(join(dest, label));
      const side = label === candidate ? "candidate" : "baseline";
      for (const [name] of views(c)) {
        const file = name + ".png";
        writeFileSync(join(dest, label, file), screenshots.get(join(root, side, id, file)), { flag: "wx" });
      }
    }
    if (hasAsset(c)) writeFileSync(join(dest, "palette.png"), readFileSync(join(root, "inputs", id, "palette.png")), { flag: "wx" });
    publicPairs.push({ pair, prompt: c.prompt, flow: c.flow, asset: hasAsset(c), views: views(c).map(([name]) => name) });
  }
  const template = readFileSync(new URL("./review.html", import.meta.url), "utf8");
  const payload = JSON.stringify({ run, dry, pairs: publicPairs }).replaceAll("<", "\\u003c");
  writeFileSync(join(review, "index.html"), template.replace("/*PAYLOAD*/", () => payload), { flag: "wx" });
  write(join(review, "ballot.json"), { run, ratings: publicPairs.map(({ pair }) => ({ pair, pick: "", why: "" })) });
  write(key, { run, dry, pairs, metrics, conditions, versions });
}

function score(root, ballot) {
  const { run, dry, pairs, metrics, conditions, versions } = read(join(root, "answer-key.json"));
  const { run: ballotRun, ratings } = read(ballot);
  assert.equal(ballotRun, run, "Ballot belongs to another run");
  assert.equal(ratings.length, 12);
  const totals = { baseline: 0, candidate: 0, tie: 0, neither: 0 };
  const stats = Object.fromEntries(variants.map((v) => [v, { passed: 0, failed: 0, untested: 0, seconds: 0, usd: 0, repairs: 0 }]));
  const regressions = [], overBudget = [], outcomes = [];
  for (const { pair, id, candidate } of pairs) {
    const rating = ratings.find((r) => r.pair === pair);
    assert.ok(rating && ["A", "B", "tie", "neither"].includes(rating.pick) && filled(rating.why), "Missing/invalid rating: " + pair);
    const winner = ["tie", "neither"].includes(rating.pick) ? rating.pick : rating.pick === candidate ? "candidate" : "baseline";
    totals[winner]++;
    const rows = metrics[id];
    if (rows.baseline.flow === "pass" && rows.candidate.flow === "fail") regressions.push(id);
    for (const side of variants) {
      const s = stats[side], m = rows[side];
      s[m.flow === "pass" ? "passed" : m.flow === "fail" ? "failed" : "untested"]++;
      s.seconds += m.seconds;
      s.usd += m.usd;
      s.repairs += m.repairs;
      if (m.usd > m.maxUSD || m.seconds > m.maxSeconds || m.repairs > m.maxRepairs) overBudget.push(side + "/" + id);
    }
    outcomes.push({ id, winner, why: rating.why });
  }
  const round = (n) => Number(n.toFixed(4));
  for (const s of Object.values(stats)) {
    s.usdPerPassingFlow = s.passed ? round(s.usd / s.passed) : null;
    s.usd = round(s.usd);
    s.meanSeconds = round(s.seconds / pairs.length);
  }
  const gate = !dry && totals.candidate >= 8 && !stats.baseline.untested && stats.candidate.passed === 12 && !overBudget.length;
  return { run, mode: dry ? "DRY RUN ONLY · no quality measurement" : "human pilot", versions, conditions,
    totals, stats, regressions, overBudget, pilotGateMet: gate, outcomes };
}

async function demo(root) {
  await init(root);
  const pngs = new Map();
  for (const c of cases) for (const side of variants) {
    const dir = join(root, side, c.id);
    const file = join(dir, "receipt.json");
    writeFileSync(file, JSON.stringify({ ...read(file), version: "fixture-" + side, model: "fixture", settings: "synthetic", maxSeconds: 100, maxUSD: 0, seconds: 1, usd: 0, repairs: 0, flow: "untested", evidence: "Placeholder only" }));
    for (const [name, width, height] of views(c)) {
      if (!pngs.has(width)) pngs.set(width, await sharp({ create: { width, height, channels: 3, background: "#d8d7cd" } }).png().toBuffer());
      writeFileSync(join(dir, name + ".png"), pngs.get(width), { flag: "wx" });
    }
  }
  await blind(root, true);
  const blank = join(root, "review", "ballot.json");
  assert.throws(() => score(root, blank), /Missing\/invalid rating/);
  const sample = read(blank);
  for (const rating of sample.ratings) Object.assign(rating, { pick: "A", why: "Synthetic check of position balance only" });
  write(join(root, "sample.json"), sample);
  const report = score(root, join(root, "sample.json"));
  assert.equal(report.totals.candidate, 6);
  assert.equal(report.totals.baseline, 6);
  assert.equal(report.pilotGateMet, false);
  console.log("DRY RUN ONLY: 12 synthetic pairs; 56 placeholder PNGs; incomplete ballots rejected; all-A split 6/6. No generations or measurements.");
}

const [command, path, ballot] = process.argv.slice(2);
try {
  const root = resolve(path ?? ".");
  if (!path) throw new Error("Expected a fresh run directory");
  if (command === "init") await init(root);
  else if (command === "blind") await blind(root);
  else if (command === "score" && ballot) console.log(JSON.stringify(score(root, ballot), null, 2));
  else if (command === "demo") await demo(root);
  else throw new Error("Expected: init DIR | blind DIR | score DIR BALLOT.json | demo DIR");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
