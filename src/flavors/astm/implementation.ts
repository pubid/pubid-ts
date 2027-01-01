//! The astm semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — class routing by
//! type/number, code-column assembly, type-specific attributes,
//! 2-digit year conversion. Pure — no `node:*` module, no engine
//! import — so both entries (the node barrel over the wasm artifact
//! runtime, the worker entry over the pure-TS worker engine) run the
//! same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire. The artifact spells the edition as edition_number /
//! edition_ordinal (astm.parg) where the hand grammar wrapped both in
//! one `edition` key — the builder reads the two names and folds.

import type { Tree, TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import {
  AdjunctClass,
  AstmIdentifier,
  DataSeriesClass,
  IsoDualPublishedClass,
  ManualClass,
  MonographClass,
  ResearchReportClass,
  StandardClass,
  TechnicalReportClass,
  WorkInProgressClass,
} from "./model.js";

const str = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  const s = String(v);
  return s.length > 0 ? s : undefined;
};

function convertYear(yearStr: string): string {
  if (yearStr.length === 4) return yearStr;
  const yearInt = Number.parseInt(yearStr, 10);
  return yearInt <= 24 ? `20${yearStr}` : `19${yearStr}`;
}

type AstmCtor = new (attrs?: Record<string, unknown>) => AstmIdentifier;

function determineClass(d: TreeObject): AstmCtor {
  const type = str(d["type"]);
  if ((type === undefined || type === "") && d["number"] !== undefined && d["letter"] === undefined) {
    const numberStr = str(d["number"]) ?? "";
    if (numberStr.startsWith("5")) return IsoDualPublishedClass as unknown as AstmCtor;
    return StandardClass as unknown as AstmCtor;
  }
  switch (type) {
    case "RR": return ResearchReportClass as unknown as AstmCtor;
    case "MNL": return ManualClass as unknown as AstmCtor;
    case "MONO": return MonographClass as unknown as AstmCtor;
    case "DS": return DataSeriesClass as unknown as AstmCtor;
    case "WK": return WorkInProgressClass as unknown as AstmCtor;
    case "ADJ": return AdjunctClass as unknown as AstmCtor;
    case "TR":
    case "ISO/ASTMTR":
      return TechnicalReportClass as unknown as AstmCtor;
    default: return StandardClass as unknown as AstmCtor;
  }
}

/** The artifact's edition wire: edition_number (e-forms) or
 * edition_ordinal (ordinals), one value for the model's edition. */
function editionOf(d: TreeObject): string | undefined {
  return str(d["edition_number"]) ?? str(d["edition_ordinal"]);
}

class AstmBuilder {
  build(tree: Tree): Identifier {
    const d = Array.isArray(tree) ? (Object.assign({}, ...tree) as TreeObject) : (tree as TreeObject);
    const klass = determineClass(d);
    const self: Record<string, unknown> = {};

    if (d["letter"] !== undefined || d["number"] !== undefined) {
      const letter =
        d["letter"] !== undefined &&
        !(str(d["type"]) === "TR" && (str(d["publisher"]) ?? "").startsWith("ISO/ASTM"))
          ? str(d["letter"])
          : undefined;
      self["letter"] = letter;
      self["number"] = str(d["number"]);
      self["suffix"] = str(d["suffix"]);
      self["subseries"] = str(d["subseries"]);
      self["dual_m"] = d["dual_m"] !== undefined;
    }

    if (str(d["type"]) === "ISO/ASTMTR") {
      self["publisher"] = "ISO/ASTM";
    } else {
      self["publisher"] = str(d["publisher"]) ?? "ASTM";
    }

    if (d["year"] !== undefined) {
      self["year"] = convertYear(str(d["year"]) ?? "");
    }
    if (d["format_suffix"] !== undefined) {
      self["format_suffix"] = `-${str(d["format_suffix"])}`;
    }

    this.buildTypeSpecific(self, klass, d);
    return new klass(self) as unknown as Identifier;
  }

