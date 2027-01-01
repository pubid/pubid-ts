//! The bsi semantic delta over the generated substrate
//! (pubid/pubid-grammar#162): the builder — dispatch, attribute
//! extraction, the specialized build paths, the adopted-identifier
//! routing, and the supplement/consolidated wrapping — plus the
//! parser.rb input normalization. Pure — no `node:*` module, no engine
//! import — so both entries (the node barrel over the wasm artifact
//! runtime, the worker entry over the pure-TS worker engine) run the
//! same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the hand grammar.ts's captures spell it unchanged
//! (the 92-capture surface matched the artifact's bindings row for
//! row), so this delta reads one shape on both engines without
//! re-spelling.

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import { PubidDate, Publisher } from "../../model/component.js";
import { BaseIdentifier } from "../../model/identifier.js";
import { AdoptedEuropeanNormClass as CenAdoptedEuropeanNormClass } from "../cen_cenelec/model.js";
import {
  AddendumDocumentClass,
  AdoptedEuropeanNormClass,
  AdoptedInternationalStandardClass,
  AerospaceStandardClass,
  Amendment,
  BsiCode,
  BsiIdentifier,
  BundledIdentifierClass,
  BritishStandardClass,
  CommitteeDocumentClass,
  ConsolidatedIdentifierClass,
  Corrigendum,
  DetailedSpecificationClass,
  DiscClass,
  ExpertCommentaryClass,
  ExplanatorySupplementClass,
  FlexClass,
  IndexClass,
  MethodClass,
  NationalAnnexClass,
  SectionClass,
  SetClass,
  StandaloneAmendmentClass,
  SupplementDocumentClass,
  SupplementaryIndexClass,
  TestMethodClass,
  ValueAddedPublicationClass,
  locateStage,
  DEFAULT_TYPED_STAGE,
  TYPE_CLASSES,
  type BsiTypedStage,
} from "./model.js";
import type { IdentifierStatic } from "../../model/identifier.js";

/** The document series BSI cites with its `BSI` publisher prefix in front
 * (`BSI PAS 2031:2019`). `BS` is the British Standard series itself and is
 * never preceded by it — the prefix is not part of the identity, so it is
 * dropped before the baked grammar runs. */
const BSI_PREFIXED_SERIES = ["PAS", "PD", "DD", "BIP", "BS"] as const;

/** `BSI PAS 2031:2019` is the external spelling of `PAS 2031:2019`; the
 * prefix strip drops it. `BSI Flex` and a bare `BSI` stay. */
const BSI_PREFIX = new RegExp(`^BSI\\s+(?=(?:${BSI_PREFIXED_SERIES.join("|")})\\b)`);

/** Everything the gem does to the input before the baked grammar runs
 * (`Pubid::Bsi::Identifier.preparse`, pubid#912 Tranche A): the prefix
 * strip, then the spelling variants the grammar does not model. Each is the
 * same document printed another way, so the identity is unchanged and the
 * renderers print the canonical spelling.
 *
 * - `Bs 434:1931`: the lower-case series spelling of `BS`
 * - `BS ENISO 14951-10:1999`: the glued `EN ISO` copublisher tokens
 * - `NA+A1:2014 to BS EN1991-1-7:2006+A1:2014`: the glued `EN` of the
 *   catalogue's amendment-mapping national annex (pubid#1009), both the
 *   `BS EN<digit>` and `BSEN<digit>` glued prints folded to `BS EN <digit>`
 * - `NA TO BS EN 1990-2:2026`: the upper-case `TO` of the national annex
 *   form (the grammar spells it `NA to BS EN …`)
 * - `BS EN 13445‐3:2021`: a typographic hyphen (U+2010 …) in a part
 *   separator
 * - `BS 236 1929`: the year separated by a space, no colon
 */
const LOWER_CASE_SERIES = /^Bs\s+(?=\d)/;
const GLUED_EN_ISO = /^BS ENISO\s+(?=\d)/;
const GLUED_EN = /\bBS\s*EN\s*(?=\d)/;
const UPPER_CASE_NA_TO = /^NA TO\s+(?=BS\b)/;
const TYPOGRAPHIC_HYPHENS = /[‐‑‒–−]/gu;
const SPACE_SEPARATED_YEAR = /^(BS\s+\d+)\s+(\d{4})$/;

/** Tranche C — the residual catalogue spellings (pubid#912) folded onto the
 *  spelling the grammar reads; each is the same document printed another
 *  way and renders the canonical (normalized) form. */
const AU_SECTION = /^(BS AU\s+\d+):Part\s+([0-9A-Za-z.]+):Section\s+([0-9A-Za-z.]+)(:\d{4})$/;
const CP_RANGE_YEAR = /^(CP\s+\d+(?:-\d+)?)\/(\d+(?:-\d+)?)\s+\((\d{4})\)$/;
const ISO_PARTS_WORD = /^(BS ISO\/IEC\s+\d+)\s+PARTS\s+(\d+-\d+)(:\d{4})$/;
const ISO_PART_LIST = /^(BS ISO\/IEC\s+\d+)\s+(\d+-\d+(?:,\s?\d+-\d+)+)(:\d{4})$/;
const REVISIONED_PARTS = /^(BS(?:\s+[A-Z0-9]+)?\s+\d+)\s+\((\d+R)\)\s+parts\s+([0-9A-Za-z]+)\s+and\s+([0-9A-Za-z]+)(:\d{4})$/;
const CEN_PART_AND = /^(BS EN(?: ISO)?\s+\d+(?:[-.]\d+)+)\s+and\s+(\d+)(:\d{4})$/;
const CEN_ISSUE = /^(BS EN\s+\d+(?:[-.]\d+)*)\/Issue\s+(\d+)(:\d{4})$/;
const CEN_SERIES_PART = /^(BS EN\s+\d+):(\d{4})\s+Series\s+Part\s+(\d+)-(\d+)$/;
const PAS_CORR_DATE = /^(PAS\s+\d+(?:-\d+)*)\s+Corr\s+(\d+)\s+\((\d{2})\/(\d{2})\)$/;

/** Tranche D (pubid-grammar#226) — the remaining catalogue rows of
 * relaton-data-bsi#2: the normalising folds and the curated enumerated
 * exceptions (product/form qualifiers, typos, the ASIS/BSI twin). */
const ISO_PARTS_RANGE = /^(BS ISO\/IEC\s+\d+)\s+\(Pts\s+(\d+-\d+)\)(:\d{4})$/;
const BS_EN_PARTS_RANGE = /^(BS EN(?:\s+ISO)?\s+\d+)\s+Parts\s+(\d+-\d+)(:\d{4})$/;
const SET_IWA_MEMBER = /^(BS .+\+ )(IWA\s+)/;
const METHOD_LIST = /^(BS \d+(?:-\d+)?:Methods )([0-9A-Z]+); ([0-9A-Z]+) \[\.\.\.\](:\d{4})$/;
const ELISION = /\s+\[\.\.\.\](?=:\d{4}$)/;

