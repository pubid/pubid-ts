import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as pubid from "../src/index.js";
import {
  loadBundledCorpus,
  parse,
  parseOk,
  render,
  laneKeys,
  norm,
  undatedNorm,
  allPartsNorm,
  structuralPart,
  laneKeysFrom,
  laneKeysOf,
  laneCanonicalOf,
  ParseError,
  isErrorCase,
  isQuarantined,
  isReview,
} from "../src/index.js";
import type { CorpusCase } from "../src/corpus/types.js";
import { PendingRegistry } from "../src/conformance/pending.js";

// The parse surface export (pubid/pubid-ts#226): every new export proved
// against corpus rows — the bundled corpus artifact is the pinned
// testsuite goldens, and the keys fixture is the Ruby reference's own
// lane-key computation (the corpus-lane generator relaton-api-js runs as
// their parity gate; their #176).

interface KeysRow {
  flavor: string;
  input: string;
  canonical: string;
  keys: { norm: string; undated: string; allparts: string };
}

const keysCorpus: KeysRow[] = JSON.parse(
  readFileSync(new URL("../../test/fixtures/parse-keys-corpus.json", import.meta.url), "utf8"),
) as KeysRow[];

// The engine-coverage gaps of the keys fixture: inputs the Ruby reference
// parses but the TS grammar does not yet. Pinned exactly, so a grammar
// round that closes one surfaces here and shrinks the list. The widening
// (grammar feat/index-gap-wave) closed the last one, the iec "-" sheet
// spelling ("IEC 60285-/1:1989"); the list is empty now.
const PARSE_GAPS: readonly string[] = [];

// The keys fixture's canonicals were generated at an earlier Ruby state;
// the grammar rounds since then widened renders (the iho appendix/supplement
// spellings, the S-8A/B part faces, the DIR SUP month forms, the FIPS
// prefix). For these the pinned testsuite corpus - not the stale fixture
// canonical - is the golden, so the row is pinned to its TS canonical and
// the fixture keys are not consulted. When the fixture regenerates at the
// current Ruby, this map empties.
const CANONICAL_DIVERGED: Record<string, string> = {
  "iso:ISO/IEC DIR 1 + IEC SUP:2016-05": "ISO/IEC DIR 1 + IEC SUP:2016-05",
  "iso:ISO/IEC DIR 1 + IEC SUP:2017-05": "ISO/IEC DIR 1 + IEC SUP:2017-05",
  "iso:ISO/IEC DIR 1 + IEC SUP:2018-05": "ISO/IEC DIR 1 + IEC SUP:2018-05",
  "iso:ISO/IEC DIR 1 + IEC SUP:2019-05": "ISO/IEC DIR 1 + IEC SUP:2019-05",
  "iso:ISO/IEC DIR 1 + IEC SUP:2020-05": "ISO/IEC DIR 1 + IEC SUP:2020-05",
  "iho:P-1/22": "IHO P-1 Vol. 22",
  "iho:S-122 Appendix B": "IHO S-122 Appendix B",
  "iho:S-122 Appendix D-2": "IHO S-122 Appendix D-2",
  "iho:S-123 Appendix B": "IHO S-123 Appendix B",
  "iho:S-123 Appendix D-2": "IHO S-123 Appendix D-2",
  "iho:S-5B": "IHO S-5 Part B",
  "iho:S-65 Ap. A": "IHO S-65 Appendix A",
  "iho:S-65 Ap. B": "IHO S-65 Appendix B",
  "iho:S-66 Suppl 1": "IHO S-66 Sup 1",
  "iho:S-66 Suppl 3": "IHO S-66 Sup 3",
  "iho:S-8A": "IHO S-8 Part A",
  "nist:NIST FIPS 140-3": "FIPS PUB 140-3",
};

