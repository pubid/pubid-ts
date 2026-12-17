import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";

// nema — the new NEMA flavor (pubid#863): the NEMA Standards Store and
// ANSI co-publisher designations (NEMA MG 10070-2026, ANSI NEMA MW
// 01000-2025, ANSI/NEMA C78.377-2017 (R2024), ANSI/ASHRAE/NEMA Standard
// 201-2016 (RA2020)).

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

test("every nema corpus case passes through the grammar", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("nema")!;
  const impl = grammarImplementation("nema")!;
  assert.ok(impl, "nema is grammar-backed");
  const pending = PendingRegistry.load("conformance/pending.yaml");
  const report = runFlavor("nema", payloads, impl, pending);
  assert.equal(report.failures.length, 0, report.failures.slice(0, 10).join("; "));
  assert.equal(report.outcome, "pass");
  assert.equal(report.cases + report.pending, payloads.cases.length - report.errors);
  assert.equal(report.pending, 0);
  assert.equal(report.pendingSatisfied.length, 0, report.pendingSatisfied.join("; "));
});

test("nema parses the observed designations", () => {
  const impl = grammarImplementation("nema")!;
  assert.equal(impl.parse("NEMA MG 10070-2026").toHuman(), "NEMA MG 10070-2026");
  assert.equal(
    impl.parse("ANSI NEMA MW 01000-2025").toHuman(),
    "ANSI/NEMA MW 01000-2025",
  );
  assert.equal(
    impl.parse("ANSI/NEMA C78.377-2017 (R2024)").toHuman(),
    "ANSI/NEMA C78.377-2017 (R2024)",
  );
  assert.equal(
    impl.parse("ANSI/ASHRAE/NEMA Standard 201-2016 (RA2020)").toHuman(),
    "ANSI/ASHRAE/NEMA Standard 201-2016 (RA2020)",
  );
  assert.equal(impl.parse("NEMA 250-2014").toHuman(), "NEMA 250-2014");

  assert.deepEqual(impl.parse("NEMA MG 10070-2026").toHash(), {
    _type: "pubid:nema:standard",
    number: "10070",
    series: "MG",
    year: "2026",
  });
  assert.deepEqual(impl.parse("ANSI/NEMA C78.377-2017 (R2024)").toHash(), {
    _type: "pubid:nema:standard",
    number: "377",
    copublishers: [{ body: "ANSI" }],
    series: "C78",
    series_separator: ".",
    year: "2017",
    affirmation_kind: "R",
    affirmation_year: "2024",
  });
});

test("nema emits the NEMA URN and parses it back", () => {
  const impl = grammarImplementation("nema")!;
  assert.equal(
    impl.parse("NEMA MG 10070-2026").toUrn(),
    "urn:nema:10070:2026:series.MG:standard",
  );
  assert.equal(
    impl.parse("ANSI/NEMA C78.377-2017 (R2024)").toUrn(),
    "urn:nema:377:2017:series.C78:affirm.R2024:copub.ansi:standard",
  );
  assert.equal(
    impl.parse("ANSI/ASHRAE/NEMA Standard 201-2016 (RA2020)").toUrn(),
    "urn:nema:201:2016:affirm.RA2020:copub.ansi-ashrae:stdword:standard",
  );
  assert.equal(impl.parseUrn!("urn:nema:10070:2026:series.MG:standard").toHuman(), "NEMA MG 10070-2026");
  assert.equal(
    impl.parseUrn!("urn:nema:377:2017:series.C78:affirm.R2024:copub.ansi:standard").toHuman(),
    "ANSI/NEMA C78.377-2017 (R2024)",
  );
});

test("nema rejects non-identifiers", () => {
  const impl = grammarImplementation("nema")!;
  assert.throws(() => impl.parse("nonsense"));
  assert.throws(() => impl.parse("ISO 1234:2015"));
});
