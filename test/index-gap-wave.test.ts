import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation } from "../src/flavors/index.js";

// The index-gap wave (pubid-grammar feat/index-gap-wave, PR #187): the
// five widened flavor artifacts — itu, iec, sae, evs, bsi — and the
// semantic deltas that carry the new wire keys into the models. The
// rows are the real dataset spellings the index was dropping
// (relaton-data-itu#7, relaton-data-iec, relaton-data-sae#5,
// relaton-data-evs#5, relaton/relaton#45); none of them is in the
// pinned testsuite corpus yet, so every assertion here is the
// implementation-level proof the artifacts accept them.

/** parse → human → re-parse must be a fixed point: the widened faces
 * print themselves back (the parse(render) law this repo pins). */
function roundTrip(flavor: string, input: string): { hash: Record<string, unknown>; human: string } {
  const impl = grammarImplementation(flavor)!;
  const id = impl.parse(input);
  const human = id.toHuman();
  const reparsed = impl.parse(human).toHash() as Record<string, unknown>;
  assert.deepEqual(
    reparsed,
    id.toHash() as Record<string, unknown>,
    `${flavor}: parse(render) must be the same identifier for ${input} (rendered ${human})`,
  );
  return { hash: id.toHash() as Record<string, unknown>, human };
}

// --- itu ----------------------------------------------------------------

test("itu: the spaced Report revision reads as the unspaced one", () => {
  const impl = grammarImplementation("itu")!;
  // The /pub/R-REP page spelling (relaton-data-itu#7): the space before
  // the dash is not captured, so both faces are the same identifier.
  const spaced = impl.parse("Report ITU-R F.2060 -0");
  const unspaced = impl.parse("Report ITU-R F.2060-0");
  assert.deepEqual(spaced.toHash(), unspaced.toHash());
  assert.equal(spaced.toHuman(), "Report ITU-R F.2060-0");
  assert.equal(impl.parse("Report ITU-R F.2060 -0 (2006)").toHuman(), "Report ITU-R F.2060-0 (2006)");
  assert.equal(impl.parse("Report ITU-R RS.2095 -0").toHuman(), "Report ITU-R RS.2095-0");
});

test("itu: the spelled-out Corrigendum builds the corrigendum kind", () => {
  const impl = grammarImplementation("itu")!;
  const id = impl.parse("ITU-R SM.1448 Corrigendum 1");
  assert.equal(id.toHash()["_type"], "pubid:itu:corrigendum");
  assert.equal(id.toHash()["number"], "1");
  // The canonical face spells the word the corpus way.
  assert.equal(id.toHuman(), "ITU-R SM.1448 Cor. 1");
  // The abbreviated spellings still parse beside it.
  assert.equal(impl.parse("ITU-R SM.1448 Cor. 1").toHuman(), "ITU-R SM.1448 Cor. 1");
  assert.equal(impl.parse("ITU-R SM.1448 Cor 1").toHuman(), "ITU-R SM.1448 Cor. 1");
});

// --- iec ----------------------------------------------------------------

test("iec: the third supplement layer peels like the second", () => {
  const impl = grammarImplementation("iec")!;
  const id = impl.parse("IEC 60335-2-27/AMD2/COR1/FRAGF ED5");
  const hash = id.toHash() as Record<string, unknown>;
  assert.equal(hash["_type"], "pubid:iec:fragment-identifier");
  assert.equal(hash["fragment_number"], "F");
  assert.equal(hash["edition"], "5");
  // The chain underneath: COR1 over AMD2 over the base designation.
  const cor = hash["base"] as Record<string, unknown>;
  assert.equal(cor["_type"], "pubid:iec:corrigendum");
  assert.equal(cor["number"], "1");
  const amd = cor["base"] as Record<string, unknown>;
  assert.equal(amd["_type"], "pubid:iec:amendment");
  assert.equal(amd["number"], "2");
  assert.equal((amd["base"] as Record<string, unknown>)["number"], "60335");
  // The letter-coded fragment prints the bare FRAG token: "FRAGCF"
  // would be read back as FRAG + "CF".
  assert.equal(id.toHuman(), "IEC 60335-2-27/AMD2/COR1/FRAGF ED5");
});