// The keys fixture's undated / allparts goldens come from the old Ruby
// regex, which stripped any 19xx / 20xx run inside a document number and
// left the delimiters of an ITU paren-year or an IEEE dash-year. These
// rows pin the fixed keys instead. When the Ruby reference takes the same
// rule and the fixture regenerates, this map empties.
const UNDATED_FIXED: Record<string, { undated: string; allparts: string }> = {
  "iso:ISO 11970:2025": { undated: "ISO11970", allparts: "ISO11970" },
  "iso:ISO 20695:2020": { undated: "ISO20695", allparts: "ISO20695" },
  "iso:ISO/AWI TR 19672": { undated: "ISO/AWITR19672", allparts: "ISO/AWITR19672" },
  "iso:ISO/CDTS 19673.2": { undated: "ISO/CDTS19673.2", allparts: "ISO/CDTS19673.2" },
  "iso:ISO/TS 21957:2023": { undated: "ISO/TS21957", allparts: "ISO/TS21957" },
  "iso:ISO/WD 19736": { undated: "ISO/WD19736", allparts: "ISO/WD19736" },
  "iso:ISO 19115 (all parts)": { undated: "ISO19115(ALLPARTS)", allparts: "ISO19115(ALLPARTS)" },
  "itu:ITU-T G.7710/Y.1705 (2001)": { undated: "ITU-TG.7710/Y.1705", allparts: "ITU-TG.7710/Y.1705" },
  "ieee:IEEE Std 802.3-2015": { undated: "IEEESTD802.3", allparts: "IEEESTD802.3" },
};

const ALL_PARTS_FROM_RUBY_TO_ALL_PARTS: Record<string, string> = {
  "iso:ISO/IEC DIR 1 IEC:1986": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:1992": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:1995": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2001": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2004": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2008": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2009": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2011": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2012": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2013": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2014": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2016": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2017": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2018": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2019": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2020": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2021": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2022": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC:2023": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 IEC": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:1986": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:1992": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:1995": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2001": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2004": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2008": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2009": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2011": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2012": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2013": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2014": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2016": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2017": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2018": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2019": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2020": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2021": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2022": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO:2023": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 1 ISO": "ISO/IECDIR1",
  "iso:ISO/IEC DIR 2 IEC:1986": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 IEC:2011": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 IEC:2016": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 IEC:2018": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 IEC:2021": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 IEC": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 ISO:1986": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 ISO:1992": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 ISO:1997": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 ISO:2001": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 ISO:2004": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 ISO:2011": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 ISO:2016": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 ISO:2018": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 ISO:2021": "ISO/IECDIR2",
  "iso:ISO/IEC DIR 2 ISO": "ISO/IECDIR2",
  "iho:S-100 Part 0": "IHOS-100",
  "iho:S-100 Part 10b": "IHOS-100",
  "iho:S-100 Part 11": "IHOS-100",
  "iho:S-100 Part 13": "IHOS-100",
  "iho:S-100 Part 15": "IHOS-100",
  "iho:S-100 Part 16a": "IHOS-100",
  "iho:S-100 Part 18": "IHOS-100",
  "iho:S-100 Part 2": "IHOS-100",
  "iho:S-100 Part 2b": "IHOS-100",
  "iho:S-100 Part 4a": "IHOS-100",
  "iho:S-100 Part 4c": "IHOS-100",
  "iho:S-100 Part 6": "IHOS-100",
  "iho:S-100 Part 8": "IHOS-100",
  "iho:S-100 Part 9a": "IHOS-100",
  "iho:S-4 Part A": "IHOS-4",
  "iho:S-4 Part C": "IHOS-4",
  "iho:S-98 Part B": "IHOS-98",
  "iho:S-98 Part D": "IHOS-98",
  "itu:ITU-R V.574-5": "ITU-RV.574",
  "nist:NIST SP 800-53 Rev. 5": "NISTSP800-53",
  "iec:IEC 61010-2-201:2015+AMD1:2018 CSV": "IEC61010+AMD1CSV",
  "ieee:IEEE 802.3": "IEEESTD802",
  "ieee:IEEE Std 802.3-2015": "IEEESTD802",
  "ieee:IEEE 11073-10101": "IEEESTD11073",
  "ieee:IEEE/ISO/IEC 8802-3": "ISO/IEC/IEEE8802",
};

function expectedKeys(row: KeysRow): KeysRow["keys"] {
  const key = `${row.flavor}:${row.input}`;
  const fixed = { ...row.keys, ...UNDATED_FIXED[key] };
  const allparts = ALL_PARTS_FROM_RUBY_TO_ALL_PARTS[key];
  return allparts === undefined ? fixed : { ...fixed, allparts };
}

/** Deterministic sample: about `stride` rows, evenly spread from the first. */
function sample<T>(rows: T[], stride: number): T[] {
  const out: T[] = [];
  const step = Math.max(1, Math.floor(rows.length / stride));
  for (let i = 0; i < rows.length; i += step) {
    const row = rows[i];
    if (row !== undefined) out.push(row);
  }
  return out;
}

const pending = PendingRegistry.load(fileURLToPath(new URL("../../conformance/pending.yaml", import.meta.url)));

