import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";

// aia — the AIA flavor (pubid#936): the National Aerospace Standards the
// NAS program administers and the association's own publications — the
// NAS/NASM/NAM/NA part standards, the MS military standards, the
// revisions, dash numbers, slash styles and ranges of the monthly
// NAS/NASM mailing memoranda, the AIA reports and specifications, and
// the joint AIA/NAS face.
//
// The face rows below are the gem's pass list
// (spec/fixtures/aia/identifiers/pass/*.txt, 274 designations, the same
// rows the pubid-testsuite round froze at 1dbf5515).

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

test("every aia corpus case passes through the grammar", (t) => {
  if (!existsSync(join(TESTSUITE_DIR, "aia"))) {
    // tests/aia lands with the pubid-testsuite round freeze (1dbf5515);
    // the pinned ref predates it.
    t.skip("tests/aia is not in the pinned pubid-testsuite ref");
    return;
  }
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("aia")!;
  const impl = grammarImplementation("aia")!;
  assert.ok(impl, "aia is grammar-backed");
  const pending = PendingRegistry.load("conformance/pending.yaml");
  const report = runFlavor("aia", payloads, impl, pending);
  assert.equal(report.failures.length, 0, report.failures.slice(0, 10).join("; "));
  assert.equal(report.outcome, "pass");
  assert.equal(report.cases + report.pending, payloads.cases.length - report.errors);
  assert.equal(report.pending, 0);
  assert.equal(report.pendingSatisfied.length, 0, report.pendingSatisfied.join("; "));
});

test("aia parses the observed designations", () => {
  const impl = grammarImplementation("aia")!;
  assert.equal(impl.parse("NAS 1149").toHuman(), "NAS 1149");
  assert.equal(impl.parse("NAS488").toHuman(), "NAS488");
  assert.equal(impl.parse("NAS 1149 Rev 3").toHuman(), "NAS 1149 Rev 3");
  assert.equal(impl.parse("NAS9300-003").toHuman(), "NAS9300-003");
  assert.equal(impl.parse("NASM21143/2").toHuman(), "NASM21143/2");
  assert.equal(impl.parse("NAS1121-NAS1128").toHuman(), "NAS1121-NAS1128");
  assert.equal(impl.parse("NAM 1113").toHuman(), "NAM 1113");
  assert.equal(impl.parse("NA 0132").toHuman(), "NA 0132");
  assert.equal(impl.parse("NA0001-NA0006").toHuman(), "NA0001-NA0006");
  assert.equal(impl.parse("MS 24665 Rev A").toHuman(), "MS 24665 Rev A");
  assert.equal(impl.parse("MS 24665RevA").toHuman(), "MS 24665RevA");
  assert.equal(impl.parse("AIA R-017").toHuman(), "AIA R-017");
  assert.equal(impl.parse("AIA-07500-001").toHuman(), "AIA-07500-001");
  assert.equal(impl.parse("SGC-1").toHuman(), "SGC-1");
  assert.equal(impl.parse("AIA/NAS 979").toHuman(), "AIA/NAS 979");
});

test("aia serializes the canonical hash", () => {
  const impl = grammarImplementation("aia")!;
  assert.deepEqual(impl.parse("NAS 1149").toHash(), {
    _type: "pubid:aia:part-standard",
    series: "NAS",
    series_separator: " ",
    number: "1149",
  });
  assert.deepEqual(impl.parse("NAS9300-003").toHash(), {
    _type: "pubid:aia:part-standard",
    series: "NAS",
    number: "9300",
    dash_number: "003",
  });
  assert.deepEqual(impl.parse("MS 24665RevA").toHash(), {
    _type: "pubid:aia:military-standard",
    series: "MS",
    series_separator: " ",
    number: "24665",
    revision: "A",
    revision_marker: "Rev",
  });
  assert.deepEqual(impl.parse("AIA/NAS 979").toHash(), {
    _type: "pubid:aia:part-standard",
    copublishers: [{ body: "AIA" }],
    series: "NAS",
    series_separator: " ",
    number: "979",
  });
  assert.deepEqual(impl.parse("AIA R-017").toHash(), {
    _type: "pubid:aia:report",
    number: "017",
    report_series: "R",
  });
  assert.deepEqual(impl.parse("SGC-1").toHash(), {
    _type: "pubid:aia:specification",
    series: "SGC",
    number: "1",
  });
});

test("aia emits the AIA URN", () => {
  const impl = grammarImplementation("aia")!;
  assert.equal(impl.parse("NAS 1149").toUrn(), "urn:aia:part:1149:series.NAS");
  assert.equal(impl.parse("NAS 1149 Rev 3").toUrn(), "urn:aia:part:1149:series.NAS:rev.3");
  assert.equal(impl.parse("NAS9300-003").toUrn(), "urn:aia:part:9300:series.NAS:dash.003");
  assert.equal(impl.parse("NASM21143/2").toUrn(), "urn:aia:part:21143:series.NASM:style.2");
  assert.equal(
    impl.parse("NAS1121-NAS1128").toUrn(),
    "urn:aia:part:1121:series.NAS:range.NAS1128",
  );
  assert.equal(impl.parse("MS 24665RevA").toUrn(), "urn:aia:ms:24665:series.MS:rev.A");
  assert.equal(impl.parse("AIA R-017").toUrn(), "urn:aia:report:017:rseries.R");
  assert.equal(
    impl.parse("AIA-07500-001").toUrn(),
    "urn:aia:spec:07500:series.AIA:dash.001",
  );
  assert.equal(impl.parse("SGC-1").toUrn(), "urn:aia:spec:1:series.SGC");
  assert.equal(impl.parse("AIA/NAS 979").toUrn(), "urn:aia:part:979:series.NAS:copub.AIA");
});

test("aia rejects what the grammar refuses", () => {
  const impl = grammarImplementation("aia")!;
  for (const input of [
    // a bare series token never parses here
    "AIA",
    "NAS",
    "MS",
    "NA",
    "AIA R",
    "AIA R-",
    "AIA/NAS",
    // an incomplete tail
    "NAS 1149 Rev",
    "NAS 1149-",
    "MS 24665Rev",
    // the S-Series IPS codes stay on the asd_stan flavor
    "S1000D",
    // the BSI national-annex NA face is another flavor
    "NA to BS EN 1992-1-1",
  ]) {
    assert.throws(() => impl.parse(input), input);
  }
});