const CATALOGUE_EXCEPTIONS: Record<string, string> = {
  "ITS MF- BS 15000:2000": "BS 15000:2000",
  "SET of 188 - BS EN 1991-1-2:2002 & NA": "BS EN 1991-1-2:2002",
  "BS EN 1053:1996 (BS 2782-11:METHOD 1112B:1996)": "BS EN 1053:1996",
  "BS EN ISO 8501-1:Supplement:2001": "BS EN ISO 8501-1:2001",
  "BS EN 1794-2:2003 v1": "BS EN 1794-2:2003",
  "BS ISO/IEC 14478-2:1998 v2": "BS ISO/IEC 14478-2:1998",
  "BS EN 17549-2:2023 (CD-ROM)": "BS EN 17549-2:2023",
  "BS ISO/IEC TR14496-9:2004 (CD-ROM)": "BS ISO/IEC TR14496-9:2004",
  "BS EN 61000-3-3:2013+A2:2021 SET": "BS EN 61000-3-3:2013+A2:2021",
  "BS EN ISO 19650-2:2018 & Revised NA": "BS EN ISO 19650-2:2018",
  "PAS 78:2005 CD ROM Format": "PAS 78:2005",
  "BS AU 140/1 1967 BS AU 48 1965": "BS AU 140-1:1967",
  "BS ISO/IEC 27001:2005/BS 7799-2:2005": "BS ISO/IEC 27001:2005",
  "ASIS/BSI BCM.01:2010": "BS BCM.01:2010",
  "Advanced Access ISO/IEC 20000-1": "ISO/IEC 20000-1",
  // Tranche E — the 78 catalogue product-form rows of the #912 §4.1
  // classification (pubid#912; pubid-grammar#226 "SPECIAL CASE"): exact
  // printed ids mapped to the base designation the fetcher cleanup strips.
  // parenthesised product/format qualifier (42)
  "BS 1339-2:2009 (CD-ROM)": "BS 1339-2:2009",
  "BS 25999-1:2006 (Spanish) (Paperback)": "BS 25999-1:2006 (Spanish)",
  "BS 25999-1:2006 (USA Edition)": "BS 25999-1:2006",
  "BS 25999-2:2007 (Spanish) (Paperback)": "BS 25999-2:2007 (Spanish)",
  "BS 25999-2:2007 (USA Edition)": "BS 25999-2:2007",
  "BS 5261C:2005 (Pack of 10)": "BS 5261C:2005",
  "BS 5261C:2005 (Pack of 100 laminated)": "BS 5261C:2005",
  "BS 5261C:2005 (Pack of 20)": "BS 5261C:2005",
  "BS 5261C:2005 (Pack of 50)": "BS 5261C:2005",
  "BS 5983-6:1983 (AS ISO 6811:1983)": "BS 5983-6:1983",
  "BS 6068-5.24:1999 (AS ISO 14669:1999)": "BS 6068-5.24:1999",
  "BS 7000-6:2005 (large print version)": "BS 7000-6:2005",
  "BS 7255:2001 (UPDATED POCKET BOOK A6)": "BS 7255:2001",
  "BS 7255:2001 (pocket book a6)": "BS 7255:2001",
  "BS 7799 User Desktop Version (A5 PK5)": "BS 7799",
  "BS 8541-2:2011 (CD-ROM)": "BS 8541-2:2011",
  "BS EN 50341 Parts 1-3:2001 (CD-ROM)": "BS EN 50341-1-3:2001",
  "BS EN 50361:2001 (CAD files)": "BS EN 50361:2001",
  "BS EN 60118-6:1999 (Edition 2)": "BS EN 60118-6:1999",
  "BS EN 61158-6:2004 (CD-ROM)": "BS EN 61158-6:2004",
  "BS EN 61850-7-3:2011+A1:2020 (CD-ROM)": "BS EN 61850-7-3:2011+A1:2020",
  "BS EN 61850-7-4:2010+A1:2020 (CD-ROM)": "BS EN 61850-7-4:2010+A1:2020",
  "BS EN ISO 13628-4:2010 (CD-ROM)": "BS EN ISO 13628-4:2010",
  "BS EN ISO 15223-1:2016 (CD-ROM)": "BS EN ISO 15223-1:2016",
  "BS EN ISO 15223-1:2021+A1:2025 (CD-ROM+PDF)": "BS EN ISO 15223-1:2021+A1:2025",
  "BS EN ISO 19011:2002 (A5 Laminated)": "BS EN ISO 19011:2002",
  "BS EN ISO 19011:2002 (A5 VERSION)": "BS EN ISO 19011:2002",
  "BS EN ISO 4413:2010 (CD-ROM)": "BS EN ISO 4413:2010",
  "BS EN ISO 5943:2006 (EDTN 1)": "BS EN ISO 5943:2006",
  "BS EN ISO 9001:2000 (A5 Laminated)": "BS EN ISO 9001:2000",
  "BS EN ISO 9001:2008 (A5 Laminated)": "BS EN ISO 9001:2008",
  "BS IEC 61691-1-1:2004 (CD-ROM)": "BS IEC 61691-1-1:2004",
  "BS IEC 61691-4:2004 (CD ROM)": "BS IEC 61691-4:2004",
  "BS IEC 61691-5:2004 (CD ROM)": "BS IEC 61691-5:2004",
  "BS ISO 12640-3:2007 (CD-ROM)": "BS ISO 12640-3:2007",
  "BS ISO 12640-5:2013 (CD-ROM)": "BS ISO 12640-5:2013",
  "BS ISO 6811:1998 (AS BS 5983-6:1983)": "BS ISO 6811:1998",
  "BS ISO/IEC 15948:2004 (CD-ROM)": "BS ISO/IEC 15948:2004",
  "BS ISO/IEC 1989:2014 (CD-ROM)": "BS ISO/IEC 1989:2014",
  "BS ISO/IEC 9075-9:2001 (CD-ROM)": "BS ISO/IEC 9075-9:2001",
  "BS ISO/IEC 9945 (Pts 1-4):2003 (CD-ROM)": "BS ISO/IEC 9945-1-4:2003",
  "PAS 79:2007 (Hard Copy)": "PAS 79:2007",
  // trailing SET / - SET (set product) (13)
  "BS 1006:B01C:LFS4:1990 - SET": "BS 1006:B01C:LFS4:1990",
  "BS 2059/1:1957 - SET": "BS 2059/1:1957",
  "BS 2059/2:1957 - SET": "BS 2059/2:1957",
  "BS 2059/3:1957 - SET": "BS 2059/3:1957",
  "BS 3999-5:1990 - SET": "BS 3999-5:1990",
  "BS 7671:2018+A4:2026 - SET": "BS 7671:2018+A4:2026",
  "BS 8895 Series - SET": "BS 8895",
  "BS EN 60384-20:1999 - SET": "BS EN 60384-20:1999",
  "BS EN 60512-11-8:1999 - SET": "BS EN 60512-11-8:1999",
  "BS EN 61196-3:1999 - SET": "BS EN 61196-3:1999",
  "BS EN ISO 15755:2000 - SET": "BS EN ISO 15755:2000",
  "BS ISO 15360-1:2000 - SET": "BS ISO 15360-1:2000",
  "BS ISO/IEC 17799 GERMAN - SET": "BS ISO/IEC 17799",
  // trailing product-form / marketing words (23)
  "BS 308 Students Edition": "BS 308",
  "BS 5499 CD-ROM": "BS 5499",
  "BS 8800 HEALTH SAFETY ELECTRONIC BOOK": "BS 8800",
  "BS 8888:2002 CD-ROM": "BS 8888:2002",
  "BS 8888:2013 CDROM": "BS 8888:2013",
  "BS 8888:2017 CDROM": "BS 8888:2017",
  "BS EN 1794-2:2003 Version 1": "BS EN 1794-2:2003",
  "BS EN 20105-A02:1994 Grey Colour Scales": "BS EN 20105-A02:1994",
  "BS EN 20105-A03:1994 Colour Scale": "BS EN 20105-A03:1994",
  "BS EN ISO 15223-1:2021+A1:2025 CD-ROM": "BS EN ISO 15223-1:2021+A1:2025",
  "BS ISO 55000 Series Kit": "BS ISO 55000",
  "BS ISO 55000:2014 Combined IAM": "BS ISO 55000:2014",
  "BS ISO/IEC 14478-2:1998 Version 2": "BS ISO/IEC 14478-2:1998",
  "BS ISO/IEC 14651:2001 CD-ROM": "BS ISO/IEC 14651:2001",
  "PAS 233:2021 Congolese French": "PAS 233:2021",
  "PAS 234:2021 Congolese French": "PAS 234:2021",
  "PAS 235:2022 Congolese French": "PAS 235:2022",
  "PAS 78:2005 Audio format": "PAS 78:2005",
  "PAS 78:2005 Easyread Format": "PAS 78:2005",
  "PAS 78:2005 Large Print": "PAS 78:2005",
  "PAS 78:2006 WELSH TRANSLATION": "PAS 78:2006",
  "PAS 9980:2022 - Digital": "PAS 9980:2022",
  "PAS 9980:2022 - Hardcopy": "PAS 9980:2022",
  // Graduated from the testsuite negative ledger (pubid-testsuite round).
  "BS 5499-11:2002 (AMD 16783)": "BS 5499-11:2002",
  "PD ISO 22000:2018 Handbook": "PD ISO 22000:2018",
  "PD ISO 45001:2018 Handbook": "PD ISO 45001:2018",
};

/** A peel is a judgment about inputs — the CODEGEN-SPEC section 3 residue. */
export function preprocessBsi(input: string): string {
  let string = input.replace(BSI_PREFIX, "");
  if (Object.prototype.hasOwnProperty.call(CATALOGUE_EXCEPTIONS, string)) {
    return CATALOGUE_EXCEPTIONS[string]!;
  }
  string = string.replace(LOWER_CASE_SERIES, "BS ");
  string = string.replace(GLUED_EN_ISO, "BS EN ISO ");
  string = string.replace(GLUED_EN, "BS EN ");
  string = string.replace(UPPER_CASE_NA_TO, "NA to ");
  string = string.replace(TYPOGRAPHIC_HYPHENS, "-");
  string = string.replace(SPACE_SEPARATED_YEAR, "$1:$2");
  string = string.replace(AU_SECTION, "$1-$2-$3$4");
  string = string.replace(CP_RANGE_YEAR, "$1, $2:$3");
  string = string.replace(ISO_PARTS_WORD, "$1-$2$3");
  string = string.replace(
    ISO_PART_LIST,
    (_m: string, a: string, list: string, y: string) => `${a}-${list.replace(/, ?/g, "-")}${y}`,
  );
  string = string.replace(REVISIONED_PARTS, "$1-($2)-$3 and $4$5");
  string = string.replace(CEN_PART_AND, "$1 to $2$3");
  string = string.replace(CEN_ISSUE, "$1/$2$3");
  string = string.replace(CEN_SERIES_PART, "$1-$3 to $4:$2");
  string = string.replace(PAS_CORR_DATE, "$1:20$4+C$2:20$4");
  string = string.replace(ISO_PARTS_RANGE, "$1-$2$3");
  string = string.replace(BS_EN_PARTS_RANGE, "$1-$2$3");
  string = string.replace(SET_IWA_MEMBER, "$1BS $2");
  string = string.replace(METHOD_LIST, "$1$2 and $3$4");
  return string.replace(ELISION, "");
}

const isObj = (v: unknown): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// Parse-tree numbers arrive as {number: "1000"} (the rule's own .as).
const numv = (v: unknown): string | undefined => {
  if (isObj(v)) return strv(v["number"]);
  return strv(v);
};

const strv = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  if (Array.isArray(v)) {
    if (v.length === 0) return undefined;
    const joined = v.flat(Infinity as 10).map(String).join("");
    return joined.length > 0 ? joined : undefined;
  }
  const s = String(v).trim();
  return s.length > 0 ? s : undefined;
};

/** A captured separator is read RAW: strv() trims, so the space the
 *  catalogue printed as its separator ("BS AU 159 CV:1974",
 *  "BS 2782 Introduction:1975") would be lost. */
const rawSep = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  const s = Array.isArray(v) ? v.flat(Infinity as 10).map(String).join("") : String(v);
  return s.length > 0 ? s : undefined;
};

function flatten(data: Tree): TreeObject {
  return Array.isArray(data) ? (Object.assign({}, ...data) as TreeObject) : (data as TreeObject);
}

type Ctor = new (attrs?: Record<string, unknown>) => BsiIdentifier;

const ctor = (klass: IdentifierStatic): Ctor => klass as unknown as Ctor;