const parseableRows = (cases: CorpusCase[]): CorpusCase[] =>
  cases.filter(
    (c) =>
      c.identifier !== undefined &&
      !pending.has(c.id) &&
      !isErrorCase(c) &&
      !isQuarantined(c) &&
      c.render_unreparseable !== true &&
      c.roundtrip !== true &&
      !isReview(c),
  );

const errorInputs = (cases: CorpusCase[]): CorpusCase[] =>
  cases.filter((c) => isErrorCase(c) && c.input !== undefined);

const corpus = loadBundledCorpus();

// --- the exports are present --------------------------------------------

test("the parse surface exports are present at the package root", () => {
  const functions = [
    "parse",
    "parseOk",
    "render",
    "laneKeys",
    "norm",
    "undatedNorm",
    "allPartsNorm",
    "structuralPart",
    "laneKeysFrom",
    "laneKeysOf",
    "laneCanonicalOf",
  ];
  for (const name of functions) {
    assert.equal(typeof (pubid as Record<string, unknown>)[name], "function", `${name} export`);
  }
  assert.equal(typeof ParseError, "function");
  assert.ok(new ParseError("x", { input: "x" }) instanceof ParseError);
});

// --- lane-key derivation helpers (the Ruby semantics, pinned) -----------

test("norm uppercases and deletes exactly the space character", () => {
  assert.equal(norm("iso 19115-1:2014"), "ISO19115-1:2014");
  assert.equal(norm("NIST SP 800-53 Rev. 5"), "NISTSP800-53REV.5");
  assert.equal(norm("ИСО 639-1"), "ИСО639-1");
});

test("undatedNorm strips every colon-year not followed by a dash", () => {
  // Base and supplement years alike: one rule, no per-flavor casing.
  assert.equal(undatedNorm("ISO9001:2015/AMD1:2018"), "ISO9001/AMD1");
  assert.equal(undatedNorm("ISO19115-1:2014"), "ISO19115-1");
  assert.equal(undatedNorm("IEC61010-2-201:2015+AMD1:2018CSV"), "IEC61010-2-201+AMD1CSV");
  // A dash after the year (a day of an ISO date, not a document year) stays.
  assert.equal(undatedNorm("ISO1234:2020-5"), "ISO1234:2020-5");
});

test("undatedNorm strips a parenthesized date with its parens", () => {
  assert.equal(undatedNorm("ITU-TG.7710/Y.1705(2001)"), "ITU-TG.7710/Y.1705");
  assert.equal(undatedNorm("ITU-TX.509(10/2019)"), "ITU-TX.509");
  assert.equal(undatedNorm("IEEESTD1234-2015(R2020)"), "IEEESTD1234-2015");
});

test("undatedNorm never strips digits of a document number", () => {
  // pubid-ts: the old `:?`-year regex had no colon and no digit boundary.
  assert.equal(undatedNorm("ISO19115"), "ISO19115");
  assert.equal(undatedNorm("ISO19105:2022"), "ISO19105");
  assert.equal(undatedNorm("RFC2045"), "RFC2045");
  assert.equal(undatedNorm("IEC62019"), "IEC62019");
  assert.equal(undatedNorm("ISO19115(ALLPARTS)"), "ISO19115(ALLPARTS)");
  assert.equal(undatedNorm("ISO/CDTS19673.2"), "ISO/CDTS19673.2");
  assert.equal(undatedNorm("ISO9001:20150"), "ISO9001:20150");
  assert.equal(undatedNorm("ISO8000-2019"), "ISO8000-2019");
});

test("laneKeysFrom strips a dash-year only when the parse marks it as the year", () => {
  assert.deepEqual(laneKeysFrom("IEEE Std 802.3-2015", { year: "2015" }), {
    dated: "IEEESTD802.3-2015",
    undated: "IEEESTD802.3",
    all_parts: "IEEESTD802.3",
  });
  assert.equal(laneKeysFrom("ISO 8000-2019", { part: "2019" }).undated, "ISO8000-2019");
  assert.equal(laneKeysFrom("IEEE Std 11073-20101", { year: "2010" }).undated, "IEEESTD11073-20101");
  assert.equal(laneKeysFrom("ISO 8000-2019:2019", { year: 2019, part: "2019" }).undated, "ISO8000-2019");
  assert.equal(laneKeysFrom("IEEE Std 802.3-2015", { year: 2015 }).undated, "IEEESTD802.3");
  assert.equal(laneKeysFrom("IEEE Std 802.3-2015", { year: { value: "2015" } }).undated, "IEEESTD802.3");
});

