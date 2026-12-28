import { describe, it, expect } from "vitest";

// The wasm arrives as a CompiledWasm module import — workerd compiles
// it at graph load (wrangler.worker.jsonc's rule) and the import
// yields the WebAssembly.Module the entry passes to `initialize()`.
// Production Workers declare the same rule in their own wrangler
// config (the *.wasm module declaration lives in wasm-module.d.ts).
import parsanolWasm from "../../node_modules/parsanol/vendor/parsanol-web/parsanol_bg.wasm";

import { nistWorkerGrammarImplementation } from "../../src/flavors/nist/worker.js";
import { ieeeWorkerGrammarImplementation } from "../../src/flavors/ieee/worker.js";
import { oimlWorkerGrammarImplementation } from "../../src/flavors/oiml/worker.js";
import { bsiWorkerGrammarImplementation } from "../../src/flavors/bsi/worker.js";
import { cenCenelecWorkerGrammarImplementation } from "../../src/flavors/cen_cenelec/worker.js";
import { csaWorkerGrammarImplementation } from "../../src/flavors/csa/worker.js";
import { gostWorkerGrammarImplementation } from "../../src/flavors/gost/worker.js";
import { evsWorkerGrammarImplementation } from "../../src/flavors/evs/worker.js";
import { iecWorkerGrammarImplementation } from "../../src/flavors/iec/worker.js";
import { jisWorkerGrammarImplementation } from "../../src/flavors/jis/worker.js";
import { apiWorkerGrammarImplementation } from "../../src/flavors/api/worker.js";
import { ashraeWorkerGrammarImplementation } from "../../src/flavors/ashrae/worker.js";
import { asmeWorkerGrammarImplementation } from "../../src/flavors/asme/worker.js";
import { astmWorkerGrammarImplementation } from "../../src/flavors/astm/worker.js";
import { calconnectWorkerGrammarImplementation } from "../../src/flavors/calconnect/worker.js";
import { cieWorkerGrammarImplementation } from "../../src/flavors/cie/worker.js";
import { eascWorkerGrammarImplementation } from "../../src/flavors/easc/worker.js";
import { ecmaWorkerGrammarImplementation } from "../../src/flavors/ecma/worker.js";
import { etsiWorkerGrammarImplementation } from "../../src/flavors/etsi/worker.js";
import { ccsdsWorkerGrammarImplementation } from "../../src/flavors/ccsds/worker.js";
import { gbWorkerGrammarImplementation } from "../../src/flavors/gb/worker.js";
import { ialaWorkerGrammarImplementation } from "../../src/flavors/iala/worker.js";
import { ianaWorkerGrammarImplementation } from "../../src/flavors/iana/worker.js";
import { idfWorkerGrammarImplementation } from "../../src/flavors/idf/worker.js";
import { ietfWorkerGrammarImplementation } from "../../src/flavors/ietf/worker.js";
import { ituWorkerGrammarImplementation } from "../../src/flavors/itu/worker.js";
import { ihoWorkerGrammarImplementation } from "../../src/flavors/iho/worker.js";
import { jcgmWorkerGrammarImplementation } from "../../src/flavors/jcgm/worker.js";
import { oasisWorkerGrammarImplementation } from "../../src/flavors/oasis/worker.js";
import { ogcWorkerGrammarImplementation } from "../../src/flavors/ogc/worker.js";
import { omgWorkerGrammarImplementation } from "../../src/flavors/omg/worker.js";
import { plateauWorkerGrammarImplementation } from "../../src/flavors/plateau/worker.js";
import { saeWorkerGrammarImplementation } from "../../src/flavors/sae/worker.js";
import { tgppWorkerGrammarImplementation } from "../../src/flavors/tgpp/worker.js";
import { w3cWorkerGrammarImplementation } from "../../src/flavors/w3c/worker.js";
import { xsfWorkerGrammarImplementation } from "../../src/flavors/xsf/worker.js";
import { workerForeignResolver } from "../../src/flavors/worker-registry.js";
import { laneKeysOf, supplementUndatedNorm } from "../../src/lane-keys.js";
import type { FlavorImplementation } from "../../src/conformance/implementation.js";

