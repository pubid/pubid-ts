import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";

// asd_stan — the ASD-STAN flavor (pubid#935): the designations the
// ASD-STAN catalogue and the asd-europe.org pages print — the prEN/EN/TR
// faces with their P<n> provisional editions, the S-Series of IPS
// specifications (S1000D, S2000M 3.1, SX000i, the ASD-STAN S 1000D
// spelling), ASD-STE100 and the SM-0001 safety-management series.
//
// The face rows below are the gem's pass list
// (spec/fixtures/asd_stan/identifiers/pass/*.txt, 142 designations, the
// same rows the pubid-testsuite round froze at 1dbf5515).

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

test("every asd_stan corpus case passes through the grammar", (t) => {
  if (!existsSync(join(TESTSUITE_DIR, "asd_stan"))) {
    // tests/asd_stan lands with the pubid-testsuite round freeze
    // (1dbf5515); the pinned ref predates it.
    t.skip("tests/asd_stan is not in the pinned pubid-testsuite ref");
    return;
  }
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("asd_stan")!;
  const impl = grammarImplementation("asd_stan")!;
  assert.ok(impl, "asd_stan is grammar-backed");
  const pending = PendingRegistry.load("conformance/pending.yaml");
  const report = runFlavor("asd_stan", payloads, impl, pending);
  assert.equal(report.failures.length, 0, report.failures.slice(0, 10).join("; "));
  assert.equal(report.outcome, "pass");
  assert.equal(report.cases + report.pending, payloads.cases.length - report.errors);
  assert.equal(report.pending, 0);
  assert.equal(report.pendingSatisfied.length, 0, report.pendingSatisfied.join("; "));
});

test("asd_stan parses the observed designations", () => {
  const impl = grammarImplementation("asd_stan")!;
  assert.equal(impl.parse("ASD-STAN prEN 2002-001 P6").toHuman(), "ASD-STAN prEN 2002-001 P6");
  assert.equal(
    impl.parse("ASD-STAN prEN 3014 P4-Corrigendum 1").toHuman(),
    "ASD-STAN prEN 3014 P4-Corrigendum 1",
  );
  assert.equal(
    impl.parse("ASD-STAN prEN 3078 P2 - Corrigendum").toHuman(),
    "ASD-STAN prEN 3078 P2 - Corrigendum",
  );
  assert.equal(impl.parse("ASD-STAN EN 9100:2018").toHuman(), "ASD-STAN EN 9100:2018");
  assert.equal(impl.parse("ASD-STAN EN 9100-2018").toHuman(), "ASD-STAN EN 9100-2018");
  assert.equal(impl.parse("ASD-STAN TR 9255 P2").toHuman(), "ASD-STAN TR 9255 P2");
  assert.equal(impl.parse("S1000D").toHuman(), "S1000D");
  assert.equal(impl.parse("S1000D Issue 7").toHuman(), "S1000D Issue 7");
  assert.equal(impl.parse("S2000M 3.1").toHuman(), "S2000M 3.1");
  assert.equal(impl.parse("ASD-STAN S 1000D").toHuman(), "ASD-STAN S 1000D");
  assert.equal(impl.parse("SX000i").toHuman(), "SX000i");
  assert.equal(impl.parse("ASD-STE100 Issue 8").toHuman(), "ASD-STE100 Issue 8");
  assert.equal(impl.parse("ASD-STE100-Issue 8").toHuman(), "ASD-STE100-Issue 8");
  assert.equal(impl.parse("SM-0001 Issue C").toHuman(), "SM-0001 Issue C");
  assert.equal(impl.parse("SM-0001.01").toHuman(), "SM-0001.01");
});

test("asd_stan serializes the canonical hash", () => {
  const impl = grammarImplementation("asd_stan")!;
  assert.deepEqual(impl.parse("ASD-STAN prEN 3014 P4-Corrigendum 1").toHash(), {
    _type: "pubid:asdstan:proposed-european-standard",
    number: "3014",
    provisional_edition: "4",
    corrigendum: "Corrigendum",
    corrigendum_number: "1",
    corrigendum_separator: "-",
  });
  assert.deepEqual(impl.parse("S1000D Issue 6").toHash(), {
    _type: "pubid:asdstan:ips-specification",
    number: "1000",
    spec_letter: "D",
    issue: "6",
    issue_marker: "Issue",
  });
  assert.deepEqual(impl.parse("ASD-STAN S 1000D").toHash(), {
    _type: "pubid:asdstan:ips-specification",
    number: "1000",
    spec_letter: "D",
    publisher_prefix: "ASD-STAN",
    code_separator: " ",
  });
  assert.deepEqual(impl.parse("ASD-STE100-Issue 8").toHash(), {
    _type: "pubid:asdstan:simplified-technical-english",
    number: "100",
    issue: "8",
    issue_marker: "Issue",
    issue_separator: "-",
  });
  assert.deepEqual(impl.parse("SM-0001.01").toHash(), {
    _type: "pubid:asdstan:safety-management-standard",
    number: "0001",
    supplement: "01",
  });
});

test("asd_stan emits the ASD-STAN URN", () => {
  const impl = grammarImplementation("asd_stan")!;
  assert.equal(
    impl.parse("ASD-STAN prEN 4650 P3").toUrn(),
    "urn:asd-stan:pren:4650:p.3",
  );
  assert.equal(
    impl.parse("ASD-STAN prEN 3014 P4-Corrigendum 1").toUrn(),
    "urn:asd-stan:pren:3014:p.4:cor.1",
  );
  assert.equal(
    impl.parse("ASD-STAN prEN 6128 P3 - Corrigendum").toUrn(),
    "urn:asd-stan:pren:6128:p.3:cor",
  );
  assert.equal(impl.parse("ASD-STAN EN 9100:2018").toUrn(), "urn:asd-stan:en:9100:2018");
  assert.equal(impl.parse("ASD-STAN TR 9255 P2").toUrn(), "urn:asd-stan:tr:9255:p.2");
  assert.equal(
    impl.parse("S1000D Issue 6").toUrn(),
    "urn:asd-stan:ips:1000:letter.D:issue.6",
  );
  assert.equal(
    impl.parse("S2000M 3.1").toUrn(),
    "urn:asd-stan:ips:2000:letter.M:issue.3.1",
  );
  assert.equal(impl.parse("ASD-STE100 Issue 8").toUrn(), "urn:asd-stan:ste:100:issue.8");
  assert.equal(impl.parse("SM-0001 Issue C").toUrn(), "urn:asd-stan:sms:0001:issue.C");
  assert.equal(impl.parse("SM-0001.01").toUrn(), "urn:asd-stan:sms:0001:supp.01");
});

test("asd_stan rejects what the grammar refuses", () => {
  const impl = grammarImplementation("asd_stan")!;
  for (const input of [
    // a bare prefix or an incomplete face
    "ASD-STAN",
    "ASD-STAN prEN",
    "ASD-STAN prEN 9100:",
    "SM-",
    "ASD-STE",
    "ASD-STAN S",
    // the S-Series block is pinned to four characters
    "S",
    "S1000",
    "S10000D",
    "SX000",
    // the DIN adoption print and the SAE resale rows are other flavors
    "DIN EN 9100:2018",
    "AS/AGS S1000D",
  ]) {
    assert.throws(() => impl.parse(input), input);
  }
});