test("parse strips the IEEE base, supplement and reaffirmation years", () => {
  const cases: [string, string][] = [
    ["IEEE Std 802.3-2015/Cor 1-2017", "IEEESTD802.3/COR.1"],
    ["IEEE Std 1547-2018/Amd 1-2020", "IEEESTD1547/AMD1"],
    ["IEEE Std 1234-2015 (R2020)", "IEEESTD1234"],
    ["IEEE Std 802.3-2015 Redline", "IEEESTD802.3-REDLINE"],
    ["IEEE Std 11073-20101-2004", "IEEESTD11073-20101"],
  ];
  for (const [input, undated] of cases) {
    assert.equal(parse(input, "ieee").keys.undated, undated, input);
  }
});

test("parse gives distinct undated keys for numbers that hold a 19xx / 20xx run", () => {
  const cases: [string, string, string, string][] = [
    ["ISO 19115", "iso", "ISO19115", "ISO19115"],
    ["ISO 19105:2022", "iso", "ISO19105", "ISO19105"],
    ["RFC 2045", "ietf", "RFC2045", "RFC2045"],
    ["IEC 62019", "iec", "IEC62019", "IEC62019"],
  ];
  for (const [input, flavor, undated, allParts] of cases) {
    const { keys } = parse(input, flavor);
    assert.equal(keys.undated, undated, input);
    assert.equal(keys.all_parts, allParts, input);
  }
});

test("allPartsNorm strips the first trailing part, structurally only", () => {
  assert.equal(allPartsNorm("ISO19115-1", "1"), "ISO19115");
  assert.equal(allPartsNorm("ISO/IEC11172-2/COR1", "2"), "ISO/IEC11172/COR1");
  // Ruby sub: first occurrence wins; a part with no undashed tail strips nothing.
  assert.equal(allPartsNorm("ISO53798-2", "2"), "ISO53798");
  // A blank part never strips.
  assert.equal(allPartsNorm("ISO19115", undefined), "ISO19115");
  assert.equal(allPartsNorm("ISO19115", ""), "ISO19115");
});

test("allPartsNorm strips the part with its subpart, never into a longer number", () => {
  // relaton-api-js#188: IEC 60601-1-10 is part 1, subpart 10. The old
  // regex cut the "-1" of "-10" and left IEC60601-10/AMD1.
  assert.equal(allPartsNorm("IEC60601-1-10/AMD1", "1", "10"), "IEC60601/AMD1");
  assert.equal(allPartsNorm("IEC60601-1-10", "1", "10"), "IEC60601");
  // Without the subpart, the part never matches inside a longer token.
  assert.equal(allPartsNorm("IEC60601-1-10/AMD1", "1"), "IEC60601-1-10/AMD1");
  assert.equal(allPartsNorm("ISO1234-10", "1"), "ISO1234-10");
  // A suffix that norm glues onto the part (a space was deleted) still strips.
  assert.equal(allPartsNorm("IEC60050-101ED1", "101"), "IEC60050ED1");
  assert.equal(allPartsNorm("IEC60601-2-20RLV", "2", "20"), "IEC60601RLV");
  assert.equal(allPartsNorm("BS8500-1EXCOMM", "1"), "BS8500EXCOMM");
  // A subpart that the render does not carry falls back to the part alone.
  assert.equal(allPartsNorm("ISO19115-1", "1", "2"), "ISO19115");
});

test("structuralPart reads the own part, else the base part", () => {
  assert.equal(structuralPart({ part: "1" }), "1");
  assert.equal(structuralPart({ base: { part: "2" } }), "2");
  assert.equal(structuralPart({ part: { value: "A" } }), "A");
  assert.equal(structuralPart({ part: { value: 3 } }), "3");
  assert.equal(structuralPart({}), undefined);
});

test("laneKeysFrom and laneKeysOf derive the parse keys", () => {
  assert.deepEqual(laneKeysFrom("IEC 60601-1-10:2013/AMD1:2016", { base: { part: "1", subpart: "10" } }), {
    dated: "IEC60601-1-10:2013/AMD1:2016",
    undated: "IEC60601-1-10/AMD1",
    all_parts: "IEC60601/AMD1",
  });
  assert.equal(parse("IEC 60050-101:1977 ED1", "iec").keys.all_parts, "IEC60050");
  assert.equal(parse("IEC 60601-2-20:2020 RLV", "iec").keys.all_parts, "IEC60601RLV");
  const result = parse("IEC 60601-1-10:2013/AMD1:2016", "iec");
  assert.equal(result.keys.all_parts, "IEC60601/AMD1");
  const identifier = {
    toHuman: () => result.canonical,
    toHash: () => result.components,
  };
  assert.deepEqual(laneKeysOf(identifier), result.keys);
});