test("iec: the widened faces parse and round-trip", () => {
  const impl = grammarImplementation("iec")!;
  // The truncated edition marker binds no edition.
  const pwi = roundTrip("iec", "PWI 4 ED");
  assert.equal(pwi.hash["wp_stage"], "PWI");
  assert.equal(pwi.hash["number"], "4");
  assert.equal(pwi.hash["edition"], undefined);
  // The database records: the empty date slot and the DB marker.
  const db = roundTrip("iec", "IEC 60050 ED0 DB");
  assert.equal(db.hash["database"], true);
  assert.equal(db.hash["edition"], "0");
  roundTrip("iec", "IEC 60050-C00101: ED0");
  // The doubled Guide word and the spelled-out edition carry no wire of
  // their own — the designation is the same identifier either way.
  roundTrip("iec", "IEC GUIDE Guide 124 ED1");
  const spelled = roundTrip("iec", "IEC TR 63098-5-EDITION 1 ED1");
  assert.equal(spelled.hash["number"], "63098");
  assert.equal(spelled.hash["part"], "5");
  assert.equal(spelled.hash["edition"], "1");
  // The publication series that number their documents like a stage.
  roundTrip("iec", "IEC ACEE 01:2018");
  roundTrip("iec", "IEC WT 01:2001 ED1");
  // The sheet notation's own edition tail.
  const sheet = roundTrip("iec", "IEC 60695-2-1/0:1994 ED1");
  assert.equal(sheet.hash["sheet_number"], "0");
  assert.equal(sheet.hash["sheet_year"], "1994");
  assert.equal(sheet.hash["edition"], "1");
  // The old part-carrying sheet spelling keeps the sheet on the part.
  roundTrip("iec", "IEC 60285-/1:1989 ED1");
});

test("iec: the doubled copublisher slash reads as the joint face", () => {
  const impl = grammarImplementation("iec")!;
  // The doubled copublisher separator (a crawl artifact) reads as the
  // single-slash joint face (owner ruling 2026-12-18); the serialized
  // parse tree printed in the identifier's place stays rejected.
  assert.equal(impl.parse("IEC//IEEE// 63195-2 ED2").toHuman(), "IEC/IEEE 63195-2 ED2");
  assert.equal(impl.parse("ISO//IEC// 14763-6 ED1").toHuman(), "ISO/IEC 14763-6 ED1");
  assert.throws(() => impl.parse('IEC [{digit: "6"}]/FRAG[{digit: "1"}] ED4'));
});

// --- sae ----------------------------------------------------------------

test("sae: the 0.3.0 families carry their wire keys into the model", () => {
  const impl = grammarImplementation("sae")!;

  const supp = roundTrip("sae", "SAE AS1946SUP1A");
  assert.equal(supp.hash["supplement"], "1");
  assert.equal(supp.hash["supplement_revision"], "A");

  const appendix = roundTrip("sae", "SAE AS9000-APPNDX1A");
  assert.equal(appendix.hash["appendix"], "1");
  assert.equal(appendix.hash["appendix_revision"], "A");

  const material = roundTrip("sae", "SAE AMS03_28PT1A");
  assert.equal(material.hash["material_number"], "28");
  assert.equal(material.hash["material_part"], "1");
  assert.equal(material.hash["material_part_revision"], "A");

  const certified = roundTrip("sae", "SAE CPCG1_13MYVIPER");
  assert.equal((certified.hash["type"] as Record<string, unknown>)["abbr"], "CPCG");
  // The certified-power programme code folds into `number` — one bucket
  // per certified product (Builder#apply_programme_code; the sae corpus
  // round pubid#915 records the folded shape, "1_19LT5CORV").
  assert.equal(certified.hash["number"], "1_13MYVIPER");
  assert.equal("project_code" in certified.hash, false);

  const section = roundTrip("sae", "SAE ARP4102/5SECT1");
  assert.equal(section.hash["part"], "5");
  assert.equal(section.hash["section"], "1");

  const mark = roundTrip("sae", "SAE ARP4102/7_APXA");
  assert.equal(mark.hash["part"], "7");
  assert.equal(mark.hash["mark"], "APXA");

  // The legacy families keep the spelling the rows print.
  const legacy = roundTrip("sae", "SAE B-92.1/96");
  assert.equal((legacy.hash["type"] as Record<string, unknown>)["abbr"], "B");
  assert.equal(legacy.hash["number"], "92.1");
  roundTrip("sae", "SAE AE4L-78");
  roundTrip("sae", "SAE ANSIB92.2M");
  roundTrip("sae", "SAE ARIC758-2");
  roundTrip("sae", "SAE AMSHHG101A");
});

// --- evs ----------------------------------------------------------------