function pub(body: string): Publisher {
  return new Publisher({ body });
}

// The adopted routing mirrors the gem: a routed branch that fails to
// parse RAISES through (build_adopted_identifier calls the foreign
// parser directly), which is what rejects e.g. "BS HD 629.1 S3:2019".
function tryForeign(
  flavor: string,
  raw: string,
  resolveForeign: ForeignResolver,
): Identifier | undefined {
  const impl = resolveForeign(flavor);
  if (impl === undefined) return undefined;
  return impl.parse(raw);
}

// --- Supplements ---------------------------------------------------------------------

interface SuppData {
  type: "amendment" | "corrigendum";
  number: string | undefined;
  year: string | undefined;
  separator: string;
  amd_suffix_form: boolean;
}

function extractSupplementsFromArray(supps: unknown[]): SuppData[] {
  return supps.map((s) => {
    const supp = isObj(s) && s["supplement"] !== undefined ? (s["supplement"] as TreeObject) : (isObj(s) ? s : ({} as TreeObject));
    const separator = supp["amd_sep_slash"] !== undefined ? "/" : "+";
    return {
      type: supp["amd_number"] !== undefined ? ("amendment" as const) : ("corrigendum" as const),
      number: strv(supp["amd_number"] ?? supp["cor_number"]),
      year: strv(supp["amd_year"] ?? supp["cor_year"]),
      separator,
      amd_suffix_form: supp["amd_sep_plus"] === undefined && supp["amd_sep_slash"] === undefined,
    };
  });
}

function extractSupplements(data: TreeObject): SuppData[] {
  const raw = data["supplements"];
  if (raw === undefined) return [];
  const arr = (Array.isArray(raw) ? (raw as unknown[]).flat(Infinity as 10) : [raw])
    .filter((x) => isObj(x) || (Array.isArray(x) && x.length > 0));
  if (arr.length === 0) return [];
  return extractSupplementsFromArray(arr);
}

function expandYear(yearVal: string | undefined): string | undefined {
  if (yearVal === undefined) return undefined;
  if (yearVal.length === 2) return String(2000 + Number(yearVal));
  return yearVal;
}

function wrapWithConsolidated(base: BsiIdentifier, supplementsData: SuppData[]): BsiIdentifier {
  const supplementIds = supplementsData.map((supp) => {
    const yearVal = expandYear(supp.year);
    if (supp.type === "amendment") {
      return new Amendment({
        base,
        number: supp.number,
        year: yearVal,
        separator: supp.separator,
        amd_suffix_form: supp.amd_suffix_form ? true : false,
      });
    }
    return new Corrigendum({
      base,
      number: supp.number,
      year: yearVal,
      separator: supp.separator,
    });
  });
  const wrapper = new (ctor(ConsolidatedIdentifierClass))({
    identifiers: [base, ...supplementIds],
  });
  // The gem serializes the FIRST member's typed stage onto the
  // consolidated wrapper itself.
  (wrapper as unknown as Record<string, unknown>)["typedStage"] =
    (base as unknown as Record<string, unknown>)["typedStage"];
  return wrapper;
}

function wrapWithExpertCommentary(baseId: BsiIdentifier, original: TreeObject): BsiIdentifier {
  // The grammar nests the topic/full flags under an "expert_commentary"
  // subtree.
  const ec = isObj(original["expert_commentary"]) ? (original["expert_commentary"] as TreeObject) : {};
  const flags = { ...ec, ...original };
  let format = "abbr";
  if (flags["expert_commentary_full"] !== undefined) format = "full";
  else if (flags["expert_commentary_topic"] !== undefined) format = "abbr_with_topic";
  const topic = strv(flags["expert_commentary_topic"]);
  return new (ctor(ExpertCommentaryClass))({ base: baseId, format, topic });
}

// --- Attribute extraction ------------------------------------------------------------

function partsToAttrs(partsVal: unknown): { part?: string | undefined; subpart?: string | undefined } {
  const arr = Array.isArray(partsVal) ? (partsVal as unknown[]).flat(Infinity as 10) : partsVal !== undefined ? [partsVal] : [];
  if (arr.length === 0) return {};
  const first = isObj(arr[0]) ? (arr[0] as TreeObject) : undefined;
  if (first === undefined) return {};
  const partStr = strv(first["part"]) ?? "";
  if (first["subpart"] !== undefined) {
    return { part: partStr, subpart: strv(first["subpart"]) };
  }
  const components = partStr.split("-");
  if (components.length > 1) {
    return { part: components[0], subpart: components[1] };
  }
  return { part: partStr };
}

function locateKlass(parsedHash: TreeObject): IdentifierStatic {
  if (parsedHash["flex_type"] !== undefined) return FlexClass;
  if (parsedHash["na_prefix"] !== undefined) return NationalAnnexClass;
  if (parsedHash["prefix"] !== undefined) return AerospaceStandardClass;

  const adopted = strv(parsedHash["adopted_string"]);
  if (adopted !== undefined && /^EN\s+\d/.test(adopted)) return AdoptedEuropeanNormClass;
  if (adopted !== undefined) return AdoptedInternationalStandardClass;

  const typeStr = strv(parsedHash["type"]) ?? strv(parsedHash["stage"]) ?? "";
  // Unknown abbreviations fall back to the DEFAULT_TYPED_STAGE (a
  // published British Standard).
  const stage = locateStage(typeStr.toUpperCase()) ?? DEFAULT_TYPED_STAGE;
  return TYPE_CLASSES[stage.typeCode] ?? BritishStandardClass;
}

/** The registry entry the parse selected (stashed on the instance;
 * the wire serializes it for non-default typed stages). */
function selectedStage(parsedHash: TreeObject): BsiTypedStage {
  const typeStr = strv(parsedHash["type"]) ?? strv(parsedHash["stage"]) ?? "";
  return locateStage(typeStr.toUpperCase()) ?? DEFAULT_TYPED_STAGE;
}

function assignAttributes(data: TreeObject): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};

  if (data["publisher"] !== undefined) attrs["publisher"] = pub(strv(data["publisher"]) ?? "BS");
  if (data["prefix"] !== undefined) attrs["prefix"] = strv(data["prefix"]);
  if (data["flex_prefix"] !== undefined) attrs["flex_prefix"] = strv(data["flex_prefix"]);
  if (data["number"] !== undefined) attrs["number"] = strv(data["number"]);
  if (data["iteration"] !== undefined) {
    const iterationObj = isObj(data["iteration"]) ? (data["iteration"] as TreeObject) : undefined;
    const iterationVal = iterationObj !== undefined ? strv(iterationObj["iteration"]) : strv(data["iteration"]);
    if (iterationVal !== undefined && iterationVal !== "") attrs["iteration"] = iterationVal;
  }
  const partsAttr = partsToAttrs(data["parts"]);
  if (partsAttr.part !== undefined) attrs["part"] = partsAttr.part;
  if (partsAttr.subpart !== undefined) attrs["subpart"] = partsAttr.subpart;
  // A plain part arrives as the flat `part` string when the grammar bound no
  // `parts` array — the dotted-part face (BS 6002.2:2007, BS 3L.65:1971) and
  // the space-separated CECC second number (BS CECC 30201 001:1981). The
  // `parts` array form wins when both are bound (pubid#912).
  if (attrs["part"] === undefined && data["part"] !== undefined) {
    const flatPart = isObj(data["part"]) ? strv((data["part"] as TreeObject)["part"]) : strv(data["part"]);
    if (flatPart !== undefined) attrs["part"] = flatPart;
  }
  // pubid#912 — the printed facets the withdrawn catalogue carries between
  // the number and the date. They are spellings, not components, so they
  // pass through verbatim. A captured separator may be the space itself,
  // which strv() would trim away — read those raw.
  if (data["supplement_code"] !== undefined) attrs["supplement_code"] = strv(data["supplement_code"]);
  if (data["print_code"] !== undefined) attrs["print_code"] = strv(data["print_code"]);
  if (data["print_code_sep"] !== undefined) attrs["print_code_sep"] = rawSep(data["print_code_sep"]);
  if (data["revision"] !== undefined) attrs["revision"] = strv(data["revision"]);
  if (data["revision_sep"] !== undefined) attrs["revision_sep"] = rawSep(data["revision_sep"]);
  // The dotted-part capture is the "." itself; the attribute is the flag,
  // and the dotted tail the grammar bound as `part` keeps its place.
  if (data["dotted_part"] !== undefined) attrs["dotted_part"] = true;
  // pubid#912 Tranche B — the slash sub-part face (BS 1673-5/5.1:1963).
  if (data["slash_subpart"] !== undefined) attrs["slash_subpart"] = strv(data["slash_subpart"]);
  // The space-separated second number of the CECC series (BS CECC 30201
  // 001:1981): the capture is the space, the attribute the flag.
  if (data["space_sep_part"] !== undefined) attrs["space_separated_part"] = true;
  // The grammar's `reaffirmed` capture holds the printed digits ("12" for
  // (R12), "2002" for (R2002)); the model calls it `reaffirmation_year`,
  // shared with the adoption wrappers.
  if (data["reaffirmed"] !== undefined) attrs["reaffirmation_year"] = strv(data["reaffirmed"]);
  // The word forms of a division (grammar feat/index-gap-wave,
  // relaton/relaton#45): the ":Group 09" and ":Part 1" tails bind their
  // ids under their own names, so the model can tell ":Part 1" from
  // the "-1" part suffix. A section riding the word-form part keeps the
  // section_suffix subtree's own separator spelling (the space form of
  // "Section 1.4" is attested beside the colon one).
  if (data["group_id"] !== undefined) attrs["group_id"] = strv(data["group_id"]);
  if (data["part_id"] !== undefined) attrs["part_id"] = strv(data["part_id"]);
  if (data["section_id"] !== undefined) {
    attrs["section_id"] = strv(data["section_id"]);
    const sectionSuffix = isObj(data["section_suffix"]) ? (data["section_suffix"] as TreeObject) : undefined;
    if (sectionSuffix !== undefined && sectionSuffix["colon_sep"] === undefined) {
      attrs["space_separated_section"] = true;
    }
  }
  if (data["year"] !== undefined) {
    attrs["date"] = new PubidDate({ year: String(Number(strv(data["year"]))) });
  }
  if (data["month"] !== undefined) attrs["month"] = Number(strv(data["month"]));
  if (data["edition"] !== undefined) attrs["edition"] = strv(data["edition"]);
  if (data["second_number"] !== undefined) {
    attrs["second_number"] = new BsiCode({ value: strv(data["second_number"]) ?? "" });
  }
  if (data["translation_lang"] !== undefined) {
    const lang = strv(data["translation_lang"]) ?? "";
    attrs["translation_lang"] = lang.charAt(0).toUpperCase() + lang.slice(1).toLowerCase();
  }
  if (data["translation_upper"] !== undefined) {
    const lang = strv(data["translation_upper"]) ?? "";
    attrs["translation_upper"] = lang.charAt(0).toUpperCase() + lang.slice(1).toLowerCase();
  }

  return attrs;
}

