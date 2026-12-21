import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation, laneKeysOf, supplementUndatedNorm } from "../src/index.js";

interface SupplementUndatedRow {
  flavor: string;
  input: string;
  undated: string;
  supplementUndated: string | undefined;
}

const SUPPLEMENT_UNDATED_ROWS: readonly SupplementUndatedRow[] = [
  { flavor: "cen_cenelec", input: "EN 13250:2000/A1:2005", undated: "EN13250/A1:2005", supplementUndated: "EN13250/A1" },
  { flavor: "cen_cenelec", input: "EN 13250/A1", undated: "EN13250/A1", supplementUndated: "EN13250/A1" },
  { flavor: "cen_cenelec", input: "EN 13250:2000/A1:2005/AC:2006", undated: "EN13250/A1:2005/AC:2006", supplementUndated: "EN13250/A1/AC" },
  { flavor: "cen_cenelec", input: "EN 13250/A1/AC", undated: "EN13250/A1/AC", supplementUndated: "EN13250/A1/AC" },
  { flavor: "cen_cenelec", input: "EN 13250:2000+A1:2005+A2:2007", undated: "EN13250+A1:2005+A2:2007", supplementUndated: "EN13250+A1+A2" },
  { flavor: "bsi", input: "BS 7671:2018+A2:2022", undated: "BS7671+A2:2022", supplementUndated: "BS7671+A2" },
  { flavor: "bsi", input: "BS 7671+A2", undated: "BS7671+A2", supplementUndated: "BS7671+A2" },
  { flavor: "bsi", input: "BS 7671 AMD2", undated: "BS7671AMD2", supplementUndated: "BS7671AMD2" },
  { flavor: "bsi", input: "BS 7671:2018 AMD2", undated: "BS7671AMD2", supplementUndated: "BS7671AMD2" },
  { flavor: "bsi", input: "BS 7671:2018+A1:2020+A2:2022", undated: "BS7671+A1:2020+A2:2022", supplementUndated: "BS7671+A1+A2" },
  { flavor: "bsi", input: "BS EN 13250:2000/A1:2005", undated: "BSEN13250/A1:2005", supplementUndated: "BSEN13250/A1" },
  { flavor: "bsi", input: "BS EN 13250/A1", undated: "BSEN13250/A1", supplementUndated: "BSEN13250/A1" },
  { flavor: "evs", input: "EVS 807:2016+A1+A2:2022", undated: "EVS807+A1+A2:2022", supplementUndated: "EVS807+A1+A2" },
  { flavor: "evs", input: "EVS 807+A1+A2", undated: "EVS807+A1+A2", supplementUndated: "EVS807+A1+A2" },
  { flavor: "evs", input: "EVS-ISO 28000:2022/A1:2024", undated: "EVS-ISO28000/A1:2024", supplementUndated: "EVS-ISO28000/A1" },
  { flavor: "evs", input: "EVS-EN 13250:2000/A1:2005", undated: "EVS-EN13250/A1:2005", supplementUndated: "EVS-EN13250/A1" },
  { flavor: "iso", input: "ISO 9001:2015/Amd 1:2020", undated: "ISO9001/AMD1", supplementUndated: undefined },
  { flavor: "iec", input: "IEC 60281:1969+AMD1:1975 CSV", undated: "IEC60281+AMD1CSV", supplementUndated: undefined },
  { flavor: "bsi", input: "BS 2742:Addendum No. 1:1972", undated: "BS2742:ADDENDUMNO.1:1972", supplementUndated: undefined },
  { flavor: "cen_cenelec", input: "EN 13250:2000", undated: "EN13250", supplementUndated: undefined },
];

function parse(flavor: string, input: string) {
  const grammar = grammarImplementation(flavor);
  assert.ok(grammar !== undefined, `no grammar for ${flavor}`);
  return grammar.parse(input);
}

for (const { flavor, input, undated, supplementUndated } of SUPPLEMENT_UNDATED_ROWS) {
  test(`supplementUndatedNorm of ${flavor} ${input} is ${String(supplementUndated)}, and undated stays ${undated}`, () => {
    const identifier = parse(flavor, input);
    assert.equal(supplementUndatedNorm(identifier), supplementUndated);
    assert.equal(laneKeysOf(identifier).undated, undated);
  });
}

test("a corrigendum of an amendment does not match the query of the amendment alone", () => {
  const corrigendum = supplementUndatedNorm(parse("cen_cenelec", "EN 13250:2000/A1:2005/AC:2006"));
  const query = supplementUndatedNorm(parse("cen_cenelec", "EN 13250/A1"));
  assert.notEqual(corrigendum, query);
});