// The issue #232 acceptance: the three flavors blocked on node:fs parse
// inside a worker (no nodejs_compat) through the new entries.

describe("worker parse (pubid-ts#232)", () => {
  it("parses NIST SP 800-53r5 through the nist worker entry", async () => {
    const nist = await nistWorkerGrammarImplementation(parsanolWasm);
    const id = nist.parse("NIST SP 800-53r5");
    expect(id.toHuman()).toBe("NIST SP 800-53r5");
  });

  it("parses IEEE Std 802.3-2022 through the ieee worker entry", async () => {
    const ieee = await ieeeWorkerGrammarImplementation({ wasm: parsanolWasm });
    const id = ieee.parse("IEEE Std 802.3-2022");
    expect(id.toHuman()).toBe("IEEE Std 802.3-2022");
  });

  it("parses an IEEE id with an ANSI adoption as an adopted standard", async () => {
    const ieee = await ieeeWorkerGrammarImplementation({ wasm: parsanolWasm });
    const id = ieee.parse("IEEE Std 144-1971 (ANSI C37.24-1971)");
    expect(id.toHash()["_type"]).toBe("pubid:ieee:adopted-standard");
    expect(laneKeysOf(id).undated).toBe("IEEESTD144(ANSIC37.24)");
  });

  it("parses an OIML bulletin through the oiml worker entry", async () => {
    const oiml = (await workerForeignResolver(parsanolWasm))("oiml")!;
    const id = oiml.parse("OIML Bulletin 1960-01-01");
    expect(id.toHash()).toMatchObject({ _type: "pubid:oiml:bulletin", number: "01", year: "1960", sequence: "01" });
  });

  it("parses OIML R 49-1:2024 through the oiml worker entry (artifact lane)", async () => {
    const oiml = (await workerForeignResolver(parsanolWasm))("oiml")!;
    const id = oiml.parse("OIML R 49-1:2024");
    expect(id.toHuman()).toBe("OIML R 49-1:2024");
  });

  it("routes the co-published ISO side through the parg-free iso entry", async () => {
    const oiml = (await workerForeignResolver(parsanolWasm))("oiml")!;
    const id = oiml.parse("ISO 4064-1:2024|OIML R 49-1:2024");
    expect(id.toHuman()).toContain("OIML");
    expect(id.toHuman()).toContain("ISO");
  });
});

