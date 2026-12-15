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
const RUBY_BUNDLE_REPEATS_BASE = "Ruby's to_all_parts on a bundled parts set renders each part-less member as the bare base";

const KNOWN_DIVERGENCES: Readonly<Record<string, string>> = {
  // The index-gap wave closed most of the ledger: the declared-default
  // restoration on from_hash rebuilds the astm/gost/cen/bsi/evs component
  // records faithfully (NOT_REBUILT gone), and the lane-key mirror of the
  // wave's exclude algebra (supplement_date_attributes, the csa
  // clear_year boundary, the relation-edge recursion) healed their rows.
  "bsi:BS 2316:Parts 1 and 2:1968": RUBY_BUNDLE_REPEATS_BASE,
  "cen_cenelec:EN 61375-2-3:2015/AC:2016-11": NOT_REBUILT,
  "gb:GB/T 5606 (all parts)": PARSED_ALL_PARTS,
  "idf:IDF 146 (all parts)": PARSED_ALL_PARTS,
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
