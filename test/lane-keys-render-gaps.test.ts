import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation, laneKeysOf, norm } from "../src/index.js";
import { AddendumDocumentClass } from "../src/flavors/bsi/model.js";

interface RenderGapRow {
  flavor: string;
  input: string;
  dated: string;
  undated: string;
  allParts: string;
}

const RENDER_GAP_ROWS: readonly RenderGapRow[] = [
  { flavor: "cen_cenelec", input: "EN 60052:2003", dated: "EN 60052:2003", undated: "EN 60052", allParts: "EN 60052" },
  { flavor: "evs", input: "EVS-EN 60052:2003", dated: "EVS-EN 60052:2003", undated: "EVS-EN 60052", allParts: "EVS-EN 60052" },
  { flavor: "bsi", input: "BS EN 60477:1999", dated: "BS EN 60477:1999", undated: "BS EN 60477", allParts: "BS EN 60477" },
  {
    flavor: "bsi",
    input: "BS EN 60065:2014+A11:2017",
    dated: "BS EN 60065:2014+A11:2017",
    undated: "BS EN 60065+A11:2017",
    allParts: "BS EN 60065+A11:2017",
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
  {
    flavor: "bsi",
    input: "BS 1902-2.3:Addendum No. 1:1976",
    dated: "BS 1902-2.3:Addendum No. 1:1976",
    undated: "BS 1902-2.3:Addendum No. 1:1976",
    allParts: "BS 1902:Addendum No. 1:1976",
  },
  {
    flavor: "bsi",
    input: "BS 449-2:1969 Addendum No. 1:1975",
    dated: "BS 449-2:1969 Addendum No. 1:1975",
    undated: "BS 449-2 Addendum No. 1:1975",
    allParts: "BS 449 Addendum No. 1:1975",
  },
  {
    flavor: "ieee",
    input: "IEEE Std 844.1-2017/CSA C22.2 No. 293.1-17",
    dated: "IEEE Std 844.1-2017/CSA C22.2 NO. 293.1-17",
    undated: "IEEE Std 844.1/CSA C22.2 NO. 293.1",
    allParts: "IEEE Std 844/CSA C22.2 NO. 293.1",
  },
  {
    flavor: "ieee",
    input: "IEEE Std 844.2-2017/CSA C293.2-17",
    dated: "IEEE Std 844.2-2017/CSA C293.2-17",
    undated: "IEEE Std 844.2/CSA C293.2",
    allParts: "IEEE Std 844/CSA C293.2",
  },
  {
    flavor: "ieee",
    input: "IEEE Std 844.3-2019/CSA C22.2 No. 293.3:19",
    dated: "IEEE Std 844.3-2019/CSA C22.2 NO. 293.3:19",
    undated: "IEEE Std 844.3/CSA C22.2 NO. 293.3",
    allParts: "IEEE Std 844/CSA C22.2 NO. 293.3",
  },
  {
    flavor: "ieee",
    input: "IEEE Std 844.4-2019/CSA C293.4:19",
    dated: "IEEE Std 844.4-2019/CSA C293.4:19",
    undated: "IEEE Std 844.4/CSA C293.4",
    allParts: "IEEE Std 844/CSA C293.4",
  },
  {
    flavor: "csa",
    input: "CAN/CSA-C22.2 NO. 60601-1-6:11 + A1:15 + A2:21 (R2021) (CONSOLIDATED)",
    dated: "CAN/CSA-C22.2-60601-1-6:11 + A1:15 + A2:21 (R2021)",
    undated: "CAN/CSA-C22.2-60601-1-6 + A1:15 + A2:21",
    allParts: "CAN/CSA-C22.2-60601-1-6 + A1:15 + A2:21",
  },
  {
    flavor: "csa",
    input: "CAN/CSA-C22.2 NO. 60601-1:14 + A2:22 (R2022) (CONSOLIDATED)",
    dated: "CAN/CSA-C22.2-60601-1:14 + A2:22 (R2022)",
    undated: "CAN/CSA-C22.2-60601-1 + A2:22",
    allParts: "CAN/CSA-C22.2-60601-1 + A2:22",
  },
  {
    flavor: "csa",
    input: "CAN/CSA-C22.2-60601-1-6:11 + A1:15 + A2:21 (R2021)",
    dated: "CAN/CSA-C22.2-60601-1-6:11 + A1:15 + A2:21 (R2021)",
    undated: "CAN/CSA-C22.2-60601-1-6 + A1:15 + A2:21",
    allParts: "CAN/CSA-C22.2-60601-1-6 + A1:15 + A2:21",
  },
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
      undated: norm(row.undated),
      all_parts: norm(row.allParts),
    });
  });
}

