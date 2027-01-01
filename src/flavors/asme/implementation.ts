//! The asme semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — joint publishers, BPVC code
//! assembly, and the flat attribute assignments. Pure — no `node:*`
//! module, no engine import — so both entries (the node barrel over the
//! wasm artifact runtime, the worker entry over the pure-TS worker
//! engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire. The artifact spells the BPVC composite hash as
//! designator_code (asme.parg edition 2) where the hand grammar wrapped
//! it in `designator`; the builder reads the raw hash from
//! designator_code and the plain codes from designator.

import type { Tree, TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { AsmeIdentifier } from "./model.js";

const isObj = (v: unknown): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const strv = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  if (Array.isArray(v)) {
    const flat = (v as unknown[]).flat(10);
    const joined = flat.map(String).join("");
    return joined.length > 0 ? joined : undefined;
  }
  const s = String(v).trim();
  return s.length > 0 ? s : undefined;
};

function flatten(data: Tree): TreeObject {
  return Array.isArray(data) ? (Object.assign({}, ...data) as TreeObject) : (data as TreeObject);
}

function buildCode(parsed: Record<string, unknown>): string {
  // The BPVC composite hash rides designator_code (the artifact's
  // raw binding); the plain designator stays a string.
  const designator = isObj(parsed["designator_code"])
    ? (parsed["designator_code"] as Record<string, unknown>)
    : parsed["designator"];
  if (isObj(designator)) {
    const bpvc = designator["bpvc_code"];
    if (isObj(bpvc)) {
      // The binder product, with or without the BIND word the catalogue
      // prints after it ("ASME BPVC COMPLETE CODE BIND-2019", "ASME BPVC
      // COMPLETE CODE-2021"): the captured face IS the designation.
      // The captured face carries its own leading space (" COMPLETE CODE"),
      // so it is read untrimmed — trimming it would glue it onto BPVC.
      if (bpvc["special"] !== undefined) return `BPVC${String(bpvc["special"])}`;

      const subdivision = isObj(bpvc["subdivision"]) ? (bpvc["subdivision"] as Record<string, unknown>) : undefined;
      if (subdivision !== undefined && subdivision["ssc_code"] !== undefined) {
        // BPVC.SSC.XI.II.V.IX pattern. The sections sit under
        // `ssc_code`; a bare "BPVC.SSC." parses with no inner capture,
        // so `ssc_code` is the matched string.
        const sscCode = subdivision["ssc_code"];
        const sections = isObj(sscCode) ? (sscCode as Record<string, unknown>)["ssc_sections"] : undefined;
        const sectionsStr = Array.isArray(sections)
          ? sections.flat(10).map(String).join(".")
          : String(sections ?? "");
        return sectionsStr === "" ? "BPVC.SSC." : `BPVC.SSC.${sectionsStr}`;
      }
      if (subdivision !== undefined && subdivision["case_code"] !== undefined) {
        const cc = strv(subdivision["case_code"]) ?? "";
        const caseSub = strv(subdivision["case_sub"]);
        return caseSub !== undefined && caseSub !== ""
          ? `BPVC.CC.${cc}.${caseSub}`
          : `BPVC.CC.${cc}`;
      }
      if (bpvc["case_code"] !== undefined) {
        return `BPVC-CC-${strv(bpvc["case_code"])}`;
      }
      if (subdivision !== undefined) {
        const parts = [strv(subdivision["section"]), strv(subdivision["subsection"]), strv(subdivision["sub_subsection"])]
          .filter((p): p is string => p !== undefined && p !== "");
        const langSuffix = strv(subdivision["lang_suffix"]);
        let result = `BPVC.${parts.join(".")}`;
        if (langSuffix !== undefined) result += `_${langSuffix}`;
        return result;
      }
      return "BPVC";
    }
  }

  let designatorStr = isObj(designator) ? strv((designator as Record<string, unknown>)["designator"]) : strv(designator);
  designatorStr ??= "";
  // Normalize "V V" to "V&V".
  if (designatorStr === "V V") designatorStr = "V&V";
  // The code-case binders and the PVHO programme print their designator in
  // either case ("ASME NUC CODE CASES:2019" / "ASME NUC Code Cases:2019",
  // "ASME PVHO-1:2007" / "ASME PvHO-1:2007"): one canonical spelling (the
  // gem's build_code).
  if (designatorStr.toUpperCase() === "PVHO") designatorStr = designatorStr.toUpperCase();
  if (/code cases/i.test(designatorStr)) designatorStr = designatorStr.toUpperCase();
  const number = strv(parsed["number"]) ?? "";
  return `${designatorStr}${number}`;
}

