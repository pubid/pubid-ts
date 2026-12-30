import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";

// iso — 7,630 corpus rows, the largest single flavor. Clean: the
// subgroup scalar and the supplement context propagation mirror the
// gem, and the remaining unparsed-fixture debt rows (CEN/TS 15370-1,
// EN 12643, ISO/IEC Directives JTC 1 Supplement) are reference defects
// tracked in tests/iso/_debt.yaml, not pends.

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

test("every iso corpus case passes through the grammar", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("iso")!;
  const impl = grammarImplementation("iso")!;
  assert.ok(impl, "iso is grammar-backed");
  const pending = PendingRegistry.load("conformance/pending.yaml");
  const report = runFlavor("iso", payloads, impl, pending);
  assert.equal(report.failures.length, 0, report.failures.slice(0, 10).join("; "));
  assert.equal(report.outcome, "pass");
  assert.equal(report.cases, payloads.cases.length - report.errors);
  assert.ok(report.cases > 7500);
  assert.equal(report.pending, 0);
  // A pending case that passes must be unmarked.
  assert.equal(report.pendingSatisfied.length, 0, report.pendingSatisfied.join("; "));
});

test("iso parses open-ended beyond the corpus", () => {
  const impl = grammarImplementation("iso")!;
  // The update-codes normalizations: dotted supplement spellings and
  // long-form draft stages.
  assert.equal(impl.parse("ISO 10993-4:2002/Amd.1:2006").toHuman(), "ISO 10993-4:2002/Amd 1:2006");
  assert.equal(impl.parse("ISO/DIS TR 12181").toHuman(), "ISO/DTR 12181");
  assert.equal(impl.parse("ISO 1234/DIS Amd 1").toHuman(), "ISO 1234/DAM 1");
  // The DAD-pattern manual parse (the grammar treats "/" as a
  // copublisher separator).
  assert.deepEqual(impl.parse("ISO 2631/DAD 1:1987").toHash(), {
    _type: "pubid:iso:addendum",
    number: "1",
    year: "1987",
    stage: "dad",
    base: { _type: "pubid:iso:international-standard", number: "2631" },
  });
  // Cyrillic (Russian) identifiers normalize to Latin.
  assert.equal(impl.parse("ИСО/ТО 10303-11:1994").toHuman(), "ISO/TR 10303-11:1994");
  // Legacy ISO/R Recommendations.
  assert.equal(impl.parse("ISO/R 947:1969").toUrn(), "urn:iso:std:iso:r:947");
  // NSB stage prefixes.
  assert.equal(impl.parse("FprISO/IEC 17029").toHuman(), "ISO/IEC PRF 17029");
  // The undated-reference form drops the URN year slot.
  assert.equal(impl.parse("ISO 16634:--").toUrn(), "urn:iso:std:iso:16634");
  // Legacy 4-digit-year parts become dates.
  assert.deepEqual(impl.parse("ISO 4037-1979").toHash(), {
    _type: "pubid:iso:international-standard",
    number: "4037",
    year: "1979",
  });
  // Legacy slash parts normalize to dashes.
  assert.equal(impl.parse("ISO 5843/6").toHuman(), "ISO 5843-6");
  // The supplement renderer propagates its stage format to the base:
  // a nested amendment renders the short "AMD" under a staged "CD Cor"
  // top, the long "Amd" under an unstaged "Cor" top (mirrors Ruby).
  assert.equal(
    impl.parse("ISO/IEC 15938-7:2003/Amd 5:2010/CD Cor 1").toHuman(),
    "ISO/IEC 15938-7:2003/AMD 5:2010/CD Cor 1",
  );
  assert.equal(
    impl.parse("ISO/IEC 13818-1:2015/Amd 3:2016/Cor 1:2017").toHuman(),
    "ISO/IEC 13818-1:2015/Amd 3:2016/Cor 1:2017",
  );
});

