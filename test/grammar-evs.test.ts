import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";

// evs — 10 corpus rows, a CLEAN flavor (0 known mismatches): every case
// must pass with no pends.
//
// The 0.4.0 designation set (pubid#823 / grammar#173) is not in the
// testsuite corpus yet — the rows below are the gem's
// spec/pubid/evs/designation_set_spec.rb, written out explicitly so the
// mirror is reviewable here.

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

test("every evs corpus case passes through the grammar", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("evs")!;
  const impl = grammarImplementation("evs")!;
  assert.ok(impl, "evs is grammar-backed");
  const pending = PendingRegistry.load("conformance/pending.yaml");
  const report = runFlavor("evs", payloads, impl, pending);
  assert.equal(report.failures.length, 0, report.failures.slice(0, 10).join("; "));
  assert.equal(report.outcome, "pass");
  assert.equal(report.cases, payloads.cases.length - report.errors);
  assert.equal(report.pending, 0);
  assert.equal(report.pendingSatisfied.length, 0, report.pendingSatisfied.join("; "));
});

test("evs parses open-ended beyond the corpus", () => {
  const impl = grammarImplementation("evs")!;
  // The adopted part parses through the real CEN grammar: adoptions,
  // joint copublishers, supplement chains.
  assert.equal(impl.parse("EVS-EN ISO 14001:2026").toHuman(), "EVS-EN ISO 14001:2026");
  assert.equal(impl.parse("EVS-EN ISO/IEC 27017:2026").toUrn(), "urn:evs:en:iso-iec:27017:2026");
  assert.equal(
    impl.parse("EVS-EN ISO 9001:2015/A1:2024").toUrn(),
    "urn:evs:en:iso:9001:2015:amd:1:2024",
  );
  // The printed separator round-trips and rides the wire only when it
  // differs from the "-" default.
  const spaced = impl.parse("EVS EN 18216:2026");
  assert.equal(spaced.toHuman(), "EVS EN 18216:2026");
  assert.equal(spaced.toHash()["separator"], " ");
  const dashed = impl.parse("EVS-EN 18216:2026");
  assert.equal(dashed.toHash()["separator"], undefined);
  // A bare "EVS-EN" still parses (empty CEN base).
  assert.equal(impl.parse("EVS-EN").toHuman(), "EVS-EN");
  assert.equal(impl.parse("EVS-EN").toUrn(), "urn:evs:en");
  // The "/" separator is the typed plain standard's printed face.
  assert.equal(impl.parse("EVS/TS 1:2025").toHuman(), "EVS/TS 1:2025");
});

test("evs rejects non-identifiers", () => {
  const impl = grammarImplementation("evs")!;
  assert.throws(() => impl.parse("EVS"));
  assert.throws(() => impl.parse("EN 18216:2026"));
  // EVS-ISO is supported now (the EVS prefix list); an unknown national
  // adoption org still rejects.
  assert.throws(() => impl.parse("EVS-XX 1234:2015"));
  // The "/" separator belongs to the typed plain standard alone — an
  // adoption prints with its dash (the gem's guard_separator!).
  assert.throws(() => impl.parse("EVS/EN 18216:2026"));
});

// The joint ISO/IEC organization and the supplement faces a direct
// international adoption carries itself (pubid#823). An EN adoption never
// hit them: the CEN spine consumes /A1, +A1, /AC and +AC itself. The rows
// mirror the gem's spec/pubid/evs/designation_set_spec.rb.
test("evs carries the joint ISO/IEC org and its own supplement faces", () => {
  const impl = grammarImplementation("evs")!;

  // Ordered choice is decisive: "ISO" would otherwise claim the prefix
  // and fail on the slash.
  const joint = impl.parse("EVS-ISO/IEC 20000-1:2013");
  assert.equal(joint.toHuman(), "EVS-ISO/IEC 20000-1:2013");
  assert.deepEqual(joint.toHash(), {
    _type: "pubid:evs:international-adoption",
    number: "20000",
    part: "1",
    intl_org: "ISO/IEC",
    year: "2013",
  });
  assert.equal((impl.parse("EVS-ISO 28000:2022").toHash() as Record<string, unknown>)["intl_org"], "ISO");
  assert.equal((impl.parse("EVS-IEC 62368-1:2020").toHash() as Record<string, unknown>)["intl_org"], "IEC");

  // The CEN-style amendment face, consolidated and alone.
  for (const [input, separator] of [["EVS-ISO 28000:2022+A1:2024", "+"], ["EVS-ISO 28000:2022/A1:2024", "/"]] as const) {
    const id = impl.parse(input);
    assert.equal(id.toHuman(), input);
    assert.deepEqual(id.toHash(), {
      _type: "pubid:evs:international-adoption",
      number: "28000",
      intl_org: "ISO",
      year: "2022",
      supplements: [{ separator, kind: "A", number: "1", year: "2024" }],
    });
  }
  // The corrigendum face.
  for (const [input, separator] of [["EVS-ISO 28000:2022+AC:2024", "+"], ["EVS-ISO 28000:2022/AC:2024", "/"]] as const) {
    const id = impl.parse(input);
    assert.equal(id.toHuman(), input);
    assert.deepEqual(id.toHash(), {
      _type: "pubid:evs:international-adoption",
      number: "28000",
      intl_org: "ISO",
      year: "2022",
      supplements: [{ separator, kind: "AC", year: "2024" }],
    });
  }
  // The space spelling stays AMD's alone.
  assert.equal(impl.parse("EVS-ISO 28000:2022 AMD1:2024").toHuman(), "EVS-ISO 28000:2022 AMD1:2024");
  // …but the urn carries the CEN-style face only, so it comes back
  // reshaped (the gem's supplement_faces, pubid#823).
  assert.equal(impl.parse("EVS-ISO 28000:2022 AMD1:2024").toUrn(), "urn:evs:iso:28000:2022:amd:1:2024");
  assert.equal(impl.parseUrn!("urn:evs:iso:28000:2022:amd:1:2024").toHuman(), "EVS-ISO 28000:2022/A1:2024");
  assert.throws(() => impl.parse("EVS-ISO 28000:2022 A1:2024"));
});

// The URNs of the new forms, both directions — the joint org keys where the
// EN adoption of the same text does, and a direct adoption's supplements
// emit the same urn segments the adopted CEN spine does.
test("evs round-trips the 0.4.0 forms through the URN", () => {
  const impl = grammarImplementation("evs")!;
  const urns: Record<string, string> = {
    "EVS-ISO/IEC 20000-1:2013": "urn:evs:iso-iec:20000-1:2013",
    "EVS-ISO 28000:2022+A1:2024": "urn:evs:iso:28000:2022:plus:amd:1:2024",
    "EVS-ISO 28000:2022/A1:2024": "urn:evs:iso:28000:2022:amd:1:2024",
    "EVS-ISO 30301:2019/A1:2024": "urn:evs:iso:30301:2019:amd:1:2024",
    "EVS-ISO 28000:2022+AC:2024": "urn:evs:iso:28000:2022:plus:cor:2024",
    "EVS-ISO 28000:2022/AC:2024": "urn:evs:iso:28000:2022:cor:2024",
  };
  for (const [designation, urn] of Object.entries(urns)) {
    assert.equal(impl.parse(designation).toUrn(), urn, designation);
    const back = impl.parseUrn!(urn);
    assert.equal(back.toHuman(), designation, urn);
    assert.equal(back.toUrn(), urn, urn);
  }
});