// --- The builder ---------------------------------------------------------------------

export function buildBsiIdentifier(
  tree: Tree,
  resolveForeign: ForeignResolver,
  parseWire: (body: string) => TreeObject,
): Identifier {
  return buildTree(flatten(tree), resolveForeign, parseWire);
}

function buildTree(
  data: TreeObject,
  resolveForeign: ForeignResolver,
  parseWire: (body: string) => TreeObject,
): Identifier {
  const original = { ...data };

  if (data["standalone_amendment"] !== undefined || data["parenthesized_amd"] !== undefined) {
    return buildStandaloneAmendment(data);
  }
  if (data["committee_document"] !== undefined) {
    return buildCommitteeDocument(flatten(data["committee_document"] as Tree));
  }
  if (data["index_identifier"] !== undefined) {
    return buildIndex(flatten(data["index_identifier"] as Tree));
  }
  if (data["supplementary_index_identifier"] !== undefined) {
    return buildSupplementaryIndex(flatten(data["supplementary_index_identifier"] as Tree));
  }
  if (data["explanatory_supplement_identifier"] !== undefined) {
    return buildExplanatorySupplement(flatten(data["explanatory_supplement_identifier"] as Tree));
  }
  if (data["method_identifier"] !== undefined) {
    return buildMethod(flatten(data["method_identifier"] as Tree));
  }
  if (data["test_method_identifier"] !== undefined) {
    return buildTestMethod(flatten(data["test_method_identifier"] as Tree));
  }
  if (data["section_identifier"] !== undefined) {
    return buildSection(flatten(data["section_identifier"] as Tree));
  }
  if (data["detailed_specification"] !== undefined) {
    return buildDetailedSpecification(flatten(data["detailed_specification"] as Tree));
  }
  if (data["disc_identifier"] !== undefined) {
    return buildDisc(flatten(data["disc_identifier"] as Tree));
  }
  if (data["aerospace_identifier"] !== undefined) {
    return buildAerospaceIdentifier(flatten(data["aerospace_identifier"] as Tree));
  }
  if (data["word_supplement_identifier"] !== undefined) {
    return buildWordSupplement(data, resolveForeign, parseWire);
  }
  if (data["supplement_document"] !== undefined) {
    return buildSupplementDocument(flatten(data["supplement_document"] as Tree), resolveForeign, parseWire);
  }
  if (data["addendum_document"] !== undefined) {
    return buildAddendumDocument(flatten(data["addendum_document"] as Tree), resolveForeign, parseWire);
  }
  if (data["bundled_parts"] !== undefined || data["bundled_list"] !== undefined) {
    return buildBundledIdentifier(data, resolveForeign);
  }
  if (data["set"] !== undefined) {
    return buildSetData(data["set"], resolveForeign, parseWire);
  }

  const supplementsData = extractSupplements(data);

  if (data["pdf_format"] !== undefined || data["tc_format"] !== undefined || data["book_format"] !== undefined) {
    return buildValueAddedPublication(data, supplementsData, resolveForeign, parseWire);
  }

  if (data["na_prefix"] !== undefined) {
    return buildNationalAnnex(data, supplementsData, resolveForeign, parseWire);
  }
  if (data["adopted_string"] !== undefined) {
    const adopted = buildAdoptedIdentifier(data, original, resolveForeign);
    if (adopted !== undefined) return adopted;
  }

  const stageEntry = selectedStage(data);
  let identifier = new (ctor(locateKlass(data)))(assignAttributes(data));
  (identifier as unknown as Record<string, unknown>)["typedStage"] = stageEntry;
  void identifier;

  if (supplementsData.length > 0) {
    identifier = wrapWithConsolidated(identifier, supplementsData);
  }
  if (data["expert_commentary"] !== undefined || data["expert_commentary_full"] !== undefined) {
    identifier = wrapWithExpertCommentary(identifier, original);
  }
  return identifier as unknown as Identifier;
}

// --- Specialized builders ------------------------------------------------------------

function yearDate(v: unknown): PubidDate | undefined {
  const s = strv(v);
  if (s === undefined) return undefined;
  return new PubidDate({ year: String(Number(s)) });
}

function buildIndex(data: TreeObject): Identifier {
  const attrs: Record<string, unknown> = {
    number: strv(data["number"]),
  };
  const suffix = isObj(data["index_suffix"]) ? (data["index_suffix"] as TreeObject) : {};
  let format = "space";
  let issueNumber: string | undefined;
  if (suffix["colon_sep"] !== undefined) format = "colon";
  else if (suffix["issue_number"] !== undefined) issueNumber = strv(suffix["issue_number"]);
  attrs["issue_number"] = issueNumber;
  attrs["index_format"] = format;
  const date = yearDate(data["year"]);
  if (date !== undefined) attrs["date"] = date;
  return new (ctor(IndexClass))(attrs) as unknown as Identifier;
}

function buildSupplementaryIndex(data: TreeObject): Identifier {
  const attrs: Record<string, unknown> = { number: strv(data["number"]) };
  const date = yearDate(data["year"]);
  if (date !== undefined) attrs["date"] = date;
  return new (ctor(SupplementaryIndexClass))(attrs) as unknown as Identifier;
}

function buildExplanatorySupplement(data: TreeObject): Identifier {
  const attrs: Record<string, unknown> = { number: strv(data["number"]) };
  const parts = partsToAttrs(data["parts"]);
  if (parts.part !== undefined) attrs["part"] = parts.part;
  const date = yearDate(data["year"]);
  if (date !== undefined) attrs["date"] = date;
  return new (ctor(ExplanatorySupplementClass))(attrs) as unknown as Identifier;
}

function buildMethod(data: TreeObject): Identifier {
  const suffix = isObj(data["method_suffix"]) ? (data["method_suffix"] as TreeObject) : {};
  const methodTo = strv(suffix["method_to"]);
  const methodAnd = strv(suffix["method_and"]);
  const attrs: Record<string, unknown> = {
    number: strv(data["number"]),
    method_code: strv(suffix["method_code"]),
    method_to: methodTo,
    method_and: methodAnd,
    is_plural: methodTo !== undefined || methodAnd !== undefined,
  };
  const parts = partsToAttrs(data["parts"]);
  if (parts.part !== undefined) attrs["part"] = parts.part;
  const date = yearDate(data["year"]);
  if (date !== undefined) attrs["date"] = date;
  return new (ctor(MethodClass))(attrs) as unknown as Identifier;
}

function buildTestMethod(data: TreeObject): Identifier {
  const suffix = isObj(data["test_method_suffix"]) ? (data["test_method_suffix"] as TreeObject) : {};
  const attrs: Record<string, unknown> = {
    number: strv(data["number"]),
    test_series: strv(suffix["test_series"]),
    test_id: strv(suffix["test_id"]),
  };
  if (data["publisher"] !== undefined) attrs["publisher"] = pub(strv(data["publisher"]) ?? "BS");
  const date = yearDate(data["year"]);
  if (date !== undefined) attrs["date"] = date;
  return new (ctor(TestMethodClass))(attrs) as unknown as Identifier;
}

function buildSection(data: TreeObject): Identifier {
  const suffix = isObj(data["section_suffix"]) ? (data["section_suffix"] as TreeObject) : {};
  const publisherVal = strv(data["publisher"]) ?? strv(data["type"]);
  const attrs: Record<string, unknown> = {
    number: strv(data["number"]),
    section_id: strv(suffix["section_id"]),
    section_format: suffix["colon_sep"] !== undefined ? "colon" : "space",
  };
  // pubid#912 Tranche B — the Chapter suffix (BS 1133 Section 7 Chapter 7.5:1981).
  const chapterId = strv(suffix["chapter_id"]);
  if (chapterId !== undefined) attrs["chapter_id"] = chapterId;
  if (publisherVal !== undefined) attrs["publisher"] = pub(publisherVal);
  const date = yearDate(data["year"]);
  if (date !== undefined) attrs["date"] = date;
  return new (ctor(SectionClass))(attrs) as unknown as Identifier;
}

function buildDetailedSpecification(data: TreeObject): Identifier {
  const suffix = isObj(data["detailed_spec_suffix"]) ? (data["detailed_spec_suffix"] as TreeObject) : {};
  const attrs: Record<string, unknown> = { number: strv(data["number"]) };
  const specCode = strv(suffix["spec_code"]);
  if (specCode !== undefined) attrs["spec_code"] = new BsiCode({ value: specCode });
  if (data["publisher"] !== undefined) attrs["publisher"] = pub(strv(data["publisher"]) ?? "BS");
  const date = yearDate(data["year"]);
  if (date !== undefined) attrs["date"] = date;
  return new (ctor(DetailedSpecificationClass))(attrs) as unknown as Identifier;
}