test("tc documents keep the publisher default off the wire (pubid#749)", () => {
  const impl = grammarImplementation("iso")!;
  // The ruby canonical hash omits the defaulted ISO publisher.
  assert.deepEqual(impl.parse("ISO/TC 184 N 100").toHash(), {
    _type: "pubid:iso:tc-document",
    number: "100",
    tc_type: "TC",
    tc_number: "184",
  });
  // The space-joined face renders the canonical slash join (the #118
  // tc_join capture stays a decode, never a spelling).
  assert.equal(impl.parse("ISO TC 46 N 3064").toHuman(), "ISO/TC 46 N 3064");
  // A non-ISO publisher emits.
  assert.deepEqual(impl.parse("IEC/TC 10 N 5").toHash(), {
    _type: "pubid:iso:tc-document",
    number: "5",
    publisher: "IEC",
    tc_type: "TC",
    tc_number: "10",
  });
  // from_hash of a default-published row renders the full face.
  const id = impl.parse("ISO/JTC 1 N 456");
  assert.equal(id.fromHash(id.toHash()).toHuman(), "ISO/JTC 1 N 456");
});

test("iso rejects non-identifiers", () => {
  const impl = grammarImplementation("iso")!;
  assert.throws(() => impl.parse("ISO"));
  assert.throws(() => impl.parse("ISO/IEC"));
  assert.throws(() => impl.parse("DIN 1234"));
  // The bare prefix + DAM shape decodes now (the ballot branch): the
  // update-code rewrite turns the DIS+Amd spelling into "ISO/DAM 1"
  // and the ruby oracle (Pubid::Iso.parse at main 33d41db4, post-#707)
  // parses it as the ballot decode "ISO 1/DAM 1" too.
  assert.equal(impl.parse("ISO/DIS Amd 1").toHuman(), "ISO 1/DAM 1");
  assert.throws(() => impl.parse("ISO 8601:2019 extra"));
  // The known reference defect — Ruby rejects it too.
  assert.throws(() => impl.parse("ISO/IEC DIR 1 + IEC SUP:2016-05-05-05"));
});

// The reseller print tails (pubid#918): the "(Rnn)" reaffirmation, the
// space-attached "(MM/YY)" half-date chain and the "+A<n>:<year>"
// consolidated amendment.
test("iso reads the (Rnn) reaffirmation tail (pubid#918)", () => {
  const impl = grammarImplementation("iso")!;
  const rows: [string, string, string, string | undefined][] = [
    ["ISO 10086-1:2000 (R05) Ed 1", "ISO 10086-1:2000 (R05)", "05", "1"],
    ["ISO 10303-44:2000 (R05) Ed 2", "ISO 10303-44:2000 (R05)", "05", "2"],
    ["ISO 15605:2000 Ed 1 (R10)", "ISO 15605:2000 (R10)", "10", "1"],
    ["ISO 1628-5:1998 (R07)", "ISO 1628-5:1998 (R07)", "07", undefined],
    ["ISO/IEC GUIDE28:2004 (R10)Ed 2", "ISO/IEC Guide 28:2004 (R10)", "10", "2"],
  ];
  for (const [input, canonical, digits, edition] of rows) {
    const id = impl.parse(input);
    const hash = id.toHash();
    assert.equal(hash["reaffirmation_year"], digits, input);
    assert.equal((hash["edition"] as Record<string, unknown> | undefined)?.["number"] ?? undefined, edition, input);
    assert.equal(id.toHuman(), canonical, input);
    assert.deepEqual(id.fromHash(hash).toHash(), hash, input);
  }
  // The canonical face re-parses to the same identity, and the marker is
  // identity-bearing (a reaffirmed document is not its bare twin).
  const reaffirmed = impl.parse("ISO 1628-5:1998 (R07)");
  assert.deepEqual(impl.parse(reaffirmed.toHuman()).toHash(), reaffirmed.toHash());
  assert.notDeepEqual(reaffirmed.toHash(), impl.parse("ISO 1628-5:1998").toHash());
  assert.equal(reaffirmed.toUrn(), impl.parse("ISO 1628-5:1998").toUrn());
  assert.equal(
    reaffirmed.toPubidUrn!(),
    "urn:pubid:iso:is:1628:part-5:year-1998:reaffirm-07",
  );
  // A four-digit reaffirmation year is kept verbatim.
  assert.equal(impl.parse("ISO 1628-5:1998 (R2007)").toHash()["reaffirmation_year"], "2007");
});