// The issue #236 acceptance: the shared-builder family (bsi,
// cen_cenelec, csa, gost) and its dependent (evs) — the flavors whose
// node barrel reached parg/runtime.js through the central
// grammarImplementation — parse inside a worker through the
// worker-safe registry. The adopted forms below are the ones that
// route FOREIGN (bsi→iso, cen→iso, csa→iso/iec, gost→iso, evs→cen→iso);
// the examples are attested in pubid-testsuite origin/main 4d185d8.
describe("worker parse, shared builders (pubid-ts#236)", () => {
  it("parses bsi plain and adopted identifiers (artifact lane)", async () => {
    const bsi = (await workerForeignResolver(parsanolWasm))("bsi")!;
    expect(bsi.parse("BS 10005:1995").toHuman()).toBe("BS 10005:1995");
    // The adopted form routes through tryForeign → the worker iso entry.
    expect(bsi.parse("BS EN ISO 105-B06:2020").toHuman())
      .toBe("BS EN ISO 105-B06:2020");
    // The HD sheet passes through the same CEN-adoption routing
    // (pubid#826).
    expect(bsi.parse("BS HD 629.1 S3:2019").toHuman())
      .toBe("BS HD 629.1 S3:2019");
  });

  it("keeps the slash supplement of a bare foreign designation in bsi", async () => {
    const bsi = (await workerForeignResolver(parsanolWasm))("bsi")!;
    const id = bsi.parse("IEC 62841-4-1:2017/AMD1:2024");
    expect(id.toHash()["_type"]).toBe("pubid:iec:amendment");
    expect(id.toHuman()).toBe("IEC 62841-4-1:2017/AMD1:2024");
  });

  it("parses cen_cenelec plain and adopted identifiers (artifact lane)", async () => {
    const cen = (await workerForeignResolver(parsanolWasm))("cen_cenelec")!;
    expect(cen.parse("EN 10160:1999").toHuman()).toBe("EN 10160:1999");
    expect(cen.parse("EN ISO 11140-3:2009").toHuman())
      .toBe("EN ISO 11140-3:2009");
    // The HD sheet and the dotted harmonization part (pubid#826).
    expect(cen.parse("HD 629.1 S3:2019").toHuman()).toBe("HD 629.1 S3:2019");
    expect(cen.parse("HD 384.7.711 S1:2003").toHuman())
      .toBe("HD 384.7.711 S1:2003");
  });

  it("parses csa plain and adopted identifiers (artifact lane)", async () => {
    const csa = (await workerForeignResolver(parsanolWasm))("csa")!;
    expect(csa.parse("CSA B149.1:20").toHuman()).toBe("CSA B149.1:20");
    expect(csa.parse("CSA ISO/IEC 8824-1:22").toHuman())
      .toBe("CSA ISO/IEC 8824-1:22");
  });

  it("parses gost plain and foreign-adoption identifiers (artifact lane)", async () => {
    const gost = (await workerForeignResolver(parsanolWasm))("gost")!;
    expect(gost.parse("GOST 14946-82").toHuman()).toBe("GOST 14946-82");
    expect(gost.parse("GOST 31425.2-2025/ISO 9902-2:2001").toHuman())
      .toBe("GOST 31425.2-2025/ISO 9902-2:2001");
    // The exact production fact-check query (the #236 remainder
    // comment, 2026-11-30): "GOST R ISO 901" answered no_grammar on
    // the workers runtime — the entry must answer parse_ok for it and
    // for the year-bearing R-prefixed adoption.
    expect(gost.parse("GOST R ISO 901").toHuman()).toBe("GOST R ISO 901");
    expect(gost.parse("GOST R ISO 9001-2015").toHuman())
      .toBe("GOST R ISO 9001-2015");
  });

  it("parses evs national adoption and plain identifiers (artifact lane)", async () => {
    const evs = (await workerForeignResolver(parsanolWasm))("evs")!;
    expect(evs.parse("EVS-EN ISO 14001:2026").toHuman())
      .toBe("EVS-EN ISO 14001:2026");
    expect(evs.parse("EVS 811:2018 et-en").toHuman()).toBe("EVS 811:2018 et-en");
  });

  // The evs residual faces (pubid#826 / grammar#176): the EVS-level
  // supplements are one ordered run — the national annex interleaves
  // among the amendments — and the CEN spine reads the HD sheet.
  it("parses the evs supplement run and the HD sheet (artifact lane)", async () => {
    const evs = (await workerForeignResolver(parsanolWasm))("evs")!;
    expect(evs.parse("EVS-EN 1993-1-4:2006+A1+NA+A2:2021").toHuman())
      .toBe("EVS-EN 1993-1-4:2006+A1+NA+A2:2021");
    expect(evs.parse("EVS-EN 1993-1-4:2006+A1+NA+A2:2021").toUrn())
      .toBe("urn:evs:en:1993-1-4:2006:plus:amd:1:na:plus:amd:2:2021");
    expect(evs.parse("EVS-EN 1993-1-1:2005+NA:2010").toHuman())
      .toBe("EVS-EN 1993-1-1:2005+NA:2010");
    expect(evs.parse("EVS-HD 120 S1:2003").toHuman()).toBe("EVS-HD 120 S1:2003");
  });

  // The evs 0.4.0 designation set (pubid#823 / grammar#173): the pure-TS
  // engine carries the three rule changes, so the worker entry parses the
  // joint ISO/IEC org and the supplement faces a direct adoption carries
  // itself — the same accept/reject the baked artifact makes.
  it("parses the evs direct-adoption supplement faces (artifact lane)", async () => {
    const evs = (await workerForeignResolver(parsanolWasm))("evs")!;
    expect(evs.parse("EVS-ISO/IEC 20000-1:2013").toHuman())
      .toBe("EVS-ISO/IEC 20000-1:2013");
    expect(evs.parse("EVS-ISO 28000:2022+A1:2024").toUrn())
      .toBe("urn:evs:iso:28000:2022:plus:amd:1:2024");
    expect(evs.parse("EVS-ISO 28000:2022/AC:2024").toUrn())
      .toBe("urn:evs:iso:28000:2022:cor:2024");
    // The space spelling belongs to AMD alone.
    expect(() => evs.parse("EVS-ISO 28000:2022 A1:2024")).toThrow();
  });
});