function buildDisc(data: TreeObject): Identifier {
  const attrs: Record<string, unknown> = { number: strv(data["number"]) };
  const parts = partsToAttrs(data["parts"]);
  if (parts.part !== undefined) attrs["part"] = parts.part;
  attrs["publisher"] = pub("DISC");
  const date = yearDate(data["year"]);
  if (date !== undefined) attrs["date"] = date;
  return new (ctor(DiscClass))(attrs) as unknown as Identifier;
}

function buildAerospaceIdentifier(data: TreeObject): Identifier {
  const prefixRaw = data["prefix"];
  const prefixVal = isObj(prefixRaw) ? strv((prefixRaw as TreeObject)["prefix"]) : strv(prefixRaw);

  const attrs: Record<string, unknown> = {
    prefix: prefixVal,
    number: numv(data["number"]),
    publisher: pub("BS"),
  };

  // The part captures land flat at the aerospace_identifier level when
  // the engine flattens embedded subrule labels (data[:part], with an
  // optional sibling letter_edition).
  if (data["part"] !== undefined) {
    const partDirect = isObj(data["part"])
      ? strv((data["part"] as TreeObject)["part"])
      : strv(data["part"]);
    if (partDirect !== undefined) attrs["part"] = partDirect;
    const partLetter = isObj(data["part"])
      ? strv((data["part"] as TreeObject)["letter_edition"])
      : undefined;
    if (partLetter === undefined && data["letter_edition"] !== undefined) {
      attrs["edition"] = isObj(data["letter_edition"])
        ? strv((data["letter_edition"] as TreeObject)["letter_edition"])
        : strv(data["letter_edition"]);
    }
    if (partLetter !== undefined) attrs["edition"] = partLetter;
  }
  const letterEditionPart = isObj(data["part_with_letter_edition"])
    ? (data["part_with_letter_edition"] as TreeObject)
    : undefined;
  if (letterEditionPart !== undefined) {
    const partVal = strv(letterEditionPart["part"]);
    if (partVal !== undefined) attrs["part"] = partVal;
    const letterEdition = strv(letterEditionPart["letter_edition"]);
    if (letterEdition !== undefined) attrs["edition"] = letterEdition;
  } else {
    const parts = partsToAttrs(data["parts"]);
    if (parts.part !== undefined) attrs["part"] = parts.part;
    if (parts.subpart !== undefined) attrs["subpart"] = parts.subpart;
  }
  if (attrs["edition"] === undefined && data["letter_edition"] !== undefined) {
    const editionVal = isObj(data["letter_edition"])
      ? strv((data["letter_edition"] as TreeObject)["letter_edition"])
      : strv(data["letter_edition"]);
    if (editionVal !== undefined) attrs["edition"] = editionVal;
  }

  const date = yearDate(data["year"]);
  if (date !== undefined) attrs["date"] = date;
  return new (ctor(AerospaceStandardClass))(attrs) as unknown as Identifier;
}

function buildStandaloneAmendment(data: TreeObject): Identifier {
  const amdRaw = data["standalone_amendment"] ?? data["parenthesized_amd"];
  const amdData = flatten(amdRaw as Tree);
  return new (ctor(StandaloneAmendmentClass))({
    number: strv(amdData["amendment_number"]),
    corrigendum: amdData["corrigendum"] !== undefined,
    parenthesized: data["parenthesized_amd"] !== undefined,
  }) as unknown as Identifier;
}

function buildCommitteeDocument(data: TreeObject): Identifier {
  const yearVal = strv(data["year"]);
  const fullYear = yearVal !== undefined ? `20${yearVal}` : undefined;
  const attrs: Record<string, unknown> = {
    number: strv(data["document_number"]),
  };
  if (fullYear !== undefined) attrs["date"] = new PubidDate({ year: String(Number(fullYear)) });
  // pubid#912 Tranche B — the unspaced suffix ("17/30342695DC") and the
  // prefix form ("DC17/30366495"); the canonical spaced face carries the
  // captured " DC" (leading space) and stays key-free.
  if (rawSep(data["dc_tail"]) === "DC") attrs["dc_tail"] = "DC";
  const dcPrefix = rawSep(data["dc_prefix"]);
  if (dcPrefix !== undefined) attrs["dc_prefix"] = dcPrefix;
  return new (ctor(CommitteeDocumentClass))(attrs) as unknown as Identifier;
}

function buildValueAddedPublication(
  data: TreeObject,
  _supplements: SuppData[],
  resolveForeign: ForeignResolver,
  parseWire: (body: string) => TreeObject,
): Identifier {
  const format = data["pdf_format"] !== undefined
    ? "PDF"
    : data["tc_format"] !== undefined
      ? "TC"
      : data["book_format"] !== undefined
        ? "BOOK"
        : undefined;
  const baseData = { ...data };
  delete baseData["pdf_format"];
  delete baseData["tc_format"];
  delete baseData["book_format"];
  const baseId = buildTree(baseData, resolveForeign, parseWire);
  return new (ctor(ValueAddedPublicationClass))({
    base: baseId as BsiIdentifier,
    format,
  }) as unknown as Identifier;
}

function buildNationalAnnex(
  data: TreeObject,
  _supplements: SuppData[],
  resolveForeign: ForeignResolver,
  parseWire: (body: string) => TreeObject,
): Identifier {
  const baseData = { ...data };
  delete baseData["na_prefix"];
  delete baseData["na_supplements"];
  const baseId = buildTree(baseData, resolveForeign, parseWire);

  const naPrefix = isObj(data["na_prefix"]) ? (data["na_prefix"] as TreeObject) : undefined;
  const naSuppRaw = naPrefix !== undefined && naPrefix["na_supplements"] !== undefined
    ? naPrefix["na_supplements"]
    : data["na_supplements"];
  const naSuppData = naSuppRaw !== undefined
    ? extractSupplementsFromArray(Array.isArray(naSuppRaw) ? (naSuppRaw as unknown[]).flat(Infinity as 10) : [naSuppRaw])
    : [];

  const naSupps = naSuppData.map((supp) => {
    const yearVal = expandYear(supp.year);
    if (supp.type === "amendment") {
      return new Amendment({
        number: supp.number,
        year: yearVal,
        separator: supp.separator,
      });
    }
    return new Corrigendum({
      number: supp.number,
      year: yearVal,
      separator: supp.separator,
    });
  });

  return new (ctor(NationalAnnexClass))({
    na_supplements: naSupps,
    base: baseId as BsiIdentifier,
  }) as unknown as Identifier;
}

function iterationOf(v: unknown): string | undefined {
  if (v === undefined) return undefined;
  const flat = (Array.isArray(v) ? (v as unknown[]).flat(Infinity as 10) : [v]) as unknown[];
  for (const item of flat) {
    if (isObj(item)) {
      const raw = (item as TreeObject)["iteration"];
      const inner = Array.isArray(raw)
        ? iterationOf(raw)
        : strv(raw);
      if (inner !== undefined && inner !== "") return inner;
    }
  }
  return undefined;
}

/** pubid#912 — the word-form division supplements: the keyword BSI printed
 *  in place of "Supplement", with an optional free-text ordinal and, for the
 *  bracket notation, an iteration span ("BS 1000:Aux 1e [71+73]:2001"). The
 *  base is built from the same publisher/prefix/number the plain path reads,
 *  so an aerospace series ("BS AU 143c:Extract:1984") keeps its series. */
function buildWordSupplement(
  data: TreeObject,
  resolveForeign: ForeignResolver,
  parseWire: (body: string) => TreeObject,
): Identifier {
  const baseData: Record<string, unknown> = {};
  if (data["publisher"] !== undefined) baseData["publisher"] = strv(data["publisher"]);
  if (data["prefix"] !== undefined) baseData["prefix"] = strv(data["prefix"]);
  if (data["number"] !== undefined) baseData["number"] = strv(data["number"]);
  const baseId = buildTree(baseData as TreeObject, resolveForeign, parseWire);

  const iterationVal = iterationOf(data["iteration"]);

  return new (ctor(SupplementDocumentClass))({
    base: baseId as BsiIdentifier,
    supplement_word: strv(data["supplement_word"]),
    supplement_number: strv(data["supplement_label"]),
    supplement_year: data["year"] !== undefined ? Number(strv(data["year"])) : undefined,
    separator: rawSep(data["supp_sep"]) ?? ":",
    ...(iterationVal !== undefined ? { iteration: iterationVal } : {}),
  }) as unknown as Identifier;
}

function buildSupplementDocument(
  data: TreeObject,
  resolveForeign: ForeignResolver,
  parseWire: (body: string) => TreeObject,
): Identifier {
  const publisherVal = strv(data["publisher"]);
  // The grammar nests the parts under a "parts" key inside the parts
  // subtree; unwrap before extracting part/subpart.
  const suppPartsRaw = data["parts"];
  const suppPartsVal = isObj(suppPartsRaw) && (suppPartsRaw as TreeObject)["parts"] !== undefined
    ? (suppPartsRaw as TreeObject)["parts"]
    : suppPartsRaw;
  const baseData: Record<string, unknown> = {
    ...(publisherVal !== undefined ? { publisher: publisherVal } : {}),
    number: numv(data["number"]),
    ...(iterationOf(data["iteration"]) !== undefined ? { iteration: iterationOf(data["iteration"]) } : {}),
    ...(suppPartsVal !== undefined ? { parts: suppPartsVal } : {}),
    ...(data["flex_prefix"] !== undefined ? { flex_prefix: strv(data["flex_prefix"]) } : {}),
  };
  const reverseFormat = data["supplement_number"] !== undefined
    && data["supplement_year"] !== undefined
    && data["publisher"] !== undefined
    && data["number"] !== undefined
    && data["base_year"] !== undefined;
  if (reverseFormat) {
    baseData["year"] = data["base_year"];
  } else if (data["year"] !== undefined) {
    baseData["year"] = data["year"];
  }
  const baseId = buildTree(baseData as TreeObject, resolveForeign, parseWire);

  const suppType = strv(data["supp_no_prefix"]) === "No."
    ? "No."
    : strv(data["supp_no_prefix"]) !== undefined
      ? strv(data["supp_no_prefix"])!
      : "";

  return new (ctor(SupplementDocumentClass))({
    base: baseId as BsiIdentifier,
    supplement_number: strv(data["supplement_number"]),
    supplement_year: data["supplement_year"] !== undefined ? Number(strv(data["supplement_year"])) : undefined,
    supplement_type: suppType,
    reverse_format: reverseFormat,
    // strv() trims, so a captured space separator is read raw
    // ("BS 1133 SUP1:1943" -> separator " ").
    separator: rawSep(data["supp_sep"]) ?? ":",
  }) as unknown as Identifier;
}