test("the implicit and the explicit IEC adoption spellings are one identifier", () => {
  for (const [flavor, implicit, explicit] of [
    ["cen_cenelec", "EN 60052:2003", "EN IEC 60052:2003"],
    ["cen_pfs", "EN 60052:2003", "EN IEC 60052:2003"],
    ["bsi", "BS EN 60477:1999", "BS EN IEC 60477:1999"],
    ["evs", "EVS-EN 60052:2003", "EVS-EN IEC 60052:2003"],
  ] as const) {
    const parsedImplicit = parse(flavor, implicit);
    const parsedExplicit = parse(flavor, explicit);
    assert.equal(parsedImplicit.equals?.(parsedExplicit), true);
    assert.equal(parsedImplicit.toUrn(), parsedExplicit.toUrn());
    // The printed face is kept on the implicit parse (pubid#874); the
    // explicit spelling renders its own face.
    assert.equal(parsedImplicit.toHuman(), implicit);
    assert.equal(parsedExplicit.toHuman(), explicit);
    assert.ok(JSON.stringify(parsedImplicit.toHash()).includes('"implicit_adoption":true'));
    assert.ok(!JSON.stringify(parsedExplicit.toHash()).includes("implicit_adoption"));
  }
});

test("the IEEE joint development edition face parses back to the same identifier", () => {
  for (const input of ["IEC/IEEE P63195.2/E-2-2020-02", "IEC/IEEE CDV P63198.2775/D6.1, March 2022"]) {
    const identifier = parse("ieee", input);
    assert.deepEqual(parse("ieee", identifier.toHuman()).toHash(), identifier.toHash());
  }
});

test("the BSI addendum renders one space before its number and keeps its component record", () => {
  for (const [input, human] of [
    ["BS 1902-2.3:Addendum No.  1:1976", "BS 1902-2.3:Addendum No. 1:1976"],
    ["BS 2000-0:Addendum  1:1983", "BS 2000-0:Addendum 1:1983"],
    ["BS 449-2:1969 Addendum No.  1:1975", "BS 449-2:1969 Addendum No. 1:1975"],
  ] as const) {
    const identifier = parse("bsi", input);
    assert.equal(identifier.toHuman(), human);
    assert.deepEqual(parse("bsi", human).toHash(), identifier.toHash());
  }
});

test("the IEEE/CSA dual id keeps its component record without the CSA half", () => {
  assert.deepEqual(parse("ieee", "IEEE Std 844.1-2017/CSA C22.2 No. 293.1-17").toHash(), {
    _type: "pubid:ieee:csa-dual-published",
    year: "2017",
    ieee_identifier: { _type: "pubid:ieee:standard", year: "2017", number: "844", parts: ["1"], separator: ".", stage: "Std" },
    stage: "Std",
  });
});

test("the BSI addendum without a year renders no colon after its number", () => {
  const base = parse("bsi", "BS 2000-0");
  const addendum = new AddendumDocumentClass({ base, addendum_number: "1", addendum_type: "No." } as Record<string, unknown>);
  assert.equal(addendum.toHuman(), "BS 2000-0:Addendum No. 1");
});