// The #236 remainder (the 2026-11-30 production fact-check): the
// deployed worker answered no_grammar for gost and evs because the
// wiring it loaded predated their substrate-backed entries. The other
// wiring a worker consumer can take is the registry alone — one
// import, every worker-available flavor resolved from it — so the
// receipts below boot `workerForeignResolver()` in workerd and parse
// the shared-builder family through it. A no_grammar for these
// flavors is impossible on either wiring path after this.
describe("worker parse through the shared registry (#236 remainder)", () => {
  it("resolves and parses the shared-builder family from one import", async () => {
    const resolve = await workerForeignResolver(parsanolWasm);
    const rows: [string, string][] = [
      ["bsi", "BS EN ISO 105-B06:2020"],
      ["cen_cenelec", "EN ISO 11140-3:2009"],
      ["csa", "CSA ISO/IEC 8824-1:22"],
      // The exact production fact-check query.
      ["gost", "GOST R ISO 901"],
      ["evs", "EVS-EN ISO 14001:2026"],
    ];
    for (const [flavor, input] of rows) {
      const impl = resolve(flavor);
      expect(impl, `the registry must carry ${flavor}`).toBeDefined();
      expect(impl!.parse(input).toHuman(), `${flavor} must answer parse_ok`)
        .toBe(input);
    }
  });
});

