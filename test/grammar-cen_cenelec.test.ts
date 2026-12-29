import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";
import { preprocessCenCenelec } from "../src/flavors/cen_cenelec/implementation.js";

// cen_cenelec — 187 corpus rows, CLEAN since pubid#416 taught the
// reference (and this port) the compact fragment spelling
// "EN 60038/A1 FRAG2".

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

test("every cen_cenelec corpus case passes through the grammar", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("cen_cenelec")!;
  const impl = grammarImplementation("cen_cenelec")!;
  assert.ok(impl, "cen_cenelec is grammar-backed");
  const pending = PendingRegistry.load("conformance/pending.yaml");
  const report = runFlavor("cen_cenelec", payloads, impl, pending);
  assert.equal(report.failures.length, 0, report.failures.slice(0, 10).join("; "));
  // Clean since the compact fragment spelling landed (pubid#416).
  assert.equal(report.outcome, "pass");
  assert.equal(report.cases + report.pending, payloads.cases.length - report.errors);
  assert.equal(report.pending, 0);
  assert.equal(report.pendingSatisfied.length, 0, report.pendingSatisfied.join("; "));
});

test("cen_cenelec parses open-ended beyond the corpus", () => {
  const impl = grammarImplementation("cen_cenelec")!;
  // Plain documents across the type family.
  assert.equal(impl.parse("EN 10160:1999").toHuman(), "EN 10160:1999");
  assert.equal(impl.parse("CWA 14050-21:2000").toHuman(), "CWA 14050-21:2000");
  assert.equal(impl.parse("HD 1215-2:1988").toHuman(), "HD 1215-2:1988");
  assert.equal(impl.parse("ENV 1613:1995").toHuman(), "ENV 1613:1995");
  // Copublished TR/TS keep the slash-joined publisher and type.
  assert.equal(impl.parse("CEN/CLC/TR 17602-80-12:2021").toHuman(), "CEN/CLC/TR 17602-80-12:2021");
  // Draft stages serialize as one code.
  assert.deepEqual(impl.parse("prEN 1234:2020").toHash(), {
    _type: "pubid:cencenelec:european-norm",
    number: "1234",
    year: "2020",
    stage: "pren",
  });
  // Supplements: slash standalone, plus consolidated.
  assert.equal(impl.parse("EN 13250:2000/A1:2005").toHuman(), "EN 13250:2000/A1:2005");
  assert.equal(impl.parse("EN 13254:2000/AC:2016-11").toHuman(), "EN 13254:2000/AC:2016-11");
  assert.equal(impl.parse("EN 285:2015+A1:2021").toHuman(), "EN 285:2015+A1:2021");
  // Adoptions carry the adopted iso/iec document; the implicit IEC
  // adoption maps the 60000-79999 number range.
  assert.equal(impl.parse("CEN ISO/TS 21003-7:2008").toHuman(), "CEN ISO/TS 21003-7:2008");
  assert.equal(impl.parse("EN IEC 62115:2020").toHuman(), "EN IEC 62115:2020");
  const implicitHash = impl.parse("EN 60038").toHash() as { adopted?: { _type?: string } };
  assert.equal(implicitHash["adopted"]?.["_type"], "pubid:iec:international-standard");
  // URNs: supplement markers, plus markers, adoption bodies.
  assert.equal(
    impl.parse("EN 13250:2000/A1:2005").toUrn(),
    "urn:cen:en:13250:2000:amd:1:2005",
  );
  assert.equal(
    impl.parse("EN 285:2015+A1:2021").toUrn(),
    "urn:cen:en:285:2015:plus:amd:1:2021",
  );
  assert.equal(
    impl.parse("CEN ISO/TS 21003-7:2008").toUrn(),
    "urn:cen:cen:iso:ts:21003-7:2008",
  );
});

test("cen_cenelec rejects non-identifiers", () => {
  const impl = grammarImplementation("cen_cenelec")!;
  // "EN" alone parses (a publisher-only id, like Ruby); a foreign
  // publisher or junk rejects.
  assert.doesNotThrow(() => impl.parse("EN"));
  assert.throws(() => impl.parse("ISO 1234"));
  assert.throws(() => impl.parse("NONSENSE 123"));
  // The sheet and the dotted part belong to a harmonization document
  // alone (the gem's guard_hd_faces!).
  assert.throws(() => impl.parse("EN 120 S1:2003"));
  assert.throws(() => impl.parse("EN 384.7.711:2003"));
});

