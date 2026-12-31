import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation } from "../src/flavors/index.js";

// relaton-data-bsi#2 / pubid-grammar#226 Tranche D: the residual BSI
// catalogue spellings normalized to the canonical form the reference gem
// parses (pubid#1002), mirrored across the flavors.

test("bsi: Tranche D folds and curated exceptions render their canonical designation", () => {
  const impl = grammarImplementation("bsi")!;
  const rows: readonly (readonly [string, string])[] = [
    ["BS ISO/IEC TR14496-9:2004 (CD-ROM)", "BS ISO/IEC TR 14496-9:2004"],
    ["BS EN 17549-2:2023 (CD-ROM)", "BS EN 17549-2:2023"],
    ["BS EN 61000-3-3:2013+A2:2021 SET", "BS EN 61000-3-3:2013+A2:2021"],
    ["BS ISO 26000:2010 + IWA 26:2017", "BS ISO 26000:2010 + BS IWA 26:2017"],
    ["BS ISO/IEC 14478-2:1998 v2", "BS ISO/IEC 14478-2:1998"],
    ["BS ISO/IEC 9945 (Pts 1-4):2003", "BS ISO/IEC 9945-1-4:2003"],
    ["BS ISO/IEC 27001:2005/BS 7799-2:2005", "BS ISO/IEC 27001:2005"],
    ["BS EN ISO 19650-2:2018 & Revised NA", "BS EN ISO 19650-2:2018"],
    ["BS EN 50341 Parts 1-3:2001", "BS EN 50341-1-3:2001"],
    ["PAS 78:2005 CD ROM Format", "PAS 78:2005"],
    ["BS EN 1053:1996 (BS 2782-11:METHOD 1112B:1996)", "BS EN 1053:1996"],
    ["BS EN ISO 8501-1:Supplement:2001", "BS EN ISO 8501-1:2001"],
    ["BS EN 1794-2:2003 v1", "BS EN 1794-2:2003"],
    ["BS A 266; A 267 [...]:1977", "BS A 266; A 267:1977"],
    ["BS 2A 204; 2A 206 [...]:1963", "BS 2A 204; 2A 206:1963"],
    ["BS 2782-1:Methods 120A; 120B [...]:1990", "BS 2782-1:Methods 120A and 120B:1990"],
    ["ITS MF- BS 15000:2000", "BS 15000:2000"],
    ["BS AU 140/1 1967 BS AU 48 1965", "BS AU 140-1:1967"],
    ["SET of 188 - BS EN 1991-1-2:2002 & NA", "BS EN 1991-1-2:2002"],
    ["ASIS/BSI BCM.01:2010", "BS BCM.01:2010"],
    ["Advanced Access ISO/IEC 20000-1", "ISO/IEC 20000-1"],
    ["PAS 2030:2012 Edition 2", "PAS 2030:2012 v2"],
  ];
  for (const [input, rendered] of rows) {
    assert.equal(impl.parse(input).toHuman(), rendered, input);
  }
});

test("astm/asme/sae/api/iso/csa: Tranche D residual catalogue forms normalize to canonical", () => {
  const rows: readonly (readonly [string, string, string])[] = [
    ["astm", "ASTM AIIMASTM - BP-01-08", "ASTM BP01-08"],
    ["astm", "ASTM D7365 - 09A(2015", "ASTM D7365-09A(2015)"],
    ["asme", "ASME A18.1 Special Notice", "ASME A18.1 Notice"],
    ["asme", "ASME OMa Code Addenda (09/02)", "ASME OMCode Addenda (09/02)"],
    ["asme", "ASME B56.11.6: 1992M (R00)", "ASME B56.11.6M-1992 (R00)"],
    ["asme", "ASME A17.1 Interpret NO.29 2006-2007", "ASME A17.1 Interpret 29"],
    ["asme", "ASME B16. 9:2001", "ASME B16.9-2001"],
    ["asme", "ASME RA-Sc:2007(Addenda to RA-S:2002)", "ASME RA-Sc-2007 (Addenda to RA-S:2002)"],
    ["sae", "SAE GEIAS E0001:2014", "SAE GEIA-STD-0001:2014"],
    ["sae", "SAE AIR 869B:08", "SAE AIR869B:2008"],
    ["sae", "SAE JSTD016_1995:2015", "SAE STD016:2015"],
    ["sae", "SAE ANSI B92.2M:1989", "SAE ANSIB92.2M:1989"],
    ["api", "API STD 6AV1:", "API STD 6AV1"],
    ["iso", "ISO/IEC 55002 Advanced Access", "ISO/IEC 55002"],
    ["iso", "ISO/IEC 55001 Advanced Access", "ISO/IEC 55001"],
    ["iso", "Advanced Access ISO/IEC 20000-1", "ISO/IEC 20000-1"],
    ["iso", "ISO 10303-108:2005 CD-ROM Ed 1", "ISO 10303-108:2005"],
    ["iso", "ISO/IEC 27001:2022 - SME", "ISO/IEC 27001:2022"],
    ["iso", "ISO/IEC T0-4:2010 Ed 1", "ISO/IEC TR 0-4:2010"],
    ["iso", "ISO/IEC T2:2012 ED1", "ISO/IEC TR 2:2012"],
    ["iso", "ISO 22301 Features and benefits-2016", "ISO 22301"],
    ["iso", "ISO 9001:2000 Insight Guidance CD", "ISO 9001:2000"],
    ["csa", "CSA B44.1-11/ASME A17.5:2011", "ASME A17.5/CSA B44.1-2011"],
    ["csa", "CSA B44.9:23/ASME A17.9-2023", "ASME A17.9/CSA B44.9-2023"],
  ];
  for (const [flavor, input, rendered] of rows) {
    const impl = grammarImplementation(flavor)!;
    assert.equal(impl.parse(input).toHuman(), rendered, `${flavor}: ${input}`);
  }
});