// relaton-api-js#188: the lane keys derive inside a worker from the
// import-free lane-keys module, over a worker-entry identifier.
describe("worker lane keys (relaton-api-js#188)", () => {
  it("derives the dated, undated and all_parts keys", async () => {
    const iec = await iecWorkerGrammarImplementation(parsanolWasm);
    const id = iec.parse("IEC 60601-1-10:2013/AMD1:2016");
    expect(laneKeysOf(id)).toEqual({
      dated: "IEC60601-1-10:2013/AMD1:2016",
      undated: "IEC60601-1-10/AMD1",
      all_parts: "IEC60601/AMD1",
    });
  });

  it.each([
    ["IEC 60079-11/COR1/FRAGF ED7", "IEC 60079-11/COR1/FRAGF ED7", "IEC60079-11/COR1/FRAGFED7"],
    ["IEC 62459/COR1/FRAGF ED1", "IEC 62459/COR1/FRAGF ED1", "IEC62459/COR1/FRAGFED1"],
    ["IEC 60079-11/COR1/FRAGCF ED7", "IEC 60079-11/COR1/FRAGCF ED7", "IEC60079-11/COR1/FRAGCFED7"],
  ])("parses the letter-coded corrigendum fragment %s as the node entry does", async (input, human, dated) => {
    const id = (await iecWorkerGrammarImplementation()).parse(input);
    expect(id.toHuman()).toBe(human);
    expect(laneKeysOf(id).dated).toBe(dated);
  });

  it("keeps the 3GPP prefix in the tgpp keys", async () => {
    const tgpp = await tgppWorkerGrammarImplementation(parsanolWasm);
    const id = tgpp.parse("3GPP TR 21.905:REL-10/10.0.0");
    expect(id.toHuman()).toBe("TR 21.905:REL-10/10.0.0");
    expect(laneKeysOf(id)).toEqual({
      dated: "3GPPTR21.905:REL-10/10.0.0",
      undated: "3GPPTR21.905:REL-10/10.0.0",
      all_parts: "3GPPTR21.905",
    });
  });

  const rubyRuleRows: [string, () => Promise<FlavorImplementation>, string, string, string][] = [
    ["gost", async () => (await workerForeignResolver(parsanolWasm))("gost")!, "GOST 5724-75", "GOST5724", "GOST5724"],
    ["easc", () => eascWorkerGrammarImplementation(parsanolWasm), "ПМГ 02-93", "ПМГ02", "ПМГ02"],
    ["jis", () => jisWorkerGrammarImplementation(parsanolWasm), "JIS A 1016-1:2026", "JISA1016-1", "JISA1016"],
    ["w3c", () => w3cWorkerGrammarImplementation(parsanolWasm), "W3C CR-2dcontext-20121217", "W3CCR-2DCONTEXT", "W3CCR-2DCONTEXT"],
    ["nist", () => nistWorkerGrammarImplementation(parsanolWasm), "FIPS PUB 100-1e1991", "FIPSPUB100-1E1991", "FIPSPUB100-1"],
    [
      "ietf",
      () => ietfWorkerGrammarImplementation(parsanolWasm),
      "draft-richards-fake-draft-00",
      "DRAFT-RICHARDS-FAKE-DRAFT-00",
      "DRAFT-RICHARDS-FAKE-DRAFT",
    ],
    ["ccsds", () => ccsdsWorkerGrammarImplementation(parsanolWasm), "CCSDS 350.9-G-2", "CCSDS350.9-G-2", "CCSDS350-G"],
  ];
  for (const [flavor, workerGrammarImplementation, input, undated, allParts] of rubyRuleRows) {
    it(`derives the Ruby exclude(:year) and to_all_parts keys of ${input} (${flavor})`, async () => {
      const implementation = await workerGrammarImplementation();
      const keys = laneKeysOf(implementation.parse(input));
      expect([keys.undated, keys.all_parts]).toEqual([undated, allParts]);
    });
  }
});