test("iso reads the space-attached (MM/YY) supplement chain (pubid#918)", () => {
  const impl = grammarImplementation("iso")!;
  const cor = impl.parse("ISO/IEC 14443-2 AMD 1 CORR 1 (11/07)");
  assert.equal(cor.toHuman(), "ISO/IEC 14443-2/Amd 1/Cor 1:2007-11");
  assert.deepEqual(cor.toHash(), impl.parse("ISO/IEC 14443-2/Amd 1/Cor 1:2007-11").toHash());
  assert.equal(cor.toHash()["_type"], "pubid:iso:corrigendum");
  assert.equal(cor.toHash()["year"], "2007");
  assert.equal(cor.toHash()["month"], "11");
  assert.equal(cor.toUrn(), "urn:iso:std:iso-iec:14443:-2:amd:1:v1:cor:1:2007:v1");

  const sup = impl.parse("ISO/IEC Guide 98-3 SUPP1 (11/08)");
  assert.equal(sup.toHuman(), "ISO/IEC Guide 98-3/Suppl 1:2008-11");
  assert.deepEqual(sup.toHash(), impl.parse("ISO/IEC Guide 98-3/Suppl 1:2008-11").toHash());
  assert.equal(sup.toHash()["_type"], "pubid:iso:supplement");
  assert.equal(sup.toUrn(), "urn:iso:std:iso-iec:guide:98:-3:sup:1:2008:v1");
});

test("iso builds the +A<n>:<year> consolidated identifier (pubid#918)", () => {
  const impl = grammarImplementation("iso")!;
  const rows: [string, string][] = [
    ["ISO 10033-1:2011+A1:2024", "ISO 10033-1:2011+AMD1:2024"],
    ["ISO 23233:2016+A1:2017", "ISO 23233:2016+AMD1:2017"],
    ["ISO 23233:2016+AMD1:2017", "ISO 23233:2016+AMD1:2017"],
    ["ISO 30134-2:2016+A1:2018", "ISO 30134-2:2016+AMD1:2018"],
  ];
  for (const [input, canonical] of rows) {
    const id = impl.parse(input);
    assert.equal(id.toHuman(), canonical, input);
    const hash = id.toHash();
    assert.equal(hash["_type"], "pubid:iso:consolidated-identifier", input);
    assert.deepEqual(
      (hash["identifiers"] as Record<string, unknown>[]).map((m) => m["_type"]),
      ["pubid:iso:international-standard", "pubid:iso:amendment"],
      input,
    );
    assert.equal(
      (hash["relations"] as Record<string, unknown>[])[0]?.["type"],
      "consolidates",
      input,
    );
    assert.deepEqual(impl.parse(canonical).toHash(), hash, input);
    assert.deepEqual(id.fromHash(hash).toHash(), hash, input);
  }
  const id = impl.parse("ISO 23233:2016+A1:2017");
  assert.equal(id.toUrn(), "urn:iso:std:iso:23233:amd:1:2017:v1");
  assert.equal(
    id.toPubidUrn!(),
    "urn:pubid:iso:consol:edges-consolidates-((iso:is:23233:year-2016)):ids-(iso:is:23233:year-2016),(iso:amd:1:year-2017)",
  );
  // A multi-layer tail carries each amendment with its own year.
  const multi = impl.parse("ISO 23233:2016+A1:2017+A2:2018");
  assert.equal(multi.toHuman(), "ISO 23233:2016+AMD1:2017+AMD2:2018");
  assert.equal(multi.toUrn(), "urn:iso:std:iso:23233:amd:1:2017:v1:amd:2:2018:v1");
  // The ISO/IEC joint row reads through the ISO flavor too.
  assert.equal(
    impl.parse("ISO/IEC 23090-18:2024+A1:2024").toHuman(),
    "ISO/IEC 23090-18:2024+AMD1:2024",
  );
});

test("a publisher-carried ISO document with copublishers round-trips through fromHash", () => {
  const impl = grammarImplementation("iso")!;
  for (const input of [
    "IEC/ISO AWI 63712",
    "IEC/ISO AWI 63712(E)",
    "IEC/ISO AWI TR 18157",
  ]) {
    const id = impl.parse(input);
    const hash = id.toHash();
    assert.equal(hash["publisher"], "IEC", input);
    assert.deepEqual(hash["copublishers"], ["ISO"], input);
    assert.deepEqual(id.fromHash(hash).toHash(), hash, input);
    assert.equal(id.fromHash(hash).toHuman(), input, input);
  }
});