test("evs: the ETS adoption, the ISP face and the IS supplement parse", () => {
  const impl = grammarImplementation("evs")!;

  // The ETSI adoption is the international-adoption surface with the
  // kind word as its org ("ETS") plus the edition ordinal (the gem's
  // builder.build_ets builds an InternationalAdoption).
  const ets = roundTrip("evs", "EVS-ETS 300 049-1 ed.1:1994");
  assert.equal(ets.hash["_type"], "pubid:evs:international-adoption");
  assert.equal(ets.hash["intl_org"], "ETS");
  assert.equal(ets.hash["number"], "300 049");
  assert.equal(ets.hash["part"], "1");
  assert.equal(ets.hash["edition"], "1");
  assert.equal(ets.hash["year"], "1994");
  // The amendment printed before the edition opens the supplement run;
  // its own year prints on the amendment.
  const amd = roundTrip("evs", "EVS-ETS 300 288/A1:2001");
  assert.deepEqual((amd.hash["supplements"] as Record<string, unknown>[])[0],
    { kind: "A", separator: "/", number: "1", year: "2001" });
  // The pre-edition amendment prints after the year canonically.
  assert.equal(impl.parse("EVS-ETS 300 135/A1 ed.1:2006").toHuman(),
    "EVS-ETS 300 135 ed.1:2006/A1");
  // One printed after the year reaches the EVS supplement run.
  const chained = roundTrip("evs", "EVS-ETS 300 297:2001/A1:2002");
  assert.equal((chained.hash["supplements"] as Record<string, unknown>[])[0]!["kind"], "A");
  // The optional space before the year is not captured.
  assert.equal(impl.parse("EVS-ETS 300 001 ed.3 :2006").toHuman(), "EVS-ETS 300 001 ed.3:2006");

  // The EN ISP face keys on the international adoption with the printed
  // prefix as its org.
  const isp = roundTrip("evs", "EVS-EN ISP 10607-1:1999");
  assert.equal(isp.hash["_type"], "pubid:evs:international-adoption");
  assert.equal(isp.hash["intl_org"], "EN ISP");

  // The home-grown series in parts: plain.part reaches the model.
  const plain = roundTrip("evs", "EVS 1991-4:2003");
  assert.equal(plain.hash["part"], "4");
  roundTrip("evs", "EVS 1992-1-1:2003");

  // The IS supplement rides the shared supplement list.
  const is = roundTrip("evs", "EVS-EN 50131-1:2006/IS1:2009");
  const supplements = is.hash["supplements"] as Record<string, unknown>[];
  assert.deepEqual(supplements[0]!, { kind: "IS", separator: "/", number: "1", year: "2009" });
});

// --- bsi ----------------------------------------------------------------

test("bsi: the word-form divisions carry their ids into the model", () => {
  const impl = grammarImplementation("bsi")!;

  const group = roundTrip("bsi", "BS 4727-1:Group 09:1991");
  assert.equal(group.hash["group_id"], "09");
  assert.equal(group.hash["part"], "1");

  const part = roundTrip("bsi", "BS 5415:Part 1:1976");
  assert.equal(part.hash["part_id"], "1");
  assert.equal(part.hash["part"], undefined);

  const section = roundTrip("bsi", "BS 142:Part 1:Section 1.4:1983");
  assert.equal(section.hash["part_id"], "1");
  assert.equal(section.hash["section_id"], "1.4");

  // The dotted third level of the three-level part scheme.
  const dotted = roundTrip("bsi", "BS 3951-2-2.3:1983");
  assert.equal(dotted.hash["part"], "2");
  assert.equal(dotted.hash["subpart"], "2.3");

  // The numbered series token keeps its route only when its own number
  // follows (grammar 8d6e308's &(space) guard): the withdrawn
  // catalogue's letter-edition numbers keep their whole-number
  // reading, and the series rows read as series.
  const letterEdition = roundTrip("bsi", "BS 1000A:1961");
  assert.equal(letterEdition.hash["number"], "1000A");
  assert.equal(letterEdition.hash["part"], undefined);
  assert.equal(letterEdition.hash["prefix"], undefined);
  roundTrip("bsi", "BS 1000C:1963");
  roundTrip("bsi", "BS 1135A:1993");
  roundTrip("bsi", "BS 2742C:1957");
  roundTrip("bsi", "BS 381C:1996");
  const series = roundTrip("bsi", "BS 3A 212:1993");
  assert.equal(series.hash["prefix"], "3A");
  assert.equal(series.hash["number"], "212");

  // The bracket iteration carries slashed and dotted spans.
  const iteration = roundTrip("bsi", "BS 1000[633/635]:1985");
  assert.equal(iteration.hash["iteration"], "633/635");

  // The undashed C code and the adopted string the C prefix swallowed.
  roundTrip("bsi", "BS 9300 C440:1971");
  roundTrip("bsi", "BS CEN/TS 1793-5:2003");
  // The section letter series written with a space.
  roundTrip("bsi", "BS HR 251:1974");
});