// The index-gap wave (pubid-grammar PR #187): the five widened artifacts
// parse their real dataset spellings through the worker entries, and the
// new wire keys reach the models on the worker lane exactly as on the
// node lane (test/index-gap-wave.test.ts is the node-side twin).
describe("worker parse, the widened index-gap artifacts", () => {
  it("parses the itu spaced Report revision and the spelled Corrigendum", async () => {
    const itu = await ituWorkerGrammarImplementation(parsanolWasm);
    // The /pub/R-REP page spelling: the space before the dash is not
    // captured, so both faces are the same identifier.
    const spaced = itu.parse("Report ITU-R F.2060 -0");
    expect(spaced.toHuman()).toBe("Report ITU-R F.2060-0");
    expect(spaced.toHash()).toEqual(itu.parse("Report ITU-R F.2060-0").toHash());
    // The word binds under supplement_type beside "Cor."/"Cor".
    const corrigendum = itu.parse("ITU-R SM.1448 Corrigendum 1");
    expect(corrigendum.toHash()["_type"]).toBe("pubid:itu:corrigendum");
    expect(corrigendum.toHash()["number"]).toBe("1");
    expect(corrigendum.toHuman()).toBe("ITU-R SM.1448 Cor. 1");
  });

  it("peels the iec third supplement layer into the fragment chain", async () => {
    const iec = await iecWorkerGrammarImplementation(parsanolWasm);
    const id = iec.parse("IEC 60335-2-27/AMD2/COR1/FRAGF ED5");
    const hash = id.toHash() as Record<string, any>;
    expect(hash["_type"]).toBe("pubid:iec:fragment-identifier");
    expect(hash["fragment_number"]).toBe("F");
    expect(hash["edition"]).toBe("5");
    expect(hash["base"]["_type"]).toBe("pubid:iec:corrigendum");
    expect(hash["base"]["base"]["_type"]).toBe("pubid:iec:amendment");
    expect(id.toHuman()).toBe("IEC 60335-2-27/AMD2/COR1/FRAGF ED5");
  });

  it("carries the sae 0.3.0 wire keys into the model", async () => {
    const sae = await saeWorkerGrammarImplementation(parsanolWasm);
    const rows: [string, Record<string, unknown>][] = [
      ["SAE AS1946SUP1A", { supplement: "1", supplement_revision: "A" }],
      ["SAE AS9000-APPNDX1A", { appendix: "1", appendix_revision: "A" }],
      [
        "SAE AMS03_28PT1A",
        { material_number: "28", material_part: "1", material_part_revision: "A" },
      ],
      // The certified-power project code folds into the number, as in the gem.
      ["SAE CPCG1_13MYVIPER", { number: "1_13MYVIPER" }],
      ["SAE ARP4102/5SECT1", { part: "5", section: "1" }],
      ["SAE ARP4102/7_APXA", { part: "7", mark: "APXA" }],
      ["SAE B-92.1/96", { number: "92.1", part: "96" }],
    ];
    for (const [input, fields] of rows) {
      const hash = sae.parse(input).toHash() as Record<string, unknown>;
      expect(hash, input).toMatchObject(fields);
      expect(sae.parse(input).toHuman(), input).toBe(input);
    }
  });

  it("parses the evs ETS, ISP and IS faces with their fields", async () => {
    const resolve = await workerForeignResolver(parsanolWasm);
    const evs = resolve("evs")!;
    const ets = evs.parse("EVS-ETS 300 049-1 ed.1:1994");
    expect(ets.toHash()["_type"]).toBe("pubid:evs:international-adoption");
    expect(ets.toHash()["intl_org"]).toBe("ETS");
    expect(ets.toHash()).toMatchObject({ number: "300 049", part: "1", edition: "1", year: "1994" });
    expect(ets.toHuman()).toBe("EVS-ETS 300 049-1 ed.1:1994");
    const isp = evs.parse("EVS-EN ISP 10607-1:1999");
    expect(isp.toHash()).toMatchObject({ intl_org: "EN ISP", number: "10607", part: "1", year: "1999" });
    const plain = evs.parse("EVS 1991-4:2003");
    expect(plain.toHash()).toMatchObject({ number: "1991", part: "4", year: "2003" });
    const is = evs.parse("EVS-EN 50131-1:2006/IS1:2009");
    expect((is.toHash() as Record<string, any>)["supplements"][0]).toEqual({
      kind: "IS",
      separator: "/",
      number: "1",
      year: "2009",
    });
    expect(is.toHuman()).toBe("EVS-EN 50131-1:2006/IS1:2009");
  });

  it("carries the bsi word-form divisions into the model", async () => {
    const resolve = await workerForeignResolver(parsanolWasm);
    const bsi = resolve("bsi")!;
    const group = bsi.parse("BS 4727-1:Group 09:1991");
    expect(group.toHash()).toMatchObject({ group_id: "09", part: "1" });
    expect(group.toHuman()).toBe("BS 4727-1:Group 09:1991");
    expect(bsi.parse("BS 5415:Part 1:1976").toHash()).toMatchObject({ part_id: "1" });
    expect(bsi.parse("BS 5415:Part 1:1976").toHuman()).toBe("BS 5415:Part 1:1976");
    expect(bsi.parse("BS 142:Part 1:Section 1.4:1983").toHash()).toMatchObject({
      part_id: "1",
      section_id: "1.4",
    });
    expect(bsi.parse("BS 1000[633/635]:1985").toHash()).toMatchObject({
      iteration: "633/635",
    });
    expect(bsi.parse("BS 3951-2-2.3:1983").toHash()).toMatchObject({
      part: "2",
      subpart: "2.3",
    });
  });

  it("parses the supplement query forms with no supplement year and keys them as the stored forms", async () => {
    const resolve = await workerForeignResolver(parsanolWasm);
    const rows: Array<[string, string, string, string]> = [
      ["cen_cenelec", "EN 13250/A1", "EN 13250:2000/A1:2005", "EN13250/A1"],
      ["bsi", "BS 7671+A2", "BS 7671:2018+A2:2022", "BS7671+A2"],
      ["evs", "EVS 807+A1+A2", "EVS 807:2016+A1+A2:2022", "EVS807+A1+A2"],
    ];
    for (const [flavor, query, stored, key] of rows) {
      const implementation = resolve(flavor)!;
      expect(supplementUndatedNorm(implementation.parse(query)), query).toBe(key);
      expect(supplementUndatedNorm(implementation.parse(stored)), stored).toBe(key);
    }
  });
});

