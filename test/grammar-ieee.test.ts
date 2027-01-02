import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";
import type { BaseIdentifier } from "../src/model/identifier.js";

// ieee — the largest ledger flavor. Against the CURRENT Ruby main the
// testsuite's own verify loop documents the residual alias-family
// divergences after the stage-draft wave (tests/ieee/_status.yaml); every
// one of them reproduces here one-for-one (pended in
// conformance/pending.yaml).

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

test("every ieee corpus case passes through the grammar", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("ieee")!;
  const impl = grammarImplementation("ieee")!;
  assert.ok(impl, "ieee is grammar-backed");
  const pending = PendingRegistry.load("conformance/pending.yaml");
  const report = runFlavor("ieee", payloads, impl, pending);
  assert.equal(report.outcome, "ledger");
  assert.equal(
    report.cases + report.pending + report.review + report.quarantined,
    payloads.cases.length - report.errors,
  );
  // The corpus tail-stage round: 9,389 cases after the wave-2c
  // re-canonicalization (three same-human groups merge) — the word-stage
  // D= convergence joins the corpus and the port composes the tail
  // word-stage onto the D= designator.
  assert.ok(report.cases > 8500);
  assert.equal(report.pending, 0);
  // A pending case that passes must be unmarked.
  assert.equal(report.pendingSatisfied.length, 0, report.pendingSatisfied.join("; "));
  // No failures: the port matches the reference on every non-residual row,
  // and the reference's regenerated _negative rows all reject.
  assert.equal(report.failures.length, 0, report.failures.slice(0, 10).join("; "));
});

test("ieee parses open-ended beyond the corpus", () => {
  const impl = grammarImplementation("ieee")!;
  // Published standards, parts and prefixes.
  assert.equal(impl.parse("IEEE Std 802.3-2018").toHuman(), "IEEE Std 802.3-2018");
  assert.equal(impl.parse("ANSI/IEEE C37.09-1979").toHuman(), "ANSI/IEEE C37.09-1979");
  // Drafts with dates, revisions and update-code normalizations.
  assert.equal(
    impl.parse("IEEE Unapproved Std P1076.1/D3.3, Feb2007").toHuman(),
    "IEEE Unapproved P1076.1/D3.3, Feb 2007",
  );
  // The relationship narrative is runtime-only; to_s renders the bounded id.
  assert.equal(
    impl.parse("IEEE Std C57.12.60-2009 (Revision of IEEE Std C57.12.60-1993)").toHuman(),
    "IEEE Std C57.12.60-2009",
  );
  // Supplements.
  assert.equal(
    impl.parse("IEEE Std 535-2013/Cor. 1-2017").toHuman(),
    "IEEE Std 535-2013/Cor. 1-2017",
  );
  assert.equal(
    impl.parse("IEEE Std 802.3-2018/Amd 4-2020").toHuman(),
    "IEEE Std 802.3-2018/Amd 4-2020",
  );
  // Joint ISO-led and copublished forms.
  assert.equal(impl.parse("ISO/IEC/IEEE FDIS 26511:2018").toHuman(), "ISO/IEC/IEEE FDIS 26511:2018");
  assert.equal(impl.parse("IEC/IEEE 60076-2016").toHuman(), "IEC/IEEE 60076-2016");
  // Historical AIEE/IRE spellings.
  assert.equal(impl.parse("AIEE No 18-1934").toHuman(), "AIEE No 18-1934");
  assert.equal(impl.parse("52 IRE 7.S2").toHuman(), "52 IRE 7.S2");
  // NESC and redlines.
  assert.equal(
    impl.parse("C2-1997 National Electrical Safety Code").toHuman(),
    "C2-1997 National Electrical Safety Code",
  );
  assert.equal(impl.parse("IEEE Std 802.16-2012 Redline").toHuman(), "IEEE Std 802.16-2012 - Redline");
  // The URN relationship narrative and code columns.
  const rel = impl.parse("IEEE Std C57.12.60-2009 (Revision of IEEE Std C57.12.60-1993)");
  assert.equal(
    rel.toUrn(),
    "urn:ieee:ieee:C57.12.60:2009:rel.Revision of IEEE Std C57.12.60-1993",
  );
  // The trademark-less plain render is additive-safe (no ™/® without the flag).
  assert.equal(impl.parse("IEEE Std 802.3-2018").toHuman(), "IEEE Std 802.3-2018");
  // The mark is round-trippable and the symbol comes from the fixed list
  // (802/8802/2030 → ®, every other series → ™).
  assert.equal(impl.parse("IEEE Std 1003.1®-2017").toHuman(), "IEEE Std 1003.1™-2017");
  assert.equal(impl.parse("IEEE Std 802.3™-2018").toHuman(), "IEEE Std 802.3®-2018");
});