function buildAddendumDocument(
  data: TreeObject,
  resolveForeign: ForeignResolver,
  parseWire: (body: string) => TreeObject,
): Identifier {
  const publisherVal = strv(data["publisher"]);
  // The grammar nests the parts under a "parts" key inside the
  // "parts" subtree; unwrap before extracting part/subpart.
  const partsRaw = data["parts"];
  const partsVal = isObj(partsRaw) && (partsRaw as TreeObject)["parts"] !== undefined
    ? (partsRaw as TreeObject)["parts"]
    : partsRaw;
  const baseData: Record<string, unknown> = {
    ...(publisherVal !== undefined ? { publisher: publisherVal } : {}),
    number: numv(data["number"]),
    ...(iterationOf(data["iteration"]) !== undefined ? { iteration: iterationOf(data["iteration"]) } : {}),
    ...(partsVal !== undefined ? { parts: partsVal } : {}),
    ...(data["flex_prefix"] !== undefined ? { flex_prefix: strv(data["flex_prefix"]) } : {}),
  };
  if (data["base_year"] !== undefined) baseData["year"] = data["base_year"];
  const baseId = buildTree(baseData as TreeObject, resolveForeign, parseWire);

  const addType = strv(data["add_no_prefix"]) === "No."
    ? "No."
    : strv(data["add_no_prefix"]) !== undefined
      ? strv(data["add_no_prefix"])!
      : "";

  // strv() trims, so a captured space separator must be read raw.
  const sepRaw = data["add_sep"];
  const separator = sepRaw === " " ? " " : strv(sepRaw) ?? ":";

  return new (ctor(AddendumDocumentClass))({
    base: baseId as BsiIdentifier,
    addendum_number: strv(data["addendum_number"]),
    addendum_year: data["addendum_year"] !== undefined ? Number(strv(data["addendum_year"])) : undefined,
    addendum_type: addType,
    separator,
  }) as unknown as Identifier;
}

function buildBundleItem(itemData: unknown, defaultPublisher: string, defaultPrefix: string | undefined, resolveForeign: ForeignResolver): BsiIdentifier {
  if (isObj(itemData)) {
    const d = itemData;
    const hasExplicitPublisher = d["publisher"] !== undefined;
    const hasExplicitPrefix = d["prefix"] !== undefined;
    const publisherVal = strv(d["publisher"]) ?? defaultPublisher;
    const prefixVal = strv(d["prefix"]) ?? defaultPrefix;
    const id = new BsiIdentifier({
      ...(publisherVal !== undefined ? { publisher: pub(publisherVal) } : {}),
      ...(prefixVal !== undefined && prefixVal !== "" ? { prefix: prefixVal } : {}),
      ...(strv(d["number"]) !== undefined ? { number: strv(d["number"]) } : {}),
    });
    const self = id as unknown as Record<string, unknown>;
    self["explicit_prefix"] = hasExplicitPublisher || hasExplicitPrefix;
    self["explicit_publisher"] = hasExplicitPublisher;

    const partsVal = d["parts"];
    // The typed binding delivers the raw tree's `parts` as an Array of
    // {part: …} hashes, the legacy engine as a {parts: […]}; both shapes are
    // read (pubid#912 — the dashed number lists, BS 1035-40, 1172-74, …).
    if (Array.isArray(partsVal)) {
      if (partsVal.length > 0) {
        const first = partsVal[0];
        const val = isObj(first) ? strv((first as TreeObject)["part"]) : strv(first);
        if (val !== undefined && val !== "") self["part"] = val;
      }
    } else if (isObj(partsVal) && Array.isArray((partsVal as TreeObject)["parts"])) {
      const partsArray = (partsVal as TreeObject)["parts"] as unknown[];
      const partStr = strv((partsArray[0] as TreeObject)?.["part"]);
      if (partStr !== undefined) self["part"] = partStr;
    } else if (d["part"] !== undefined) {
      self["part"] = strv(d["part"]);
      self["space_separated_part"] = true;
    }
    return id;
  }
  // Simple string (alphanumeric like "N001")
  return new BsiIdentifier({ number: strv(itemData) });
}

function buildBundledIdentifier(data: TreeObject, resolveForeign: ForeignResolver): Identifier {
  if (data["bundled_parts"] !== undefined) {
    const partsData = flatten(data["bundled_parts"] as Tree);
    const baseNumber = strv(partsData["number"]) ?? "";
    const bundleType = strv(partsData["bundle_type"]) ?? "";
    const part1 = strv(partsData["part1"]) ?? "";
    // pubid#912: the word-form part expression may be a single range
    // (BS 1748:Parts 1-5:1961) — the second member is optional.
    const part2 = strv(partsData["part2"]);
    const yearVal = strv(partsData["year"]);
    const sep = bundleWordSeparator(data);

    const baseId = new BsiIdentifier({ publisher: pub("BS"), number: baseNumber });
    const id1 = new BsiIdentifier({ publisher: pub("BS"), number: baseNumber, part: part1 });

    const members = [baseId, id1];
    const hasPart2 = part2 !== undefined && part2 !== "";
    if (hasPart2) {
      members.push(new BsiIdentifier({ publisher: pub("BS"), number: baseNumber, part: part2 }));
    }

    // The default joining word " and " is not stored — the renderer and the
    // URN schema both already print it, so an unchanged "BS 4048:Parts 1 and
    // 2:1966" keeps its identity.
    const attrs: Record<string, unknown> = {
      identifiers: members,
      bundle_type: bundleType,
      common_year: yearVal !== undefined ? new PubidDate({ year: String(Number(yearVal)) }) : undefined,
    };
    if (hasPart2 && sep !== " and ") attrs["separators"] = [sep];
    return new (ctor(BundledIdentifierClass))(attrs) as unknown as Identifier;
  }

  const listArray = (Array.isArray(data["bundled_list"]) ? data["bundled_list"] : [data["bundled_list"]]) as TreeObject[];
  const firstElem = flatten(listArray[0] as Tree);
  const publisherVal = strv(firstElem["publisher"]) ?? "BS";
  const prefixVal = strv(firstElem["prefix"]);

  const items: BsiIdentifier[] = [];
  const separators: string[] = [];

  if (firstElem["bundle_item"] !== undefined) {
    items.push(buildBundleItem(firstElem["bundle_item"], publisherVal, prefixVal, resolveForeign));
  }

  for (const rawElem of listArray.slice(1)) {
    const elem = flatten(rawElem as Tree);
    if (elem["year"] !== undefined) continue;
    if (elem["bundle_item"] !== undefined) {
      let sep = " and ";
      if (elem["sep_and"] !== undefined) sep = " and ";
      else if (elem["sep_to"] !== undefined) {
        const toCase = strv((elem["sep_to"] as TreeObject)?.["to_case"]);
        sep = toCase === "TO" ? " TO " : " to ";
      } else if (elem["sep_ampersand"] !== undefined) sep = " & ";
      else if (elem["sep_semicolon"] !== undefined) sep = "; ";
      // pubid#912: the grammar captures the comma WITH the space the
      // catalogue printed after it (", " in "BS 602, 1085:1956", "," in
      // "BS 2521,2522,2523").
      else if (elem["sep_comma"] !== undefined) sep = rawSep(elem["sep_comma"]) ?? ",";
      separators.push(sep);
      items.push(buildBundleItem(elem["bundle_item"], publisherVal, prefixVal, resolveForeign));
    }
  }

  const yearElem = listArray.map((e) => flatten(e as Tree)).find((e) => e["year"] !== undefined);
  const yearVal = yearElem !== undefined ? strv(yearElem["year"]) : undefined;

  const bundledId = new (ctor(BundledIdentifierClass))({
    identifiers: items,
    separators,
    common_year: yearVal !== undefined ? new PubidDate({ year: String(Number(yearVal)) }) : undefined,
  }) as unknown as BsiIdentifier;

  // The bundled list's trailing supplements (grammar feat/index-gap-wave:
  // "BS SP 139 and SP 140:1969+A2:2012", "BS 2SP 68 to BS 2SP 71:1973+
  // A3:2015") ride the year element; they consolidate the bundle the way
  // an adopted row's supplements do.
  const bundledSupplements = extractSupplements(data);
  if (bundledSupplements.length > 0) {
    return wrapWithConsolidated(bundledId, bundledSupplements) as unknown as Identifier;
  }

  return bundledId as unknown as Identifier;
}

/** The joining word of a word-form part expression, as the catalogue printed
 *  it (pubid#912): "Parts 1 to 3", "Parts 1 & 2", "Parts 1 and 2". */
