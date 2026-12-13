import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { grammarImplementation, laneKeys, laneKeysOf, undatedNorm, type LaneKeys } from "../src/index.js";

interface RubyLaneRow {
  flavor: string;
  input: string;
  dated: string;
  undated: string;
  all_parts: string;
}

const fixture = JSON.parse(
  readFileSync(new URL("../../test/fixtures/lane-keys-ruby-parity.json", import.meta.url), "utf8"),
) as { rows: RubyLaneRow[] };

const NOT_REBUILT = "the TS component record does not render the canonical again, so the string rule gives the keys";
const PARSED_ALL_PARTS = "a parsed (all parts) keeps its marker in the TS lane";
const RUBY_DROPS_VOLUME = "Ruby plateau drops the volume";

const KNOWN_DIVERGENCES: Readonly<Record<string, string>> = {
  "astm:ASTM C1028-07e1": NOT_REBUILT,
  "astm:ASTM D5250-19": NOT_REBUILT,
  "astm:ASTM E2613-14": NOT_REBUILT,
  "astm:ASTM F2299/F2299M-03(2017)": NOT_REBUILT,
  "astm:ASTM MNL41-3RD-EB": NOT_REBUILT,
  "bsi:BS EN 55016-1-5:2004+A1:2012": NOT_REBUILT,
  "cen_cenelec:EN 196-3:2005+A1:2008": NOT_REBUILT,
  "cen_cenelec:EN 61375-2-3:2015/AC:2016-11": NOT_REBUILT,
  "cen_cenelec:EN ISO 13408-2:2018": NOT_REBUILT,
  "evs:EVS-EN 301 406-1 V3.2.1:2026": NOT_REBUILT,
  "gb:GB/T 5606 (all parts)": PARSED_ALL_PARTS,
  "idf:IDF 146 (all parts)": PARSED_ALL_PARTS,
  "gost:GOST 1437-2024 (ASTM D129-18)": NOT_REBUILT,
  "gost:GOST 35307.1-2025 (EN 50332-1:2013)": NOT_REBUILT,
  "oasis:OASIS OSLC-AM-2.1-CS01-Pt1": NOT_REBUILT,
  "oasis:OASIS OSLC-CoreShapes-3.0-PS01-Pt8": NOT_REBUILT,
  "oasis:OASIS OSLC-PROMCODE-v1.0-Shapes-CS02-Pt3": NOT_REBUILT,
  "oasis:OASIS OpenDocument-v1.3-part1": NOT_REBUILT,
  "oasis:OASIS STIX-v1.2.1-Report-CS01-Pt11": NOT_REBUILT,
  "plateau:PLATEAU Handbook #00 第5.0版 本編＋付録": RUBY_DROPS_VOLUME,
};

function rubyLaneKeys(row: RubyLaneRow): LaneKeys {
  return { dated: row.dated, undated: undatedNorm(row.undated), all_parts: undatedNorm(row.all_parts) };
}

function divergence(row: RubyLaneRow): string | undefined {
  let keys: LaneKeys;
  try {
    const grammar = grammarImplementation(row.flavor);
    keys = grammar === undefined ? laneKeys(row.input, row.flavor) : laneKeysOf(grammar.parse(row.input));
  } catch {
    return "no TS parse";
  }
  const expected = rubyLaneKeys(row);
  const lanes = (["dated", "undated", "all_parts"] as const).filter((lane) => keys[lane] !== expected[lane]);
  return lanes.length === 0 ? undefined : lanes.map((lane) => `${lane} ${keys[lane]} != ${expected[lane]}`).join("; ");
}

test("the lane keys equal the Ruby exclude(:year) and to_all_parts keys for the sampled corpus rows", () => {
  assert.ok(fixture.rows.length > 500, `expected a real sample, got ${fixture.rows.length}`);
  const misses: Record<string, string> = {};
  for (const row of fixture.rows) {
    const miss = divergence(row);
    if (miss !== undefined) misses[`${row.flavor}:${row.input}`] = miss;
  }
  assert.deepEqual(Object.keys(misses).sort(), Object.keys(KNOWN_DIVERGENCES).sort(), JSON.stringify(misses, null, 1));
});