const TGPP_LANE_ROWS: readonly { input: string; canonical: string; key: string; allPartsKey: string }[] = [
  {
    input: "3GPP TR 21.905:REL-10/10.0.0",
    canonical: "TR 21.905:REL-10/10.0.0",
    key: "3GPPTR21.905:REL-10/10.0.0",
    allPartsKey: "3GPPTR21.905",
  },
  {
    input: "TR 00.01U:UMTS/3.0.0",
    canonical: "TR 00.01U:UMTS/3.0.0",
    key: "3GPPTR00.01U:UMTS/3.0.0",
    allPartsKey: "3GPPTR00.01U",
  },
];

test("tgpp lane keys carry the 3GPP prefix, the canonical does not", () => {
  for (const row of TGPP_LANE_ROWS) {
    const result = parse(row.input, "tgpp");
    assert.equal(result.canonical, row.canonical, row.input);
    assert.equal(render(row.input, "tgpp"), row.canonical, row.input);
    const expected = { dated: row.key, undated: row.key, all_parts: row.allPartsKey };
    assert.deepEqual(result.keys, expected, row.input);
    assert.deepEqual(laneKeys(row.input, "tgpp"), expected, row.input);
  }
});

test("tgpp toHuman takes withPublisher, as the Ruby to_s(with_publisher:)", () => {
  const identifier = pubid.grammarImplementation("tgpp")!.parse("3GPP TR 21.905:REL-10/10.0.0") as unknown as {
    toHuman(opts?: { withPublisher?: boolean }): string;
    toString(): string;
  };
  assert.equal(identifier.toHuman(), "TR 21.905:REL-10/10.0.0");
  assert.equal(identifier.toHuman({ withPublisher: false }), "TR 21.905:REL-10/10.0.0");
  assert.equal(identifier.toHuman({ withPublisher: true }), "3GPP TR 21.905:REL-10/10.0.0");
  assert.equal(identifier.toString(), "TR 21.905:REL-10/10.0.0");
});

test("laneKeysOf reads laneCanonical when the source gives it", () => {
  const identifier = pubid.grammarImplementation("tgpp")!.parse("TR 00.01U:UMTS/3.0.0");
  assert.equal(laneCanonicalOf(identifier), "3GPP TR 00.01U:UMTS/3.0.0");
  assert.equal(laneKeysOf(identifier).dated, "3GPPTR00.01U:UMTS/3.0.0");
  const plain = { toHuman: () => "TR 00.01U:UMTS/3.0.0", toHash: () => ({}) };
  assert.equal(laneCanonicalOf(plain), "TR 00.01U:UMTS/3.0.0");
  assert.equal(laneKeysOf(plain).dated, "TR00.01U:UMTS/3.0.0");
});

interface RubyRuleRow {
  flavor: string;
  input: string;
  dated: string;
  undated: string;
  all_parts: string;
}

