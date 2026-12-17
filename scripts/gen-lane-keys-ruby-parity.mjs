#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const checkout = process.argv[2];
if (checkout === undefined) {
  console.error("usage: node scripts/gen-lane-keys-ruby-parity.mjs <pubid-checkout> [rows-per-flavor]");
  process.exit(2);
}
const rowsPerFlavor = Number(process.argv[3] ?? "20");
const corpus = JSON.parse(gunzipSync(readFileSync(join(repoRoot, "artifact", "corpus.json.gz"))));

function sampleInputs(cases) {
  const inputs = cases
    .filter((row) => row.error === undefined && typeof row.representations?.human === "string")
    .map((row) => row.representations.human)
    .filter((input) => !input.includes("\t") && !input.includes("\n"));
  const step = Math.max(1, Math.floor(inputs.length / rowsPerFlavor));
  return inputs.filter((_, index) => index % step === 0).slice(0, rowsPerFlavor);
}

const extraInputsPath = join(repoRoot, "test", "fixtures", "lane-keys-ruby-parity-extra.tsv");
const sampledLines = Object.keys(corpus)
  .filter((flavor) => !flavor.endsWith("_pfs"))
  .flatMap((flavor) => sampleInputs(corpus[flavor].cases ?? []).map((input) => `${flavor}\t${input}`));
const extraLines = readFileSync(extraInputsPath, "utf8")
  .split("\n")
  .filter((line) => line !== "" && !sampledLines.includes(line));
const lines = [...sampledLines, ...extraLines];

const output = execFileSync("ruby", ["-Eutf-8:utf-8", join(repoRoot, "scripts", "lane_keys_ruby_probe.rb"), checkout], {
  input: `${lines.join("\n")}\n`,
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
const rows = output
  .split("\n")
  .filter((line) => line.startsWith("{"))
  .map((line) => JSON.parse(line))
  .filter((row) => row.error === undefined);
const pubidRef = execFileSync("git", ["-C", checkout, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();

const fixture = {
  provenance: {
    generator: "scripts/gen-lane-keys-ruby-parity.mjs",
    pubid_ref: pubidRef,
    rows_per_flavor: rowsPerFlavor,
    extra_inputs: "test/fixtures/lane-keys-ruby-parity-extra.tsv",
  },
  rows,
};
const out = join(repoRoot, "test", "fixtures", "lane-keys-ruby-parity.json");
writeFileSync(out, `${JSON.stringify(fixture, null, 1)}\n`);
console.log(`fixture: ${rows.length} rows of ${lines.length} inputs -> ${out}`);