test("the trademark mark round-trips on every route (pubid-grammar#223)", () => {
  const impl = grammarImplementation("ieee")!;
  const marked = impl.parse("IEEE Std 1003.1®-2017");
  assert.equal(marked.toHuman(), "IEEE Std 1003.1™-2017");
  assert.equal((marked.toHash() as Record<string, unknown>)["trademark"], true);
  // The mark is a spelling facet: the marked spelling equals the unmarked
  // twin, and the unmarked hash carries no trademark key.
  assert.equal(
    (marked as unknown as BaseIdentifier).equals(
      impl.parse("IEEE Std 1003.1-2017") as unknown as BaseIdentifier,
    ),
    true,
  );
  assert.equal(
    (impl.parse("IEEE Std 1003.1-2017").toHash() as Record<string, unknown>)["trademark"],
    undefined,
  );
  // The registered-series forms (802 / 2030 / 8802) print ®, every other
  // series ™.
  assert.equal(impl.parse("IEEE Std 802.3®-2018").toHuman(), "IEEE Std 802.3®-2018");
  assert.equal(impl.parse("IEEE Std 802.11®-2012").toHuman(), "IEEE Std 802.11®-2012");
  assert.equal(impl.parse("IEEE Std 2030.1®-2018").toHuman(), "IEEE Std 2030.1®-2018");
  assert.equal(impl.parse("IEEE Std 1619™-2007").toHuman(), "IEEE Std 1619™-2007");
  // The joint route and the historical sub-parsers carry the mark too.
  assert.equal(impl.parse("ISO/IEC/IEEE 8802-11®:2012").toHuman(), "ISO/IEC/IEEE 8802-11®:2012");
  assert.equal(impl.parse("AIEE No 13®-1930").toHuman(), "AIEE No 13™-1930");
  assert.equal(
    impl.parse("2017 NESC® Handbook, Premier Edition").toHuman(),
    "IEEE Std 2017 NESC Handbook, Premier Edition™",
  );
  // The (R) spelling is a different string (the registered NESC form);
  // the trademark mark never touches it.
  assert.equal(
    impl.parse("2017 NESC(R) Handbook, Premier Edition").toHuman(),
    "IEEE Std 2017 NESC(R) Handbook, Premier Edition",
  );
});

test("ieee rejects non-identifiers", () => {
  const impl = grammarImplementation("ieee")!;
  // The number rule requires a digit: an all-letter copublished placeholder
  // and a bare letter prefix reject (Ruby's tightening).
  assert.throws(() => impl.parse("IEC/IEEE TR"));
  assert.throws(() => impl.parse("IEEE S"));
  assert.throws(() => impl.parse("IEEE Std"));
});