const RUBY_RULE_ROWS: readonly RubyRuleRow[] = [
  { flavor: "gost", input: "GOST 5724-75", dated: "GOST5724-75", undated: "GOST5724", all_parts: "GOST5724" },
  { flavor: "easc", input: "ПМГ 02-93", dated: "ПМГ02-93", undated: "ПМГ02", all_parts: "ПМГ02" },
  { flavor: "jis", input: "JIS A 1016-1:2026", dated: "JISA1016-1:2026", undated: "JISA1016-1", all_parts: "JISA1016" },
  {
    flavor: "w3c",
    input: "W3C CR-2dcontext-20121217",
    dated: "W3CCR-2DCONTEXT-20121217",
    undated: "W3CCR-2DCONTEXT",
    all_parts: "W3CCR-2DCONTEXT",
  },
  {
    flavor: "nist",
    input: "FIPS PUB 100-1e1991",
    dated: "FIPSPUB100-1E1991",
    undated: "FIPSPUB100-1E1991",
    all_parts: "FIPSPUB100-1",
  },
  {
    flavor: "nist",
    input: "NIST SP 800-53 Rev. 5",
    dated: "NISTSP800-53REV.5",
    undated: "NISTSP800-53REV.5",
    all_parts: "NISTSP800-53",
  },
  {
    flavor: "ietf",
    input: "draft-richards-fake-draft-00",
    dated: "DRAFT-RICHARDS-FAKE-DRAFT-00",
    undated: "DRAFT-RICHARDS-FAKE-DRAFT-00",
    all_parts: "DRAFT-RICHARDS-FAKE-DRAFT",
  },
  { flavor: "ccsds", input: "CCSDS 350.9-G-2", dated: "CCSDS350.9-G-2", undated: "CCSDS350.9-G-2", all_parts: "CCSDS350-G" },
  {
    flavor: "iec",
    input: "IEC 60601-1-10:2013/AMD1:2016",
    dated: "IEC60601-1-10:2013/AMD1:2016",
    undated: "IEC60601-1-10/AMD1",
    all_parts: "IEC60601/AMD1",
  },
  {
    flavor: "ieee",
    input: "IEEE Std 802.3-2015",
    dated: "IEEESTD802.3-2015",
    undated: "IEEESTD802.3",
    all_parts: "IEEESTD802",
  },
  { flavor: "ogc", input: "OGC 01-009a", dated: "01-009A", undated: "01-009A", all_parts: "01-009" },
  { flavor: "eu", input: "EU Decision 10/1967", dated: "EUDECISION10/1967", undated: "EUDECISION10/1967", all_parts: "EUDECISION10/1967" },
];

test("the lane keys follow the Ruby exclude(:year) and to_all_parts rule", () => {
  for (const row of RUBY_RULE_ROWS) {
    const expected = { dated: row.dated, undated: row.undated, all_parts: row.all_parts };
    assert.deepEqual(laneKeys(row.input, row.flavor), expected, `${row.flavor}:${row.input} laneKeys`);
    const identifier = pubid.grammarImplementation(row.flavor)!.parse(row.input);
    assert.deepEqual(laneKeysOf(identifier), expected, `${row.flavor}:${row.input} laneKeysOf`);
  }
});

test("laneKeysOf falls back to the string rule when the hash does not rebuild the render", () => {
  const identifier = pubid.grammarImplementation("nist")!.parse("NBS CIRC 24e7sup");
  assert.equal(identifier.toHuman(), "NBS CIRC 24e7sup");
  assert.deepEqual(laneKeysOf(identifier), {
    dated: "NBSCIRC24E7SUP",
    undated: "NBSCIRC24E7SUP",
    all_parts: "NBSCIRC24E7SUP",
  });
});

test("laneKeysFrom reads a two-digit year, a string date and a parts list", () => {
  assert.equal(laneKeysFrom("GOST 5724-75", { _type: "pubid:gost:interstate-standard", year: "75" }).undated, "GOST5724");
  assert.equal(laneKeysFrom("W3C CR-2dcontext-20121217", { date: "20121217" }).undated, "W3CCR-2DCONTEXT");
  assert.equal(laneKeysFrom("JIS A 1016-1:2026", { parts: ["1"], year: 2026 }).all_parts, "JISA1016");
  assert.equal(laneKeysFrom("JIS B 0001-1-2:2010", { parts: ["1", "2"] }).all_parts, "JISB0001");
  assert.equal(laneKeysFrom("01-009a", { _type: "pubid:ogc:document", year: "01" }).undated, "01-009A");
});

test("laneKeysFrom strips a two-digit year once, at its last position, never inside a number", () => {
  assert.equal(laneKeysFrom("GOST 10-10.1-10", { year: "10", base: { year: "10" } }).undated, "GOST10-10.1");
  assert.equal(laneKeysFrom("GOST R ISO 9001-01.1-01", { year: "01" }).undated, "GOSTRISO9001-01.1");
});

test("laneKeysFrom strips a parts list where it renders, never a date month", () => {
  const components = pubid.grammarImplementation("etsi")!.parse("ETSI EN 301 029-10 V1.1.3 (1998-10)").toHash();
  assert.equal(
    laneKeysFrom("ETSI EN 301 029-10 V1.1.3 (1998-10)", components).all_parts,
    "ETSIEN301029V1.1.3(1998-10)",
  );
});

test("the ieee copublished all-parts key has no dangling separators", () => {
  assert.equal(laneKeys("IEC/IEEE 60214-2:2019", "ieee").all_parts, "IEC/IEEE60214");
  assert.equal(laneKeys("IEC/IEEE 60076-57-129:2017", "ieee").all_parts, "IEC/IEEE60076");
});

// --- lane keys against the Ruby reference's own corpus-lane goldens -----