function bundleWordSeparator(data: TreeObject): string {
  if (data["sep_to"] !== undefined) {
    const toCase = isObj(data["sep_to"]) ? strv((data["sep_to"] as TreeObject)["to_case"]) : undefined;
    return toCase === "TO" ? " TO " : " to ";
  }
  if (data["sep_ampersand"] !== undefined) return " & ";
  if (data["sep_comma"] !== undefined) return rawSep(data["sep_comma"]) ?? ",";
  return " and ";
}

function buildSetData(  setRaw: unknown,
  resolveForeign: ForeignResolver,
  parseWire: (body: string) => TreeObject,
): Identifier {
  // The artifact's set wire nests twice (set.set[items]): the declared
  // binding wraps the rule's own as("set") array.
  const setList = isObj(setRaw) && Array.isArray((setRaw as TreeObject)["set"])
    ? (setRaw as TreeObject)["set"] as unknown[]
    : setRaw;
  const itemsArray = Array.isArray(setList) ? (setList as unknown[]).flat(Infinity as 10) : [setList];
  const identifiers: Identifier[] = [];

  for (const item of itemsArray) {
    const itemData = isObj(item) && item["set_item"] !== undefined
      ? (flatten(item["set_item"] as Tree))
      : (isObj(item) ? (item as TreeObject) : ({} as TreeObject));

    let idStr = "";
    if (itemData["publisher"] !== undefined) idStr += `${strv(itemData["publisher"])} `;
    if (itemData["adopted_org"] !== undefined) idStr += `${strv(itemData["adopted_org"])} `;
    const numberVal = isObj(itemData["number"])
      ? strv((itemData["number"] as TreeObject)["number"])
      : strv(itemData["number"]);
    if (numberVal !== undefined) idStr += numberVal;

    if (isObj(itemData["parts"])) {
      const partsInner = (itemData["parts"] as TreeObject)["parts"];
      if (Array.isArray(partsInner) && partsInner.length > 0) {
        const partVal = strv((partsInner[0] as TreeObject)["part"]);
        if (partVal !== undefined) idStr += `-${partVal}`;
      }
    }
    if (itemData["year"] !== undefined) idStr += `:${strv(itemData["year"])}`;

    if (idStr.trim() === "") continue;
    const parsed = parseBsi(idStr, resolveForeign, parseWire);
    if (parsed !== undefined) identifiers.push(parsed);
  }

  return new (ctor(SetClass))({
    identifiers,
    separators: Array.from({ length: Math.max(0, identifiers.length - 1) }, () => " + "),
  }) as unknown as Identifier;
}

// --- Adopted identifiers ---------------------------------------------------------------