test("ieee joint stage-draft notation (docs/IEEE-DRAFT-STAGES.md)", () => {
  const impl = grammarImplementation("ieee")!;
  // The ordinal-less stage draft: D = the IEC stage it drafts, its date
  // riding inside the designator; the URN carries draft.D=<STAGE> and no
  // type segment (the stage is already the draft clause).
  const stage = impl.parse("IEC/IEEE P63113/D=CDV:2020");
  assert.equal(stage.toHuman(), "IEC/IEEE P63113/D=CDV:2020");
  assert.equal(stage.toUrn(), "urn:ieee:iec-ieee:P63113:draft.D=CDV:2020");
  // The compound both-systems form: IEEE draft ordinal = the ISO/IEC
  // stage, with its iteration. "=DDIS.3" (stage echoed with its own D)
  // is an accepted alias spelling of the canonical "=DIS.3".
  const compound = impl.parse("IEEE P24748-5/D5=DIS.3");
  assert.equal(compound.toHuman(), "IEEE P24748-5/D5=DIS.3");
  assert.equal(compound.toHash().draft, "D5=DIS.3");
  assert.equal(compound.toHash().stage, "DIS");
  assert.equal(compound.toHash().project_marker, true);
  const alias = impl.parse("IEEE P24748-5/D5=DDIS.3");
  assert.equal(alias.toHuman(), "IEEE P24748-5/D5=DIS.3");
  // The doubled-D alias normalizes on EVERY route (the designator
  // carries its own D-ordinal; the marker is notation, the stage the
  // bare ISO/IEC token) - the ordinal compound is a project draft
  // whatever the publishers.
  const isoLed = impl.parse("ISO/IEC/IEEE P26511/D8=DDIS.3");
  assert.equal(isoLed.toHuman(), "ISO/IEC/IEEE P26511/D8=DIS.3");
  assert.equal(isoLed.toHash().draft, "D8=DIS.3");
  assert.equal(isoLed.toHash().stage, "DIS");
  // P = project (a draft): the marker is identity on an ISO-led
  // publisher, preserved through the hash and re-rendered. The
  // stage-word draft composes onto the D= designator (the tail-stage
  // wave: the identity its D= twin spelling parses to). The part-less
  // alias builds the project draft the reference builds, with the D=
  // face as its draft.
  const led = impl.parse("ISO/IEC/IEEE P24774/DIS, July 2020");
  assert.equal(led.toHuman(), "ISO/IEC/IEEE P24774/D=DIS-202007");
  assert.equal(led.toHash().draft, "D=DIS-202007");
  // The IEEE-led list's dash/underscore stage tail re-spells as the D=
  // designator (the reference's normalize_input rule, track 01 wave 2b):
  // the generic route would answer with a slashed copublisher.
  assert.equal(
    impl.parse("IEEE/ISO/IEC P29119-2-DIS, December 2011").toHuman(),
    "IEEE/ISO/IEC P29119-2/D=DIS-201112",
  );
  assert.equal(
    impl.parse("IEEE/ISO/IEC P29119-4_FDIS, December 2020").toHuman(),
    "IEEE/ISO/IEC P29119-4/D=FDIS-202012",
  );
  // Track 01 wave 2c: the stage-first dash part with a bare comma year
  // converges on the dot human, and the glued language marker on the
  // three-way list re-spells to the spaced (dropped) face.
  assert.equal(
    impl.parse("IEC/IEEE FDIS P60780-323, 2015").toHuman(),
    "IEC/IEEE FDIS P60780.323",
  );
  assert.equal(
    impl.parse("ISO/IEC/IEEE 8802-1AC-2018(E)").toHuman(),
    "ISO/IEC/IEEE 8802-1AC-2018",
  );
  // The glued WD iteration folds its year into the draft designator in
  // one parse (the gem's fold_project_draft_year, pubid#955).
  const wdIteration = impl.parse("ISO/IEC/IEEE P42010.WD4:2019(E)");
  assert.equal(wdIteration.toHuman(), "ISO/IEC/IEEE Draft P42010/D4, 2019");
  assert.equal(wdIteration.toHash()["draft"], "D4, 2019");
  assert.equal(wdIteration.toHash()["stage"], undefined);
  assert.equal(wdIteration.toHash()["year"], undefined);
  // The dotted-year joint draft aliases fold the same way, trademark and
  // project marker preserved (testsuite P23026 rows).
  for (const [spelling, canonical, urn, draft] of [
    [
      "ISO/IEC/IEEE P23026.2013™/D2",
      "ISO/IEC/IEEE Draft P23026™/D2, 2013",
      "urn:ieee:iso-iec-ieee:23026:draft./D2, 2013",
      "D2, 2013",
    ],
    [
      "ISO/IEC/IEEE P23026.2014™/D3",
      "ISO/IEC/IEEE Draft P23026™/D3, 2014",
      "urn:ieee:iso-iec-ieee:23026:draft./D3, 2014",
      "D3, 2014",
    ],
  ] as const) {
    const id = impl.parse(spelling);
    assert.equal(id.toHuman(), canonical);
    assert.equal(id.toUrn(), urn);
    const hash = id.toHash();
    assert.equal(hash["draft"], draft);
    assert.equal(hash["trademark"], true);
    assert.equal(hash["project_marker"], true);
    assert.equal(hash["stage"], undefined);
    assert.equal(hash["year"], undefined);
  }
  // A single-publisher IEEE dotted/dash-year draft folds the year while
  // keeping its type/stage columns.
  const plain = impl.parse("IEEE P802.3-2013/D2");
  assert.equal(plain.toHuman(), "IEEE P802.3/D2, 2013");
  assert.equal(plain.toUrn(), "urn:ieee:ieee:p:802.3:draft./D2, 2013");
  assert.equal(plain.toHash()["draft"], "D2, 2013");
  assert.equal(plain.toHash()["type"], "P");
  assert.equal(plain.toHash()["stage"], "D2");
  assert.equal(plain.toHash()["year"], undefined);
});