test("norm and undatedNorm reproduce every Ruby-computed key in the corpus lanes", () => {
  // No parse needed: the fixture carries the reference's canonical, so
  // this proves the pure derivations across the whole lane corpus.
  // The IEEE dash-year is the one miss: only the parsed year strips it.
  const misses = keysCorpus.filter(
    (row) => norm(row.canonical) !== row.keys.norm || undatedNorm(row.keys.norm) !== expectedKeys(row).undated,
  );
  assert.deepEqual(
    misses.map((m) => `${m.flavor}:${m.input}`),
    ["ieee:IEEE Std 802.3-2015"],
    "norm/undated derivation drift against the Ruby-computed keys",
  );
});

test("parse reproduces the Ruby canonical and lane keys for the lane corpus rows", () => {
  // Full pipeline over the whole lane corpus: parse -> components ->
  // structural part -> keys, byte-compared against the Ruby key
  // generator's output wherever the canonicals agree.
  const misses: string[] = [];
  const gaps: string[] = [];
  const diverged: string[] = [];
  for (const row of keysCorpus) {
    const key = `${row.flavor}:${row.input}`;
    let result;
    try {
      result = parse(row.input, row.flavor);
    } catch {
      gaps.push(key);
      continue;
    }
    if (result.canonical !== row.canonical) {
      diverged.push(key);
      assert.equal(
        CANONICAL_DIVERGED[key],
        result.canonical,
        `${key}: untracked canonical drift (stale-fixture set needs updating)`,
      );
      continue;
    }
    if (result.keys.dated !== row.keys.norm) {
      misses.push(`${key} dated ${result.keys.dated} != ruby ${row.keys.norm}`);
    }
    const expected = expectedKeys(row);
    if (result.keys.undated !== expected.undated) {
      misses.push(`${key} undated ${result.keys.undated} != ruby ${expected.undated}`);
    }
    if (result.keys.all_parts !== expected.allparts) {
      misses.push(`${key} allparts ${result.keys.all_parts} != ruby ${expected.allparts}`);
    }
  }
  assert.deepEqual(gaps, [...PARSE_GAPS], "untracked parse gaps in the keys fixture");
  assert.equal(diverged.length, Object.keys(CANONICAL_DIVERGED).length, "divergence set size");
  assert.deepEqual(misses, [], "parse/laneKeys drift against the Ruby reference");
});

test("laneKeys() and render() agree with parse() for the sampled rows", () => {
  for (const row of sample(keysCorpus, 25)) {
    const result = parse(row.input, row.flavor);
    assert.deepEqual(laneKeys(row.input, row.flavor), result.keys, row.input);
    assert.equal(render(row.input, row.flavor), result.canonical, row.input);
  }
});

// --- parse / render / components against the bundled corpus rows --------

test("parse components, canonical, urn, year and part match the corpus rows", () => {
  const misses: string[] = [];
  let checked = 0;
  for (const [flavor, payloads] of corpus.flavors) {
    for (const row of sample(parseableRows(payloads.cases), 2)) {
      checked += 1;
      const result = parse(row.representations.human, flavor);
      const hash = row.identifier!;
      assert.deepEqual(result.components, hash, `${row.id} components`);
      if (result.canonical !== row.representations.human) {
        misses.push(`${row.id} canonical ${result.canonical} != ${row.representations.human}`);
      }
      // The runner's contract: the URN is asserted when the corpus
      // expects one (emission-where-none is the engine's business, not
      // the surface's - the reference's own gate does not assert it).
      if (row.representations.urn !== undefined && result.urn !== row.representations.urn) {
        misses.push(`${row.id} urn ${String(result.urn)} != ${row.representations.urn}`);
      }
      const expectedYear = typeof hash["year"] === "number" ? String(hash["year"]) : hash["year"];
      if (result.year !== expectedYear) {
        misses.push(`${row.id} year ${String(result.year)} != ${String(expectedYear)}`);
      }
      // The structural part: the row's own part facet, else the base's.
      const base = hash["base"] as Record<string, unknown> | undefined;
      const rawPart = hash["part"] ?? base?.["part"];
      const expectedPart =
        typeof rawPart === "string"
          ? rawPart
          : rawPart !== undefined && rawPart !== null && typeof rawPart === "object"
            ? String((rawPart as Record<string, unknown>)["value"])
            : undefined;
      if (result.part !== expectedPart) {
        misses.push(`${row.id} part ${String(result.part)} != ${String(expectedPart)}`);
      }
    }
  }
  assert.ok(checked > 50, `expected a real sample, got ${checked}`);
  assert.deepEqual(misses, [], "parse drift against the corpus rows");
});

