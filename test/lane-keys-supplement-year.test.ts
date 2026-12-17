import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation, laneKeysOf, type LaneKeys } from "../src/index.js";

interface SupplementYearRow extends LaneKeys {
  flavor: string;
  input: string;
}

const RUBY_SUPPLEMENT_YEAR_ROWS: readonly SupplementYearRow[] = [
  { flavor: "bsi", input: "BS 2742:Addendum No. 1:1972", dated: "BS2742:ADDENDUMNO.1:1972", undated: "BS2742:ADDENDUMNO.1:1972", all_parts: "BS2742:ADDENDUMNO.1:1972" },
  { flavor: "bsi", input: "BS 6034:1981:Addendum No. 1:1986", dated: "BS6034:1981:ADDENDUMNO.1:1986", undated: "BS6034:ADDENDUMNO.1:1986", all_parts: "BS6034:ADDENDUMNO.1:1986" },
  { flavor: "bsi", input: "BS 449-2:1969 Addendum No. 1:1975", dated: "BS449-2:1969ADDENDUMNO.1:1975", undated: "BS449-2ADDENDUMNO.1:1975", all_parts: "BS449ADDENDUMNO.1:1975" },
  { flavor: "bsi", input: "BS 7273-4:2015+A1:2021", dated: "BS7273-4:2015+A1:2021", undated: "BS7273-4+A1:2021", all_parts: "BS7273+A1:2021" },
  { flavor: "bsi", input: "BS EN 60065:2014+A11:2017", dated: "BSENIEC60065:2014+A11:2017", undated: "BSENIEC60065+A11:2017", all_parts: "BSENIEC60065+A11:2017" },
  { flavor: "cen_cenelec", input: "EN 13250:2000/A1:2005", dated: "EN13250:2000/A1:2005", undated: "EN13250/A1:2005", all_parts: "EN13250/A1:2005" },
  { flavor: "cen_cenelec", input: "EN 196-3:2005+A1:2008", dated: "EN196-3:2005+A1:2008", undated: "EN196-3+A1:2008", all_parts: "EN196+A1:2008" },
  { flavor: "evs", input: "EVS-ISO 28000:2022/A1:2024", dated: "EVS-ISO28000:2022/A1:2024", undated: "EVS-ISO28000/A1:2024", all_parts: "EVS-ISO28000/A1:2024" },
  { flavor: "astm", input: "ASTM F2299/F2299M-03(2017)", dated: "ASTMF2299/F2299M-03(2017)", undated: "ASTMF2299/F2299M(2017)", all_parts: "ASTMF2299/F2299M(2017)" },
  { flavor: "iso", input: "ISO 1234:2000/Amd 1:2005", dated: "ISO1234:2000/AMD1:2005", undated: "ISO1234/AMD1", all_parts: "ISO1234/AMD1" },
  { flavor: "iso", input: "IEC 62304:2006/Amd 1:2015", dated: "IEC62304:2006/AMD1:2015", undated: "IEC62304/AMD1", all_parts: "IEC62304/AMD1" },
  { flavor: "iec", input: "IEC 60281:1969+AMD1:1975 CSV", dated: "IEC60281:1969+AMD1:1975CSV", undated: "IEC60281+AMD1CSV", all_parts: "IEC60281+AMD1CSV" },
  { flavor: "csa", input: "CAN/CSA-IEC 61000-4-14-01/A1:03 (R2022)", dated: "CAN/CSA-IEC61000-4-14-01/A1:03(R2022)", undated: "CAN/CSA-IEC61000-4-14-01/AMD1", all_parts: "CAN/CSA-IEC61000/AMD1" },
  { flavor: "cie", input: "CIE 232:2019/Cor1:2020", dated: "CIE232:2019/COR1:2020", undated: "CIE232-COR1", all_parts: "CIE232-COR1" },
  { flavor: "etsi", input: "ETSI ETS 300 092-1/A1/C1 ed.1 (1994-04)", dated: "ETSIETS300092-1/A1/C1ED.1(1994-04)", undated: "ETSIETS300092-1/A1/C1ED.1", all_parts: "ETSIETS300092/A1/C1" },
  { flavor: "ieee", input: "IEEE Std 802.16e-2005 and IEEE Std 802.16-2004/Cor. 1-2005", dated: "IEEESTD802.16E-2005ANDIEEESTD802.16-2004/COR.1-2005", undated: "IEEESTD802.16EANDIEEESTD802.16/COR.1", all_parts: "IEEESTD802ANDIEEESTD802/COR.1" },
  { flavor: "amca", input: "AMCA Publication 1011-03 (R2010)", dated: "AMCAPUBLICATION1011-03(R2010)", undated: "AMCAPUBLICATION1011", all_parts: "AMCAPUBLICATION1011" },
];

for (const { flavor, input, ...ruby } of RUBY_SUPPLEMENT_YEAR_ROWS) {
  test(`the lane keys of ${flavor} ${input} keep only the years that Ruby exclude(:year) keeps`, () => {
    const grammar = grammarImplementation(flavor);
    assert.ok(grammar !== undefined, `no grammar for ${flavor}`);
    assert.deepEqual(laneKeysOf(grammar.parse(input)), ruby);
  });
}

test("the nema reaffirmation goes with the year, as in the flavors that Ruby ports", () => {
  const grammar = grammarImplementation("nema");
  assert.ok(grammar !== undefined, "no grammar for nema");
  assert.deepEqual(laneKeysOf(grammar.parse("ANSI/NEMA C78.377-2017 (R2024)")), {
    dated: "ANSI/NEMAC78.377-2017(R2024)",
    undated: "ANSI/NEMAC78.377",
    all_parts: "ANSI/NEMAC78.377",
  });
});