export function buildAsmeIdentifier(tree: Tree): Identifier {
  const parsed = flatten(tree) as Record<string, unknown>;
  const self: Record<string, unknown> = {};

  if (parsed["joint_publisher"] !== undefined) {
    const joint = strv(parsed["joint_publisher"])!;
    self["joint_publisher"] = joint;
    self["publisher"] = joint;
  } else if (parsed["first_publisher"] !== undefined) {
    self["first_publisher"] = strv(parsed["first_publisher"]);
    self["first_code"] = strv(parsed["first_code"]);
    self["second_publisher"] = strv(parsed["second_publisher"]);
    self["publisher"] = `${strv(parsed["first_publisher"])}/${strv(parsed["second_publisher"])}`;
  } else {
    self["publisher"] = "ASME";
  }

  if (parsed["designator"] !== undefined || parsed["designator_code"] !== undefined) {
    self["number"] = buildCode(parsed);
  } else if (parsed["number"] !== undefined) {
    self["number"] = strv(parsed["number"]);
  }

  if (parsed["ptc_suffix"] !== undefined) self["ptc_suffix"] = strv(parsed["ptc_suffix"]);
  if (parsed["year"] !== undefined) self["year"] = strv(parsed["year"]);
  if (parsed["draft_year"] !== undefined) self["draft_year"] = strv(parsed["draft_year"]);
  if (parsed["reaffirmation"] !== undefined) {
    const raw = parsed["reaffirmation"];
    const reaffirmation = isObj(raw) ? strv((raw as Record<string, unknown>)["year"]) : strv(raw);
    self["reaffirmation"] = `R${reaffirmation}`;
  }
  if (parsed["language"] !== undefined) {
    self["language"] = strv(parsed["language"]);
  } else if (parsed["lang_suffix"] !== undefined) {
    self["language"] = strv(parsed["lang_suffix"]);
  }
  // The dual CSA designation prints the CSA member's own year inside its
  // number ("ASME A112.19.1/CSA B45.2-2018", "ASME A17.1/CSA B44-16"). That
  // year is the edition year of the pair, so when the ASME side printed none
  // it is lifted into `year`; the CSA number keeps the rest of its face.
  if (parsed["csa_number"] !== undefined) {
    const [csaNumber, csaYear] = splitCsaYear(strv(parsed["csa_number"]) ?? "");
    self["csa_number"] = csaNumber;
    if (self["year"] === undefined && csaYear !== undefined) self["year"] = csaYear;
  }
  if (parsed["handbook"] !== undefined) self["handbook"] = true;
  // The storefront's product qualifier and its supplemental / errata tails:
  // each names a different product of the standard, so they are identity.
  if (parsed["qualifier"] !== undefined) self["qualifier"] = strv(parsed["qualifier"]);
  if (parsed["addendum"] !== undefined) self["addendum"] = strv(parsed["addendum"]);
  if (parsed["errata"] !== undefined) self["errata"] = strv(parsed["errata"]);
  // A storefront qualifier printed BEFORE the year ("ASME NC (Code Cases)-2021
  // Supp1") is swallowed by the grammar's number; split the parenthesized
  // group out into `qualifier` so the spelling normalizes in one parse (the
  // gem's split_number_qualifier, pubid#955).
  if (self["qualifier"] === undefined) {
    const numberQualifier = /^(.+?)\s*\(([^()]+)\)$/.exec(strv(self["number"]) ?? "");
    if (numberQualifier !== null) {
      self["number"] = numberQualifier[1] ?? self["number"];
      self["qualifier"] = numberQualifier[2] ?? "";
    }
  }
  if (parsed["revision_note"] !== undefined) {
    self["revision_note"] = `[${strv(parsed["revision_note"])}]`;
  }
  if (parsed["ref_standard"] !== undefined) {
    const ref = strv(parsed["ref_standard"]) ?? "";
    const m = /^(Proposed revision|Revision) of (.+)$/.exec(ref);
    if (m !== null) {
      self["parenthetical_revision"] = `(${m[1]} of ${m[2]})`;
    } else {
      self["parenthetical_revision"] = `(Revision of ${ref})`;
    }
  }

  return new AsmeIdentifier(self) as unknown as Identifier;
}