// relaton-api-js#188: from 0.1.71 the node entry of each substrate
// flavor loads parg/runtime.js (node:fs). Each flavor below parses in
// workerd through its own worker entry: the bundled artifact over
// parsanol's browser engine, the same artifact the node entry runs.
describe("worker parse, artifact entries (relaton-api-js#188)", () => {
  const rows: [string, (wasm: typeof parsanolWasm) => Promise<FlavorImplementation>, string][] = [
    ["api", apiWorkerGrammarImplementation, "API BULL 1178"],
    ["ashrae", ashraeWorkerGrammarImplementation, "ASHRAE Standard 140-2007: Addenda Supplement"],
    ["asme", asmeWorkerGrammarImplementation, "API 579-2 /ASME PTB-14-2009"],
    ["astm", astmWorkerGrammarImplementation, "ADJF3504-EA"],
    ["calconnect", calconnectWorkerGrammarImplementation, "CC 11001:2024"],
    ["cie", cieWorkerGrammarImplementation, "CIE 198-SP1.1:2011,198-SP1.2:2011,198-SP1.3:2011,198-SP1.4:2011"],
    ["easc", eascWorkerGrammarImplementation, "ПМГ 02-2008"],
    ["ecma", ecmaWorkerGrammarImplementation, "ECMA MEM/1962"],
    ["ccsds", ccsdsWorkerGrammarImplementation, "CCSDS 350.9-G-2"],
    ["etsi", etsiWorkerGrammarImplementation, "ETSI ETR 108/A1 ed.1 (1995-08)"],
    ["gb", gbWorkerGrammarImplementation, "GB/T 5606 (all parts)"],
    ["iala", ialaWorkerGrammarImplementation, "IALA G1045 Annex Ed 1"],
    ["iana", ianaWorkerGrammarImplementation, "IANA _6lowpan-parameters"],
    ["idf", idfWorkerGrammarImplementation, "IDF 140-1:2007/AMD 1:2012"],
    ["ietf", ietfWorkerGrammarImplementation, "RFC 8446"],
    ["itu", ituWorkerGrammarImplementation, "ITU-T X.509"],
    ["itu", ituWorkerGrammarImplementation, "ITU-R BO.1073-1"],
    ["iho", ihoWorkerGrammarImplementation, "IHO B-1 1.0.0"],
    ["jcgm", jcgmWorkerGrammarImplementation, "JCGM 100:2008/Amd 1"],
    ["oasis", oasisWorkerGrammarImplementation, "OASIS AkomaNtosoCore-v1.0-Pt2-Specifications"],
    ["ogc", ogcWorkerGrammarImplementation, "01-009a"],
    ["omg", omgWorkerGrammarImplementation, "OMG AMI4CCM 1.0"],
    ["plateau", plateauWorkerGrammarImplementation, "PLATEAU Handbook #00 第1.0版"],
    ["sae", saeWorkerGrammarImplementation, "SAE AMS-QQ-A-250/4B"],
    ["tgpp", tgppWorkerGrammarImplementation, "TR 00.01U:UMTS/3.0.0"],
    ["w3c", w3cWorkerGrammarImplementation, "W3C CR-exi-20091208"],
    ["xsf", xsfWorkerGrammarImplementation, "XEP 0001"],
  ];
  for (const [flavor, workerGrammarImplementation, input] of rows) {
    it(`parses ${input} through the ${flavor} worker entry`, async () => {
      const implementation = await workerGrammarImplementation(parsanolWasm);
      expect(implementation.parse(input).toHuman()).toBe(input);
    });
  }
});