function keepsOnlyCharactersOf(reduced: string, source: string): boolean {
  let position = 0;
  for (const character of reduced) {
    position = source.indexOf(character, position);
    if (position === -1) return false;
    position += character.length;
  }
  return true;
}

function laneCanonicalFor(flavor: string, canonical: string): string {
  return flavor === "tgpp" ? `3GPP ${canonical}` : canonical;
}

test("the sampled corpus rows satisfy the lane-key invariants", () => {
  const misses: string[] = [];
  for (const [flavor, payloads] of corpus.flavors) {
    for (const row of sample(parseableRows(payloads.cases), 1)) {
      const result = parse(row.representations.human, flavor);
      const keys = result.keys;
      assert.equal(keys.dated, norm(laneCanonicalFor(flavor, result.canonical)), `${row.id} dated`);
      // The undated strip is idempotent: no strippable year remains.
      if (undatedNorm(keys.undated) !== keys.undated) {
        misses.push(`${row.id} undated ${keys.undated} still carries a year`);
      }
      if (!keepsOnlyCharactersOf(keys.undated, keys.dated) || !keepsOnlyCharactersOf(keys.all_parts, keys.dated)) {
        misses.push(`${row.id} undated ${keys.undated} / all_parts ${keys.all_parts} add characters to ${keys.dated}`);
      }
      if (keys.all_parts.length > keys.undated.length) {
        misses.push(`${row.id} all_parts ${keys.all_parts} is longer than undated ${keys.undated}`);
      }
    }
  }
  assert.deepEqual(misses, [], "lane-key invariant violations");
});

test("render returns the canonical human for the corpus rows", () => {
  for (const [flavor, payloads] of corpus.flavors) {
    for (const row of sample(parseableRows(payloads.cases), 1)) {
      assert.equal(render(row.representations.human, flavor), row.representations.human, row.id);
    }
  }
});

// --- parse_ok: the verdict helper ----------------------------------------

test("parseOk is true for corpus positives and false for the expect-error negatives", () => {
  const wrong: string[] = [];
  let positives = 0;
  let negatives = 0;
  for (const [flavor, payloads] of corpus.flavors) {
    for (const row of sample(parseableRows(payloads.cases), 1)) {
      positives += 1;
      if (!parseOk(row.representations.human, flavor)) wrong.push(`${row.id} rejected`);
    }
    for (const row of sample(errorInputs(payloads.negatives), 1)) {
      negatives += 1;
      if (parseOk(row.input!, flavor)) wrong.push(`${row.id} accepted`);
    }
  }
  assert.ok(positives > 40 && negatives > 20, `thin sample: ${positives}+/${negatives}-`);
  assert.deepEqual(wrong, [], "verdict drift against the corpus rows");
});

test("parseOk is false for unknown flavors and never throws", () => {
  assert.equal(parseOk("ISO 9001:2015", "no_such_flavor"), false);
  assert.equal(parseOk("", "iso"), false);
  assert.equal(parseOk("complete garbage", "iso"), false);
});

// --- the surfaced error class ---------------------------------------------

test("rejections raise the surfaced ParseError with the input and flavor", () => {
  try {
    parse("complete garbage", "iso");
    assert.fail("expected a ParseError");
  } catch (error) {
    assert.ok(error instanceof ParseError, `got ${(error as Error).constructor.name}`);
    assert.ok(error instanceof Error);
    assert.equal((error as ParseError).name, "ParseError");
    assert.equal((error as ParseError).input, "complete garbage");
    assert.equal((error as ParseError).flavor, "iso");
    assert.match((error as Error).message, /cannot parse/);
  }
});

test("unknown flavors raise ParseError naming the flavor", () => {
  try {
    parse("ISO 9001:2015", "no_such_flavor");
    assert.fail("expected a ParseError");
  } catch (error) {
    assert.ok(error instanceof ParseError);
    assert.equal((error as ParseError).flavor, "no_such_flavor");
    assert.match((error as Error).message, /unknown flavor/);
  }
});

test("engine failures ride as the cause of the ParseError", () => {
  try {
    parse("complete garbage", "iso");
    assert.fail("expected a ParseError");
  } catch (error) {
    assert.ok(error instanceof ParseError);
    assert.ok((error as ParseError).cause !== undefined, "expected a preserved cause");
  }
});