  private buildTypeSpecific(self: Record<string, unknown>, klass: AstmCtor, d: TreeObject): void {
    if (klass === (ResearchReportClass as unknown as AstmCtor) && d["committee"] !== undefined) {
      self["committee"] = str(d["committee"]);
    }
    if (klass === (ManualClass as unknown as AstmCtor)) {
      const edition = editionOf(d);
      if (edition !== undefined) self["edition"] = edition;
      if (d["supplement"] !== undefined) self["supplement"] = true;
      if (d["tp_designation"] !== undefined) self["tp_designation"] = str(d["tp_designation"]);
    }
    if (klass === (MonographClass as unknown as AstmCtor)) {
      const edition = editionOf(d);
      if (edition !== undefined) self["edition"] = edition;
    }
    if (klass === (DataSeriesClass as unknown as AstmCtor) && d["hol_suffix"] !== undefined) {
      self["hol_suffix"] = true;
    }
    if (klass === (AdjunctClass as unknown as AstmCtor)) {
      if (d["designation"] !== undefined) self["number"] = str(d["designation"]);
      if (d["ea_suffix"] !== undefined && d["ea_suffix"] !== null) self["ea_suffix"] = true;
      if (d["dvd_suffix"] !== undefined && d["dvd_suffix"] !== null) self["dvd_suffix"] = true;
    }
    if (klass === (StandardClass as unknown as AstmCtor) || klass === (IsoDualPublishedClass as unknown as AstmCtor)) {
      if (d["sub_year"] !== undefined) self["sub_year"] = str(d["sub_year"]);
      if (d["reapproval"] !== undefined) self["reapproval"] = str(d["reapproval"]);
      const edition = editionOf(d);
      if (edition !== undefined) self["edition"] = edition;
    }
  }
}

/** The BSI catalogue's residual ASTM spellings (relaton-data-bsi#2,
 * pubid-grammar#226), folded onto a spelling the grammar reads. */
const AIIM_BP = "ASTM AIIMASTM - BP-01-08";
const UNBALANCED_REAPPROVAL = /^(ASTM .+\(\d{4})$/;

/** The DOI-slug spellings of relaton-data-astm (relaton-data-astm#1): the
 * ASTM Crossref deposit encodes the designation in its DOI suffix, and the
 * crawler read that suffix back verbatim. Each folds onto the printed form
 * the grammar reads — a normalising parse whose hash equals the printed
 * form's (the gem's Pubid::Astm::Identifier.preparse, pubid#1017). */
const DOI_PREFIX = /^ASTM (?:10\.1520\/)+/i;
const ISO_ASTM_GLUED = /^ASTM ISOASTM(\d+)/i;
const ANSI_ASTM_ISO_GLUED = /^ASTM ANSIASTMISO(\d+)/i;
const NACE_ASTM_GLUED = /^ASTM NACEASTM([A-Z]\d+)/i;
const IEC_ASTM_PART_GLUED = /^ASTM IEC\/ASTM(\d+)\.(\d+)/i;
const DUAL_UNIT_GLUED = /^ASTM ([A-G])(\d{3,4})\1\2M(-\d{2}.*)$/;
const DUAL_UNIT_MISSING_M = /^ASTM ([A-G])(\d{3,4})\/\1\2(-\d{2}.*)?$/;
const BARE_REAPPROVAL = /^ASTM ([A-G]\d{4}-\d{2})([A-E])(\d{2})E(\d+)$/;
const REAPPROVAL_SUB_YEAR = /^ASTM ([A-G]\d{4}-\d{2})R(\d{2})([A-Za-z])$/;

/** A two-digit ASTM year: the 1900s from 51 (ASTM's 1951 floor) and the
 * 2000s below it. */
function expandYear(two: string): string {
  const n = Number.parseInt(two, 10);
  return String((n >= 51 ? 1900 : 2000) + n);
}

export function preprocessAstm(input: string): string {
  if (input === AIIM_BP) return "ASTM BP01-08";
  let str = input.replace(UNBALANCED_REAPPROVAL, "$1)");
  str = str.replace(DOI_PREFIX, "ASTM ");
  str = str.replace(ISO_ASTM_GLUED, "ASTM ISO/ASTM $1");
  str = str.replace(ANSI_ASTM_ISO_GLUED, "ASTM ANSI/ASTM/ISO $1");
  str = str.replace(NACE_ASTM_GLUED, "ASTM NACE/ASTM $1");
  str = str.replace(IEC_ASTM_PART_GLUED, "ASTM IEC/ASTM $1-$2");
  str = str.replace(DUAL_UNIT_GLUED, "ASTM $1$2/$1$2M$3");
  str = str.replace(DUAL_UNIT_MISSING_M, "ASTM $1$2/$1$2M$3");
  const bare = BARE_REAPPROVAL.exec(str);
  if (bare !== null) {
    str = `ASTM ${bare[1] ?? ""}${bare[2] ?? ""}(${expandYear(bare[3] ?? "")})E${bare[4] ?? ""}`;
  }
  const subYear = REAPPROVAL_SUB_YEAR.exec(str);
  if (subYear !== null) {
    str = `ASTM ${subYear[1] ?? ""}(${expandYear(subYear[2] ?? "")}${subYear[3] ?? ""})`;
  }
  return str;
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeAstmGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new AstmBuilder();
  return {
    parse(input: string): Identifier {
      return builder.build(parseWire(preprocessAstm(input)));
    },
  };
}
