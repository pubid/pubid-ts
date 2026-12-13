import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation, laneKeysOf, norm, undatedNorm } from "../src/index.js";

interface RenderGapRow {
  flavor: string;
  input: string;
  dated: string;
  undated: string;
  allParts: string;
}

const RENDER_GAP_ROWS: readonly RenderGapRow[] = [
  { flavor: "cen_cenelec", input: "EN 60052:2003", dated: "EN IEC 60052:2003", undated: "EN IEC 60052", allParts: "EN IEC 60052" },
  { flavor: "evs", input: "EVS-EN 60052:2003", dated: "EVS-EN IEC 60052:2003", undated: "EVS-EN IEC 60052", allParts: "EVS-EN IEC 60052" },
  { flavor: "bsi", input: "BS EN 60477:1999", dated: "BS EN IEC 60477:1999", undated: "BS EN IEC 60477", allParts: "BS EN IEC 60477" },
  {
    flavor: "bsi",
    input: "BS EN 60065:2014+A11:2017",
    dated: "BS EN IEC 60065:2014+A11:2017",
    undated: "BS EN IEC 60065+A11:2017",
    allParts: "BS EN IEC 60065+A11:2017",
  },
  {
    flavor: "ieee",
    input: "IEC/IEEE P63195.2/E-2-2020-02",
    dated: "IEC/IEEE P63195.2/E-2-2020-02",
    undated: "IEC/IEEE P63195.2/E-2",
    allParts: "IEC/IEEE P63195",
  },
  {
    flavor: "ieee",
    input: "IEC/IEEE P63195.2/E-3-2020-02",
    dated: "IEC/IEEE P63195.2/E-3-2020-02",
    undated: "IEC/IEEE P63195.2/E-3",
    allParts: "IEC/IEEE P63195",
  },
  {
    flavor: "ieee",
    input: "IEC/IEEE P63198.2775/D-6.1_CDV_March-2022",
    dated: "IEC/IEEE CDV P63198.2775/D6.1, March 2022",
    undated: "IEC/IEEE CDV P63198.2775/D6.1",
    allParts: "IEC/IEEE CDV P63198/D6.1",
  },
  { flavor: "bsi", input: "14/30300822 DC", dated: "14/30300822 DC", undated: "30300822 DC", allParts: "30300822 DC" },
  { flavor: "bipm", input: "CIPM DECN 101-1 (2012)", dated: "CIPM DECN 101-1 (2012)", undated: "CIPM DECN 101-1", allParts: "CIPM DECN 101-1" },
  { flavor: "eu", input: "EU Regulation 1227/2011", dated: "EU Regulation 1227/2011", undated: "EU Regulation 1227/2011", allParts: "EU Regulation 1227/2011" },
  {
    flavor: "cie",
    input: "CIE S 011/E:2003 (ISO 15469:2004(E))",
    dated: "CIE S 011/E:2003 (ISO 15469:2004(E))",
    undated: "CIE S 011/E (ISO 15469:2004(E))",
    allParts: "CIE S 011/E (ISO 15469:2004(E))",
  },
  {
    flavor: "oiml",
    input: "Amendment (2004) to OIML D 2 (E)",
    dated: "Amendment (2004) to OIML D 2 (E)",
    undated: "Amendment to OIML D 2 (E)",
    allParts: "Amendment to OIML D 2 (E)",
  },
  { flavor: "oiml", input: "OIML-CS OD-01 Edition 4", dated: "OIML-CS OD-01 Edition 4", undated: "OIML-CS OD-01 Edition 4", allParts: "OIML-CS OD-01" },
  { flavor: "ieee", input: "IEC/IEEE 60214-2:2019", dated: "IEC/IEEE 60214-2:2019", undated: "IEC/IEEE 60214-2", allParts: "IEC/IEEE 60214" },
  { flavor: "asme", input: "ASME B1.1-2003 (R2008)", dated: "ASME B1.1-2003 (R2008)", undated: "ASME B1.1", allParts: "ASME B1.1" },
  { flavor: "ieee", input: "IEEE Std 802.3-2008 (R2010)", dated: "IEEE Std 802.3-2008 (R2010)", undated: "IEEE Std 802.3", allParts: "IEEE Std 802" },
];

function parse(flavor: string, input: string) {
  const grammar = grammarImplementation(flavor);
  assert.ok(grammar !== undefined, `no grammar for ${flavor}`);
  return grammar.parse(input);
}

for (const row of RENDER_GAP_ROWS) {
  test(`the lane keys of ${row.flavor} ${row.input} follow the Ruby render`, () => {
    assert.deepEqual(laneKeysOf(parse(row.flavor, row.input)), {
      dated: norm(row.dated),
      undated: undatedNorm(norm(row.undated)),
      all_parts: undatedNorm(norm(row.allParts)),
    });
  });
}

test("the implicit and the explicit IEC adoption spellings are one identifier", () => {
  for (const [flavor, implicit, explicit] of [
    ["cen_cenelec", "EN 60052:2003", "EN IEC 60052:2003"],
    ["bsi", "BS EN 60477:1999", "BS EN IEC 60477:1999"],
    ["evs", "EVS-EN 60052:2003", "EVS-EN IEC 60052:2003"],
  ] as const) {
    assert.deepEqual(parse(flavor, implicit).toHash(), parse(flavor, explicit).toHash());
    assert.equal(parse(flavor, implicit).toHuman(), explicit);
  }
});

test("the IEEE joint development edition face parses back to the same identifier", () => {
  for (const input of ["IEC/IEEE P63195.2/E-2-2020-02", "IEC/IEEE CDV P63198.2775/D6.1, March 2022"]) {
    const identifier = parse("ieee", input);
    assert.deepEqual(parse("ieee", identifier.toHuman()).toHash(), identifier.toHash());
  }
});