function buildAdoptedIdentifier(
  dataIn: TreeObject,
  originalIn: TreeObject,
  resolveForeign: ForeignResolver,
): Identifier | undefined {
  const data = dataIn as Record<string, unknown>;
  const original = originalIn as Record<string, unknown>;
  const adoptedRaw = data["adopted_string"];
  let adoptedStr = isObj(adoptedRaw)
    ? strv((adoptedRaw as TreeObject)["adopted_string"]) ?? strv((adoptedRaw as TreeObject)["adopted_string_no_expert"])
    : strv(adoptedRaw);
  if (adoptedStr === undefined || adoptedStr === "") return undefined;
  adoptedStr = adoptedStr.trim();

  const isBare = data["publisher"] === undefined && data["type"] === undefined
    && data["na_prefix"] === undefined && data["flex_type"] === undefined && data["stage"] === undefined;

  // Extract Expert Commentary suffixes (case-insensitive).
  const setExComm = (topic?: string) => {
    data["expert_commentary_full"] = topic === undefined ? "Expert Commentary" : undefined;
    if (topic === undefined && data["expert_commentary"] === undefined) data["expert_commentary"] = true;
    if (topic !== undefined) {
      data["expert_commentary_topic"] = topic;
      if (data["expert_commentary"] === undefined) data["expert_commentary"] = true;
    }
    if (topic === undefined) {
      original["expert_commentary_full"] = "Expert Commentary";
      if (original["expert_commentary"] === undefined) original["expert_commentary"] = true;
    } else {
      original["expert_commentary_topic"] = topic;
      if (original["expert_commentary"] === undefined) original["expert_commentary"] = true;
    }
  };

  if (/expert commentary$/i.test(adoptedStr)) {
    adoptedStr = adoptedStr.replace(/expert commentary$/i, "");
    setExComm();
  } else if (/excomm \($/i.test(adoptedStr)) {
    adoptedStr = adoptedStr.replace(/excomm \(.*\)$/i, "");
    setExComm();
  } else if (/excomm \(/i.test(adoptedStr)) {
    const topicMatch = adoptedStr.match(/excomm\s*\(([^)]+)\)/i);
    adoptedStr = adoptedStr.replace(/excomm\s*\(.*\)$/i, "");
    setExComm(topicMatch?.[1]);
  } else if (/excomm\s*$/i.test(adoptedStr)) {
    adoptedStr = adoptedStr.replace(/excomm\s*$/i, "");
    if (data["expert_commentary"] === undefined) data["expert_commentary"] = true;
    if (original["expert_commentary"] === undefined) original["expert_commentary"] = true;
  }

  // Extract translation suffixes.
  const parenMatch = adoptedStr.match(/\s*\(([A-Za-z]+)(?:\s+(Translation|version))?\)\s*$/);
  if (parenMatch !== null) {
    data["translation_lang"] = parenMatch[1];
    if (parenMatch[2] !== undefined) data["translation_suffix_type"] = parenMatch[2];
    adoptedStr = adoptedStr.replace(/\s*\([A-Za-z]+(?:\s+(?:Translation|version))?\)\s*$/, "");
  } else {
    const upperMatch = adoptedStr.match(/\s+(SPANISH|FRENCH|GERMAN|ITALIAN)\s+TRANSLATION\s*$/);
    if (upperMatch !== null) {
      data["translation_upper"] = upperMatch[1];
      data["translation_suffix_type"] = "Translation";
      adoptedStr = adoptedStr.replace(/\s+(SPANISH|FRENCH|GERMAN|ITALIAN)\s+TRANSLATION\s*$/, "");
    }
  }

  // Extract edition (only when NOT bare).
  const editionMatch = isBare ? null : adoptedStr.match(/\s+ED(\d+)\s*$/);
  const extractedEdition = editionMatch !== null ? editionMatch[1] : undefined;
  if (editionMatch !== null) {
    adoptedStr = adoptedStr.replace(/\s+ED\d+\s*$/, "");
  }
  const finalEdition = strv(data["edition"]) ?? extractedEdition;

  // Extract reaffirmation "(R2004)" / "(R03)".
  // pubid#912 — the catalogue also prints the two-digit reaffirmation year
  // ("BS ISO 12640:1997 (R03)", "BS ISO/IEC 10918-1:1994 (R01)").
  const reaffirmationMatch = adoptedStr.match(/\s+\(R(\d{2}|\d{4})\)\s*$/);
  if (reaffirmationMatch !== null) {
    data["reaffirmation_year"] = reaffirmationMatch[1];
    adoptedStr = adoptedStr.replace(/\s+\(R(?:\d{2}|\d{4})\)\s*$/, "");
  }

  // pubid#912 — the BSI printing variants of the adopted body, folded to the
  // spelling the ISO/IEC/CEN grammars read: the month-name date, the
  // space-separated parent chain, the parenthesised IEC part, the ISP
  // profile series without its ISO/IEC parent.
  adoptedStr = adoptedStr.replace(
    /:(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/,
    (_match, monthName, year) => {
      const months = ["January", "February", "March", "April", "May", "June", "July",
        "August", "September", "October", "November", "December"];
      return `:${year}-${String(months.indexOf(monthName) + 1).padStart(2, "0")}`;
    },
  );
  adoptedStr = adoptedStr
    .replace(/^ISO\s+IEC\s+IEEE\b/, "ISO/IEC/IEEE")
    .replace(/^ISO\/IEC\s+IEEE\b/, "ISO/IEC/IEEE")
    // pubid#934 — the two-publisher chains the catalogue prints with
    // spaces ("BS ISO IEC 80079-34:2020", "BS EN IEC IEEE 60534-1:2016"),
    // which the ISO and CEN/CENELEC grammars read with the slash. The
    // chain order matters: each rule hands the next its slash-joined
    // prefix, so the IEEE rules run before the bare ISO/IEC one.
    .replace(/^ISO\s+IEC\b/, "ISO/IEC")
    .replace(/^EN\s+IEC\s+IEEE\b/, "EN IEC/IEEE")
    .replace(/(\d)\((\d{1,3})\)/, "$1-$2")
    .replace(/^EN\s+ISP\b/, "EN ISO/IEC ISP");

  // Extract BSI-style supplements from the adopted string.
  const extractedSupplements: SuppData[] = [];
  adoptedStr = adoptedStr.replace(
    /([+])(A(\d+)|AMD(\d+)|C(\d+)|COR(\d+))(?::(\d{4}))?(?:\s|$)/g,
    (match, sep, typeCode, _a, _amd, _c, _cor, year) => {
      const suppType: "amendment" | "corrigendum" = typeCode.startsWith("A") ? "amendment" : "corrigendum";
      const suppNumber = typeCode.startsWith("AMD")
        ? typeCode.slice(3)
        : typeCode.replace(/^[AC]/, "");
      extractedSupplements.push({
        type: suppType,
        number: suppNumber,
        year: year !== undefined ? year : undefined,
        separator: sep,
        amd_suffix_form: false,
      });
      return "";
    },
  ).trim();

  // pubid#912 — the ISO slash amendment spelling ("BS ISO 5593:1997/A1:2007").
  // END-anchored on purpose: a mid-string "/AMD1 FRAG2-6" is the CEN fragment
  // form ("BS EN IEC 60335-1/AMD1 FRAG2-6") and has to reach the CEN parser
  // untouched.
  if (!isBare) adoptedStr = adoptedStr.replace(
    /\/(A(\d+)|AMD(\d+)|C(\d+)|COR(\d+))(?::(\d{4}))?$/,
    (_match, typeCode, _a, _amd, _c, _cor, year) => {
      const suppType: "amendment" | "corrigendum" = typeCode.startsWith("A") ? "amendment" : "corrigendum";
      const suppNumber = typeCode.startsWith("AMD")
        ? typeCode.slice(3)
        : typeCode.replace(/^[AC]/, "");
      extractedSupplements.push({
        type: suppType,
        number: suppNumber,
        year: year !== undefined ? year : undefined,
        separator: "/",
        amd_suffix_form: false,
      });
      return "";
    },
  ).trim();

  adoptedStr = adoptedStr.replace(
    /\s+AMD\s*(AA|\d+)(?:\s|$)/gi,
    (match) => {
      const amdNumber = match.trim().replace(/^AMD\s*/i, "");
      extractedSupplements.push({
        type: "amendment",
        number: amdNumber,
        year: undefined,
        separator: undefined as unknown as string,
        amd_suffix_form: true,
      });
      return "";
    },
  ).trim();

  const bsiPrefix = strv(data["type"]) ?? strv(data["publisher"]) ?? "BS";

  let adoptedId: Identifier | undefined;

  if (/^EN\s+(ISO\/IEC|IEC|ISO)/.test(adoptedStr)) {
    const isoIecStr = adoptedStr.replace(/^EN\s+/, "");
    let parsed: Identifier | undefined;
    if (isoIecStr.startsWith("ISO/IEC") || isoIecStr.includes("ISO/IEC")) {
      parsed = tryForeign("iso", isoIecStr, resolveForeign);
    } else if (isoIecStr.startsWith("ISO")) {
      parsed = tryForeign("iso", isoIecStr, resolveForeign);
    } else if (isoIecStr.startsWith("IEC")) {
      parsed = tryForeign("iec", isoIecStr, resolveForeign);
    }
    // Wrap the ISO/IEC identifier in a CEN EN adoption.
    if (parsed !== undefined) {
      adoptedId = new (CenAdoptedEuropeanNormClass as unknown as new (attrs?: Record<string, unknown>) => Identifier)({
        publisher: "EN",
        adopted: parsed,
      });
    } else {
      adoptedId = tryForeign("cen_cenelec", adoptedStr, resolveForeign);
    }
  } else if (adoptedStr.startsWith("ISO/IEC") || adoptedStr.includes("ISO/IEC")) {
    adoptedId = tryForeign("iso", adoptedStr, resolveForeign);
  } else if (adoptedStr.startsWith("ISO")) {
    adoptedId = tryForeign("iso", adoptedStr, resolveForeign);
  } else if (adoptedStr.startsWith("IWA")) {
    // pubid#912 — the IWA workshop agreements are an ISO series
    // ("PD IWA 18:2016" wraps ISO IWA 18:2016).
    adoptedId = tryForeign("iso", adoptedStr, resolveForeign);
  } else if (adoptedStr.startsWith("IEC")) {
    adoptedId = tryForeign("iec", adoptedStr, resolveForeign);
  } else if (adoptedStr.startsWith("AAMI")) {
    // pubid#934 — the catalogue adopts an AAMI standard with the slash
    // joiner ("BS/AAMI ST79:2017"); the adopted string is the AAMI
    // flavour's own designation.
    adoptedId = tryForeign("aami", adoptedStr, resolveForeign);
  } else if (/^(EN|CEN|CLC|CR|ES|ENV|HD|CWA)/.test(adoptedStr)) {
    adoptedId = tryForeign("cen_cenelec", adoptedStr, resolveForeign);
  } else if (adoptedStr.startsWith("CISPR")) {
    adoptedId = tryForeign("iec", adoptedStr, resolveForeign);
  }

  if (isBare && adoptedId !== undefined) {
    // relaton-fetch#62 — the reaffirmation marker extracted above belongs on
    // the bare foreign identifier's own `reaffirmation_year` slot (ISO
    // declares it): dropping it made the render lose the marker and re-parse
    // to a different identity (`ISO 5815-2:2003 (R08) Ed 1`).
    const reaffirmed = strv(data["reaffirmation_year"]);
    const bareAttrs = (adoptedId.constructor as IdentifierStatic).attributes;
    if (reaffirmed !== undefined && bareAttrs?.["reaffirmation_year"] !== undefined) {
      (adoptedId as unknown as Record<string, unknown>)["reaffirmation_year"] = reaffirmed;
    }
    return adoptedId;
  }

  if (adoptedId !== undefined) {
    // AdoptedEuropeanNorm for CEN documents, else AdoptedInternational.
    const adoptedWire = (adoptedId as unknown as { toHash: () => Record<string, unknown> }).toHash();
    const adoptedTypeStr = String(adoptedWire["_type"] ?? "");
    const wrapperCtor = adoptedTypeStr.startsWith("pubid:cencenelec")
      ? AdoptedEuropeanNormClass
      : AdoptedInternationalStandardClass;

    let identifier: BsiIdentifier = new (ctor(wrapperCtor))({
      publisher: pub(bsiPrefix),
      base: adoptedId as BsiIdentifier,
      ...(finalEdition !== undefined ? { edition: finalEdition } : {}),
      ...(strv(data["translation_lang"]) !== undefined ? { translation_lang: strv(data["translation_lang"]) } : {}),
      ...(strv(data["translation_upper"]) !== undefined ? { translation_upper: strv(data["translation_upper"]) } : {}),
      ...(strv(data["translation_suffix_type"]) !== undefined ? { translation_suffix_type: strv(data["translation_suffix_type"]) } : {}),
      ...(strv(data["reaffirmation_year"]) !== undefined ? { reaffirmation_year: strv(data["reaffirmation_year"]) } : {}),
    });

    if (extractedSupplements.length > 0) {
      identifier = wrapWithConsolidated(identifier, extractedSupplements);
    }
    if (data["expert_commentary"] !== undefined || data["expert_commentary_full"] !== undefined) {
      identifier = wrapWithExpertCommentary(identifier, original as TreeObject);
    }
    return identifier as unknown as Identifier;
  }

  return undefined;
}

// --- The parse entry -------------------------------------------------------------------

const BASE_LESS_NATIONAL_ANNEX_MESSAGE =
  'the bare NA token with a number (e.g. "NA0008", "NA 0008") is ' +
  "not a BSI designation: a BSI national annex is always \"NA to " +
  "BS …\" (the standard it annotates), and the bare NA<n> spelling " +
  "is the AIA metric-series National Aerospace Standard";

/** `NA0008` / `NA 0008` / `NA0001-NA0006` — the grammar's bare `na` type
 * token followed by a number — parses into a NationalAnnex with no base
 * document. That abbreviated face is NOT a BSI designation: a BSI
 * national annex is always "NA to BS …" / "NA to BS EN …", carrying
 * the standard it annotates in `base`. The bare `NA<n>` token is the
 * AIA metric-series National Aerospace Standard ("NA0008", "NA 0132",
 * "NA0001-NA0006", pubid#936), owned by the aia flavour.
 *
 * Left building, a base-less annex rendered "NA to BS 0008", which
 * re-parses as a DIFFERENT identifier (an annex with base BS 0008) —
 * `parse(render(x)).to_hash != x.to_hash` (pubid#951). Rejected at
 * parse (the #727 shape ruling); the walk reaches a base-less annex
 * under the wrappers too ("NA0008 (all parts)", "NA 0008 Expert
 * Commentary", "NA0008+A1:2012"). */
function rejectBaseLessNationalAnnex(id: Identifier): void {
  const stack: unknown[] = [id];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!(node instanceof BaseIdentifier)) continue;

    if (node instanceof NationalAnnexClass && (node as unknown as { base?: unknown }).base === undefined) {
      throw new ParseFailed(BASE_LESS_NATIONAL_ANNEX_MESSAGE, 0);
    }

    // A wrapper's `base` and the members of an `identifiers` collection
    // (ConsolidatedIdentifier, AllParts); both slots are declared
    // attributes on the wrapper classes, and a leaf resolves neither.
    const attributes = (node.constructor as IdentifierStatic).attributes;
    if (attributes !== undefined && attributes["base"] !== undefined) {
      stack.push((node as unknown as Record<string, unknown>)["base"]);
    }
    if (attributes !== undefined && attributes["identifiers"] !== undefined) {
      const ids = (node as unknown as Record<string, unknown>)["identifiers"];
      if (Array.isArray(ids)) stack.push(...ids);
    }
  }
}

function parseBsi(
  input: string,
  resolveForeign: ForeignResolver,
  parseWire: (body: string) => TreeObject,
): Identifier | undefined {
  const cleaned = preprocessBsi(input);
  try {
    const tree = parseWire(cleaned);
    return buildBsiIdentifier(tree, resolveForeign, parseWire);
  } catch {
    return undefined;
  }
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeBsiGrammarImplementation(
  parseWire: (body: string) => TreeObject,
  resolveForeign: ForeignResolver,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      // Delegate to IEC for bare IEC identifiers with VAP suffixes or
      // consolidated supplements (single_identifier.rb .parse).
      if (/\bIEC\b/.test(input)
        && (/\s+(CSV|CMV|RLV|SER|EXV|PAC|PRV)\b/.test(input)
          || /\+AMD\d+:/.test(input)
          || /\+COR\d+:/.test(input))) {
        const iec = resolveForeign("iec");
        if (iec === undefined) throw new Error("iec implementation unavailable");
        return iec.parse(input);
      }
      const parsed = parseBsi(input, resolveForeign, parseWire);
      if (parsed === undefined) {
        throw new Error("Failed to parse BSI identifier");
      }
      rejectBaseLessNationalAnnex(parsed);
      return parsed;
    },
  };
}