// "B45.2-2018" -> ["B45.2", "2018"]; "B44-16" -> ["B44", "16"];
// "B45.15-11:2011" -> ["B45.15-11", "2011"]; a designation with no year at
// all comes back unchanged (the gem's split_csa_year).
function splitCsaYear(number: string): [string, string | undefined] {
  const match = /^(.*?)\s*[-:]\s*(\d{4}|\d{2})$/.exec(number);
  return match === null ? [number, undefined] : [match[1] ?? number, match[2]];
}

// The asme.org store prints a BPVC subdivision in words — "ASME BPVC
// Section VIII Div. 1:2023" — where the catalogue designation is dotted
// ("ASME BPVC.VIII.1-2023", the docidentifier relaton-data-asme records).
// The product URL prints the same subdivision with dashes
// ("BPVC-VIII-1"). Both normalize to the dotted spell the grammar reads
// (the gem's Parser.normalize_input, pubid#916).
const ROMAN_SECTION = "XIII|XII|XI|VIII|VII|VI|IV|IX|X|III|II|V|I";

const VERBOSE_SECTION = new RegExp(
  `^(?<head>ASME\\s+BPVC)\\s+[Ss][Ee][Cc][Tt][Ii][Oo][Nn]\\s+` +
    `(?<section>${ROMAN_SECTION})\\b` +
    `(?:\\s*,?\\s*(?:[Dd][Ii][Vv][Ii][Ss][Ii][Oo][Nn]|[Dd][Ii][Vv]\\.?)\\s*(?<division>\\d)\\b)?`,
);

const SUBDIVISION = new RegExp(
  `^(?<head>ASME\\s+BPVC)[.-](?<section>${ROMAN_SECTION})[.-](?<division>\\d)\\b`,
);

/** Pre-parse ingestion normalization: every parse path feeds the grammar
 *  the same normalized string. */
export function normalizeAsmeInput(input: string): string {
  let string = normalizeBpvc(input);
  // The asme.org catalogue's stuck-space designation (relaton-data-asme#1,
  // pubid#1017): "STP- NU-015" -> "STP-NU-015".
  string = string.replace(/^(ASME [A-Z]{2,})-\s+(?=[A-Z0-9])/, "$1-");
  // The BSI catalogue's residual ASME spellings (relaton-data-bsi#2,
  // pubid-grammar#226).
  string = string.replace(/ Special Notice$/, " Notice");
  string = string.replace(/^ASME OMa Code\b/, "ASME OM Code");
  string = string.replace(/\bInterpret NO\.(\d+)(?:\s+\d{4}-\d{4})?$/, "Interpret $1");
  string = string.replace(/(\d)\.\s+(?=\d)/g, "$1.");
  string = string.replace(/^(ASME [A-Z0-9.]+): (\d{4})M(.*)$/, "$1M:$2$3");
  return string;
}

function normalizeBpvc(input: string): string {
  const match = VERBOSE_SECTION.exec(input) ?? SUBDIVISION.exec(input);
  if (match === null) return input;
  const groups = match.groups ?? {};
  const division = groups["division"] !== undefined ? `.${groups["division"]}` : "";
  return `${groups["head"]}.${groups["section"]}${division}${input.slice(match[0].length)}`;
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeAsmeGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildAsmeIdentifier(parseWire(normalizeAsmeInput(input)));
    },
  };
}
