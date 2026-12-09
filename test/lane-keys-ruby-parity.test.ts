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
const RUBY_DROPS_NUMBER = "Ruby bipm exclude drops the derived number";
const RUBY_KEEPS_SEPARATOR = "Ruby cie keeps the colon of the removed year";
const YEAR_IS_IDENTITY = "the eu year is a part of the number (Ruby all_parts_edition_keys keeps it)";
const PARSED_ALL_PARTS = "a parsed (all parts) keeps its marker in the TS lane";
const RUBY_KEEPS_PARENS = "Ruby oiml keeps the empty parentheses of the removed year";
const RUBY_DROPS_EDITION_NUMBER = "Ruby oiml-cs keeps the Edition word without its number";
const RUBY_DROPS_VOLUME = "Ruby plateau drops the volume";

const KNOWN_DIVERGENCES: Readonly<Record<string, string>> = {
  "astm:ASTM C1028-07e1": NOT_REBUILT,
  "astm:ASTM D5250-19": NOT_REBUILT,
  "astm:ASTM E2613-14": NOT_REBUILT,
  "astm:ASTM F2299/F2299M-03(2017)": NOT_REBUILT,
  "astm:ASTM MNL41-3RD-EB": NOT_REBUILT,
  "bipm:Action JCRB/10-1 (2003)": RUBY_DROPS_NUMBER,
  "bipm:BIPM CCM-GD-RSI-1 Appendix 2 Part 3.1": RUBY_DROPS_NUMBER,
  "bipm:CCAUV 10th Meeting (2015)": RUBY_DROPS_NUMBER,
  "bipm:CCAUV 1st Meeting": RUBY_DROPS_NUMBER,
  "bipm:CCL-GD-MeP-3": RUBY_DROPS_NUMBER,
  "bipm:CCTF REC 2": RUBY_DROPS_NUMBER,
  "bipm:CGPM 1st Meeting (1889)": RUBY_DROPS_NUMBER,
  "bipm:CIPM DECN 101-1 (2012)": RUBY_DROPS_NUMBER,
  "bipm:CIPM DECN 111-10-2 (2022, F)": RUBY_DROPS_NUMBER,
  "bipm:JCRB ACT 10-1 (2003, E)": RUBY_DROPS_NUMBER,
  "bipm:Metrologia 1 2": RUBY_DROPS_NUMBER,
  "bipm:Metrologia 9 4 155": RUBY_DROPS_NUMBER,
  "bipm:Résolution CGPM/1 (1927)": RUBY_DROPS_NUMBER,
  "bsi:BS EN 55016-1-5:2004+A1:2012": NOT_REBUILT,
  "cen_cenelec:EN 196-3:2005+A1:2008": NOT_REBUILT,
  "cen_cenelec:EN 61375-2-3:2015/AC:2016-11": NOT_REBUILT,
  "cen_cenelec:EN ISO 13408-2:2018": NOT_REBUILT,
  "cie:CIE S 011/E:2003 (ISO 15469:2004(E))": RUBY_KEEPS_SEPARATOR,
  "eu:EU Decision 1082/2013": YEAR_IS_IDENTITY,
  "eu:EU Decision 2010/87": YEAR_IS_IDENTITY,
  "eu:EU Decision 2026/732": YEAR_IS_IDENTITY,
  "eu:EU Directive 2010/75": YEAR_IS_IDENTITY,
  "eu:EU Directive 2014/24": YEAR_IS_IDENTITY,
  "eu:EU Directive 2014/69": YEAR_IS_IDENTITY,
  "eu:EU Directive 2016/680": YEAR_IS_IDENTITY,
  "eu:EU Regulation 1227/2011": YEAR_IS_IDENTITY,
  "eu:EU Regulation 1907/2006": YEAR_IS_IDENTITY,
  "eu:EU Regulation 2003/2003": YEAR_IS_IDENTITY,
  "eu:EU Regulation 2015/2014": YEAR_IS_IDENTITY,
  "eu:EU Regulation 2016/1356": YEAR_IS_IDENTITY,
  "eu:EU Regulation 2016/679": YEAR_IS_IDENTITY,
  "eu:EU Regulation 2025/934": YEAR_IS_IDENTITY,
  "eu:EU Regulation No 2015/2014": YEAR_IS_IDENTITY,
  "evs:EVS-EN 301 406-1 V3.2.1:2026": NOT_REBUILT,
  "gb:GB/T 5606 (all parts)": PARSED_ALL_PARTS,
  "gost:GOST 1437-2024 (ASTM D129-18)": NOT_REBUILT,
  "gost:GOST 35307.1-2025 (EN 50332-1:2013)": NOT_REBUILT,
  "oasis:OASIS OSLC-AM-2.1-CS01-Pt1": NOT_REBUILT,
  "oasis:OASIS OSLC-CoreShapes-3.0-PS01-Pt8": NOT_REBUILT,
  "oasis:OASIS OSLC-PROMCODE-v1.0-Shapes-CS02-Pt3": NOT_REBUILT,
  "oasis:OASIS OpenDocument-v1.3-part1": NOT_REBUILT,
  "oasis:OASIS STIX-v1.2.1-Report-CS01-Pt11": NOT_REBUILT,
  "oiml:Amendment (2004) to OIML D 2 (E)": RUBY_KEEPS_PARENS,
  "oiml:Amendment (2009) to OIML R 138:2007 (E)": RUBY_KEEPS_PARENS,
  "oiml:OIML-CS OD-01 Edition 4": RUBY_DROPS_EDITION_NUMBER,
  "oiml:OIML-CS PD-05 Edition 6 (Amendment 1)": RUBY_DROPS_EDITION_NUMBER,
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