// pubid#963: the adopted-project corrigendum spellings ("IEEE Unapproved
// Draft Std P802.3-2008 (P802.3bb)/Cor 1/D1.1, Jan 2009") are corrigenda —
// IEEE's own title names the document Corrigendum 1. The raw spelling and
// its rendered face must both parse to the same Corrigendum in one parse:
// the render puts the corrigendum suffix after the base's parenthetical
// ("… (IEEE P802.3bb)/Cor. 1"), a shape the PreParser used to read as an
// adoption and drop the suffix from.
test("ieee parenthetical-project corrigendum spellings (pubid#963)", () => {
  const impl = grammarImplementation("ieee")!;
  const pairs: [string, string, string][] = [
    [
      "IEEE Unapproved Draft Std P802.3-2008 (P802.3bb)/Cor 1/D1.1, Jan 2009",
      "IEEE Unapproved P802.3-2008/D1.1-2009-01 (IEEE P802.3bb)/Cor. 1",
      "D1.1-2009-01",
    ],
    [
      "IEEE Unapproved Draft Std P802.3-2008 (P802.3bb)/Cor 1/D2.0, Jul 2009",
      "IEEE Unapproved P802.3-2008/D2.0-2009-07 (IEEE P802.3bb)/Cor. 1",
      "D2.0-2009-07",
    ],
  ];
  for (const [spelling, canonical, draft] of pairs) {
    const id = impl.parse(spelling);
    assert.equal(id.toHash()["_type"], "pubid:ieee:corrigendum");
    assert.equal(id.toHash()["number"], "1");
    const base = id.toHash()["base"] as Record<string, unknown>;
    assert.equal(base["_type"], "pubid:ieee:standard");
    assert.equal(base["draft"], draft);
    assert.equal(base["parenthetical_content"], "IEEE P802.3bb");
    assert.equal(id.toHuman(), canonical);
    assert.equal(id.toUrn(), "urn:ieee:ieee:2008");
    // One parse reaches the canonical identity itself, and the rendered
    // face re-parses to the same corrigendum.
    const reparsed = impl.parse(canonical);
    assert.equal(reparsed.toHash()["_type"], "pubid:ieee:corrigendum");
    assert.equal(reparsed.toHuman(), canonical);
    assert.deepEqual(id.toHash(), reparsed.toHash());
  }
  const reported = "IEEE Unapproved P802.3-2008/D2.0-2009-07 (IEEE P802.3bb)/Cor. 1";
  const parsed = impl.parse(reported);
  assert.equal(parsed.toHash()["_type"], "pubid:ieee:corrigendum");
  assert.equal(parsed.toHuman(), reported);
});

test("ieee joint draft external stage round-trip (pubid#846)", () => {
  const impl = grammarImplementation("ieee")!;
  const isoFace = "IEC/IEEE CDV P61111/D4:2026";
  const ieeeFace = "IEC/IEEE P61111/D4,D=CDV-2026";
  const iso = impl.parse(isoFace);
  const ieee = impl.parse(ieeeFace);
  // Both faces parse to the same identifier: iso_stage + ieee_draft + year.
  assert.deepEqual(iso.toHash(), ieee.toHash());
  assert.equal(iso.toHuman(), isoFace);
  assert.equal(ieee.toHuman(), isoFace);
  assert.equal(iso.toHash().iso_stage, "CDV");
  assert.equal(iso.toHash().ieee_draft, "D4");
  assert.equal(iso.toHash().year, "2026");
  assert.equal(iso.toHash().lead_party, "ISO");
  // The year-only ISO-face date after a plain draft takes the colon year.
  assert.equal(
    impl.parse("ISO/IEC/IEEE FDIS P15289/D4, 2017").toHuman(),
    "ISO/IEC/IEEE FDIS P15289/D4:2017",
  );
  // A text month keeps the comma date.
  assert.equal(
    impl.parse("IEC/IEEE CDV P62704.2/D4, July 2016").toHuman(),
    "IEC/IEEE CDV P62704.2/D4, July 2016",
  );
});