test("cen_cenelec reads the HD sheet and the dotted part (pubid#826)", () => {
  const impl = grammarImplementation("cen_cenelec")!;
  // The sheet is the ordinal between the number and the year.
  assert.equal(impl.parse("HD 629.1 S3:2019").toHuman(), "HD 629.1 S3:2019");
  assert.equal(
    impl.parse("HD 629.1 S3:2019").toUrn(),
    "urn:cen:hd:629-1:sheet:3:2019",
  );
  // The dotted harmonization part keeps its separator.
  assert.equal(impl.parse("HD 384.7.711 S1:2003").toHuman(), "HD 384.7.711 S1:2003");
  const hash = impl.parse("HD 384.7.711 S1:2003").toHash() as Record<string, unknown>;
  assert.equal(hash["part"], "7.711");
  assert.equal(hash["part_separator"], ".");
});

test("cen_cenelec parses the interpretation sheet and the FprAB suffix (pubid#865, #866)", () => {
  const impl = grammarImplementation("cen_cenelec")!;
  // The interpretation sheet prints with "/" or " " and ":" or "-".
  assert.equal(
    impl.parse("CLC/TS 50131-2-8:2012/IS1:2014").toHuman(),
    "CLC/TS 50131-2-8:2012/IS1:2014",
  );
  assert.equal(
    impl.parse("CLC/TS 50131-2-8:2012 IS1:2014").toHuman(),
    "CLC/TS 50131-2-8:2012 IS1:2014",
  );
  assert.equal(
    impl.parse("CLC/TS 50131-2-8:2012 IS1-2014").toHuman(),
    "CLC/TS 50131-2-8:2012 IS1-2014",
  );
  assert.deepEqual(impl.parse("CLC/TS 50131-2-8:2012/IS1:2014").toHash(), {
    _type: "pubid:cencenelec:technical-specification",
    number: "50131",
    part: "2-8",
    year: "2012",
    publisher: "CLC",
    interpretation_sheet: "1",
    interpretation_sheet_year: "2014",
  });
  assert.equal(
    impl.parse("CLC/TS 50131-2-8:2012/IS1:2014").toUrn(),
    "urn:cen:clc:50131-2-8:2012:is:1:2014",
  );
  // The draft-amendment suffix: Fpr/pr + designator, optional year.
  assert.equal(impl.parse("EN 55013:2013/FprAB:2015").toHuman(), "EN 55013:2013/FprAB:2015");
  assert.equal(impl.parse("EN 55013:2013 FprAB").toHuman(), "EN 55013:2013 FprAB");
  assert.equal(impl.parse("EN 285:2015/FprA1").toHuman(), "EN 285:2015/FprA1");
  assert.deepEqual(impl.parse("EN 55013:2013/FprAB:2015").toHash(), {
    _type: "pubid:cencenelec:european-norm",
    number: "55013",
    year: "2013",
    draft_amendment_stage: "Fpr",
    draft_amendment_number: "AB",
    draft_amendment_year: "2015",
  });
  assert.equal(
    impl.parse("EN 55013:2013/FprAB:2015").toUrn(),
    "urn:cen:en:55013:2013:amd:AB:2015:stage.final_proposal",
  );
});

test("cen_cenelec folds the catalogue source-designation tail onto the adoption (pubid#920)", () => {
  const impl = grammarImplementation("cen_cenelec")!;
  const input = "CEN ISO/TS 15694 (ISO/TS 15694:2004) AS";
  const id = impl.parse(input);
  assert.equal(id.toHuman(), "CEN ISO/TS 15694:2004");
  assert.deepEqual(id.toHash(), impl.parse("CEN ISO/TS 15694:2004").toHash());
  const hash = id.toHash();
  assert.equal(hash["_type"], "pubid:cencenelec:adopted-european-norm");
  assert.equal((hash["adopted"] as Record<string, unknown>)["_type"], "pubid:iso:technical-specification");
  assert.equal((hash["adopted"] as Record<string, unknown>)["year"], "2004");
  assert.equal(id.toUrn(), "urn:cen:cen:iso:ts:15694:2004");
  // A designation that already carries its year keeps it; a year-less
  // source drops its tail alone.
  assert.equal(
    impl.parse("CEN ISO/TS 15694:2004 (ISO/TS 15694:2004) AS").toHuman(),
    "CEN ISO/TS 15694:2004",
  );
  assert.equal(impl.parse("CEN ISO/TS 15694 (ISO/TS 15694) AS").toHuman(), "CEN ISO/TS 15694");
  // An unrelated parenthetical tail is left to the grammar.
  assert.equal(preprocessCenCenelec("HD 60364-8-82 (AS BS 7671)"), "HD 60364-8-82 (AS BS 7671)");
});