test("ieee double-label and stage-draft rulings (gem #439/#440)", () => {
  const impl = grammarImplementation("ieee")!;
  // The glued-WD drafts are stage drafts: the 201x placeholder year is
  // replaced by the real year, WD is an ISO/IEC stage whose numeral is
  // the iteration.
  const wd = impl.parse("ISO/IEC/IEEE P16326:201x WD5, December 2017");
  assert.equal(wd.toHuman(), "ISO/IEC/IEEE P16326:2017/D=WD.5");
  assert.equal(wd.toHash().ieee_draft, "D=WD.5");
  const wd4a = impl.parse("ISO/IEC/IEEE P16326:201x WD.4a, July 2017");
  assert.equal(wd4a.toHuman(), "ISO/IEC/IEEE P16326:2017/D=WD.4a");
  // The "(E) ANSI/IEEE Std" spelling is a double-labeled standard: the
  // ISO/IEC label and the IEEE label of one document.
  const dual = impl.parse("ISO/IEC13210: 1994 (E) ANSI/IEEE Std 1003.3-1991");
  assert.equal(dual.toHuman(), "ISO/IEC 13210:1994 (E) and ANSI/IEEE 1003.3-1991");
  assert.equal(dual.toHash()._type, "pubid:ieee:dual-published");
  // The edition marker may sit between year and amendment tail.
  const amd = impl.parse("ISO/IEC/IEEE 8802.11:2012 (E)/Amd 1-2014");
  assert.equal(amd.toHuman(), "ISO/IEC/IEEE 8802.11:2012 (E)/Amd 1-2014");
  // The 8802 family row keeps its dash-joined part in the ISO/IEC label.
  const iso8802 = impl.parse(
    "International Standard ISO/IEC 8802-9: 1996(E) ANSI/IEEE Std 802.9, 1996 Edition",
  );
  assert.equal(iso8802.toHuman(), "ISO/IEC 8802-9:1996 (E) and ANSI/IEEE 802.9-1996");
  assert.equal(iso8802.toHash()._type, "pubid:ieee:dual-published");
});

test("oiml dual-published identifiers (gem #441)", () => {
  const impl = grammarImplementation("oiml")!;
  const dual = impl.parse("ISO 4064-1:2024|OIML R 49-1:2024");
  assert.equal(dual.toHuman(), "ISO 4064-1:2024|OIML R 49-1:2024");
  assert.equal(dual.toUrn(), "urn:oiml:r:49-1:2024");
  // Either side may print first; the URN is the OIML side's.
  const flipped = impl.parse("OIML R 49-1:2024|ISO 4064-1:2024");
  assert.equal(flipped.toHuman(), "OIML R 49-1:2024|ISO 4064-1:2024");
  assert.equal(flipped.toUrn(), "urn:oiml:r:49-1:2024");
});

test("ieee adoption parenthetical tails (pubid#981)", () => {
  const impl = grammarImplementation("ieee")!;
  // A trailing Redline marker stays on the AdoptedStandard (distinct id).
  const redline = impl.parse(
    "IEEE Std C37.111-2013 (IEC 60255-24 Edition 2.0 2013-04) - Redline",
  );
  assert.equal(
    redline.toHuman(),
    "IEEE Std C37.111-2013 (IEC 60255-24:2013-04 ED2.0) - Redline",
  );
  assert.equal(redline.toUrn(), "urn:ieee:ieee:C37.111:2013:redline");
  assert.equal(redline.toHash().redline, true);
  const plain = impl.parse(
    "IEEE Std C37.111-2013 (IEC 60255-24 Edition 2.0 2013-04)",
  );
  assert.notDeepEqual(redline.toHash(), plain.toHash());
  // A trailing "(Revision of …)" relationship stays on the result.
  const revision = impl.parse(
    "IEEE Std 588-1976 (ANSI C37.86-1975) (Revision of IEEE Std 288-1969 and IEEE Std 328-1971)",
  );
  assert.equal(revision.toHuman(), "IEEE Std 588-1976 (ANSI C37.86-1975)");
  assert.equal(
    revision.toUrn(),
    "urn:ieee:ieee:588:1976:rel.Revision of IEEE Std 288-1969 and IEEE Std 328-1971",
  );
  assert.equal((revision.toHash().relationships as unknown[]).length, 1);
  // A trailing printed parenthetical is kept and rendered back.
  const paren = impl.parse("IEEE Std 588-1976 (ANSI C37.86-1975) (IPCEA P46-426)");
  assert.equal(
    paren.toHuman(),
    "IEEE Std 588-1976 (ANSI C37.86-1975) (IPCEA P46-426)",
  );
  // Unreadable trailing text raises instead of vanishing.
  assert.throws(() =>
    impl.parse("IEEE Unapproved P802.3-2008/D2.0-2009-07 (IEEE P802.3bb)/FOO"),
  );
});
