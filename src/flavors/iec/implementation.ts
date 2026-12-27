//! The iec semantic delta over the generated substrate
//! (pubid/pubid-grammar#164): the builder - the flat-hash dispatch the
//! reference pins (the disjoint layer key sets, the peeled supplement
//! fields, the standalone decode) - plus the parseUrn inversion, the
//! positional URN machine and the parse-shape rejects. Pure - no
//! `node:*` module, no engine import - so both entries (the node barrel
//! over the wasm artifact runtime, the worker entry over the pure-TS
//! worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire shape. The wire is FLAT - no `base` wrappers: the
//! supplement layers capture into the position-scoped supp_*, supp2_*
//! names and peel by key.

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseIdentifier } from "../../model/identifier.js";
import { TYPED_STAGES } from "./model.js";
import { Language, PubidDate, Iteration } from "../../model/component.js";
import {
  locateStage,
  IEC_CLASSES,
  type IecIdentifier,
  type TypedStage,
} from "./model.js";

type TreeValue = unknown;

const isObj = (v: Tree): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const s = (v: TreeValue): string | undefined =>
  v === undefined || v === null ? undefined : String(v);

function flatten(data: Tree): TreeObject {
  return Array.isArray(data) ? (Object.assign({}, ...data) as TreeObject) : (data as TreeObject);
}

interface Parsed {
  typedStage?: TypedStage;
  kind: keyof typeof IEC_CLASSES.KIND_CLASSES;
  attrs: Record<string, unknown>;
  wrapper?: "sheet" | "vap" | "consolidated" | "fragment";
}

/** Splits a number_with_part wire into number/part/subpart: the
 * artifact binds ONE scalar ("60038-1-2" - '1' is the part, '2' the
 * subpart), split on the dash after the dash normalization (the
 * reference's parse_number_with_part); the worker engine carries the
 * hand-shaped object form beside it. */
function numberComponents(tree: TreeValue): Record<string, string | undefined> {
  const obj = isObj(tree as Tree) ? (tree as TreeObject) : undefined;
  if (obj === undefined) {
    const raw = s(tree);
    if (raw === undefined) return {};
    const pieces = raw.replaceAll("\u2010", "-").replaceAll("\u2011", "-").split("-").filter((p) => p !== "");
    const number = pieces.shift();
    if (number === undefined) return {};
    const out: Record<string, string | undefined> = { number };
    const part = pieces.shift();
    if (part !== undefined) out["part"] = part;
    if (pieces.length > 0) out["subpart"] = pieces.join("-");
    return out;
  }
  const raw = s(obj["number"]);
  if (raw === undefined) return {};
  const out: Record<string, string | undefined> = { number: raw };
  const part = s(obj["part"]);
  const subpart = s(obj["subpart"]);
  if (part !== undefined) out["part"] = part;
  if (subpart !== undefined) out["subpart"] = subpart;
  return out;
}

function buildDate(tree: TreeValue): PubidDate | undefined {
  const dateStr = s(flatten(tree as Tree));
  if (dateStr === undefined) return undefined;
  const parts = dateStr.split("-");
  return new PubidDate({ year: parts[0], month: parts[1], day: parts[2] });
}

function parseLanguages(tree: TreeValue): Language[] {
  const raw = s(tree);
  if (raw === undefined) return [];
  const tokens = raw.split(",").flatMap((chunk) => chunk.split("/"));
  return tokens
    .map((token) => token.trim())
    .filter((token) => token !== "")
    .map((original) => {
      const code = original.length === 1
        ? (Language.CHAR_MAP[original] ?? original.toLowerCase())
        : original;
      return new Language({ code, originalCode: original });
    });
}

/** Bound-hash layer fields: the base, the first supplement and the
 * second supplement capture into disjoint key sets, so each wrapper's
 * data can be peeled off the flat hash by name (the reference's
 * SUPP_KEYS / SUPP2_KEYS). */
const SUPP_KEYS = [
  "supp_type_with_stage", "supp_number_with_part", "supp_stage_iteration",
  "supp_date", "supp_undated_marker", "supp_edition",
] as const;
const SUPP2_KEYS = [
  "supp2_type_with_stage", "supp2_number_with_part", "supp2_stage_iteration",
  "supp2_date", "supp2_undated_marker", "supp2_edition",
] as const;
// The third supplement layer (…/AMD2/COR1/FRAGF ED5): the letter-coded
// fragment's own tail, peeled the same way one layer up.
const SUPP3_KEYS = [
  "supp3_type_with_stage", "supp3_number_with_part", "supp3_edition",
] as const;

/** A shallow copy without the listed keys (the reference's
 * parsed_hash.reject). */
function rejectKeys(tree: TreeObject, keys: readonly string[]): TreeObject {
  const out: TreeObject = { ...tree };
  for (const key of keys) delete out[key];
  return out;
}

/** FRAG typed-stage abbreviations beside the FRAGC notation (the
 * reference's FRAG_ABBRS over the FragmentIdentifier registry; the
 * registry row's abbr is a single token here). */
const FRAG_ABBRS = new Set<string>(
  [
    ...(Array.isArray(locateStage("FRAG")?.abbr)
      ? (locateStage("FRAG")?.abbr as unknown as string[])
      : [locateStage("FRAG")?.abbr as unknown as string]),
    "FRAGC",
  ].filter((a): a is string => a !== undefined),
);

class IecBuilder {


  build(data: Tree): BaseIdentifier {
    return this.buildInner(data);
  }

  private buildInner(data: Tree): BaseIdentifier {
    const tree = flatten(data);

    // third_part's /FRAGN notation wraps the OUTERMOST layer (the
    // reference's apply_fragment_notation at every early return, one
    // dispatch ahead of it): strip, build the rest, wrap.
    if (tree["fragment_type"] !== undefined) {
      const innerTree: TreeObject = { ...tree };
      delete innerTree["fragment_type"];
      delete innerTree["fragment_number"];
      const inner = this.buildInner(innerTree as Tree);
      const fragmentNumber = s(tree["fragment_number"]);
      return new (IEC_CLASSES.FRAGMENT_CLASS as unknown as new (
        a?: Record<string, unknown>,
      ) => BaseIdentifier)({
        base: inner,
        ...(fragmentNumber !== undefined ? { fragment_number: fragmentNumber } : {}),
      });
    }

    // --- working programme / working document ---
    if (tree["wp_stage"] !== undefined) return this.buildWorkingProgramme(tree);
    if (tree["technical_committee"] !== undefined && tree["wd_number"] !== undefined) {
      return this.buildWorkingDocument(tree);
    }
    if (tree["technical_committee"] !== undefined) {
      throw new ParseFailed("IEC: technical groups are not corpus-covered", 0);
    }

    // --- the legacy DAM-family prefix face (decode-to-modern) ---
    if (tree["legacy_stage"] !== undefined) {
      return this.buildLegacySupplement(tree);
    }

    // Third supplement layer (/AMD2/COR1/FRAGF ED5): the outer letter-coded
    // fragment wraps the two-layer chain below it.
    if (tree["supp3_type_with_stage"] !== undefined) {
      const supp = this.supplementFields(tree, SUPP3_KEYS);
      const inner = this.buildInner(rejectKeys(tree, SUPP3_KEYS));
      return this.wrapSupplementLayer(inner, supp);
    }

    // Second supplement layer (/AMD1:2018/COR1:2019): build the
    // first-supplement form, then wrap the second supplement around it.
    if (tree["supp2_type_with_stage"] !== undefined) {
      const supp = this.supplementFields(tree, SUPP2_KEYS);
      const inner = this.buildInner(rejectKeys(tree, SUPP2_KEYS));
      return this.wrapSupplementLayer(inner, supp);
    }

    // Sheet + supplement (.../1:1994/COR1): the sheet wraps the base,
    // the supplement wraps the sheet. The flat edition is the base's
    // (that path's base carries its own edition slot), so the sheet
    // builds without claiming it.
    if (tree["sheet_number"] !== undefined && tree["supp_type_with_stage"] !== undefined) {
      const supp = this.supplementFields(tree, SUPP_KEYS);
      const sheetId = this.buildSheet(rejectKeys(tree, SUPP_KEYS) as TreeObject, false);
      return this.wrapSupplementLayer(sheetId, supp);
    }

    // Sheet notation (.../1:1994 or .../1): the remaining fields are the
    // sheet's base identifier.
    if (tree["sheet_number"] !== undefined) {
      return this.buildSheet(tree);
    }

    // Standalone supplement (IEC/AMD 1:2017 - no base designation):
    // the supplement's own fields are the primary ones.
    if (
      tree["supp_type_with_stage"] !== undefined &&
      tree["number_with_part"] === undefined &&
      tree["trf_org"] === undefined &&
      tree["technical_committee"] === undefined
    ) {
      return this.buildInner(this.standaloneSupplementHash(tree));
    }

    // FRAG/FRAGC riding the supplement layer over a base designation:
    // the base is the rest, the fragment wraps it.
    const suppAbbr = s(tree["supp_type_with_stage"]);
    if (
      suppAbbr !== undefined && FRAG_ABBRS.has(suppAbbr) &&
      (tree["number_with_part"] !== undefined || tree["trf_org"] !== undefined)
    ) {
      const baseId = this.buildInner(rejectKeys(tree, SUPP_KEYS));
      const typedStage = locateStage(suppAbbr) ?? locateStage("FRAG")!;
      return this.wrapFragment(
        baseId,
        s(tree["supp_number_with_part"]),
        s(tree["supp_edition"]),
        typedStage,
      );
    }

    // Supplement over a base designation (.../AMD1:2021): build the
    // base from the remaining fields, then wrap.
    if (tree["supp_type_with_stage"] !== undefined) {
      const supp = this.supplementFields(tree, SUPP_KEYS);
      const base = this.buildInner(rejectKeys(tree, SUPP_KEYS));
      return this.wrapSupplementLayer(base, supp);
    }

    return this.buildSingle(tree);
  }

  /** One supplement layer's fields, peeled off the flat hash by name
   *  and renamed onto the primary spellings (the reference's
   *  supplement_fields transform_keys). */
  private supplementFields(tree: TreeObject, keys: readonly string[]): TreeObject {
    const out: TreeObject = {};
    for (const key of keys) {
      if (tree[key] !== undefined) out[key.replace(/^supp[23]?_/, "")] = tree[key];
    }
    return out;
  }

  /** Wraps one supplement layer around its base: a FRAG/FRAGC layer is
   *  a FragmentIdentifier wrapper, anything else is an
   *  Amendment/Corrigendum built from the layer's fields. */
  private wrapSupplementLayer(base: BaseIdentifier, supp: TreeObject): BaseIdentifier {
    const abbr = s(supp["type_with_stage"]) ?? "";
    if (FRAG_ABBRS.has(abbr)) {
      const typedStage = locateStage(abbr) ?? locateStage("FRAG")!;
      return this.wrapFragment(base, s(supp["number_with_part"]), s(supp["edition"]), typedStage);
    }
    return this.buildSupplementLayer(base, supp);
  }

  private wrapFragment(
    base: BaseIdentifier,
    fragmentNumber: string | undefined,
    edition: string | undefined,
    typedStage: TypedStage | undefined,
  ): BaseIdentifier {
    const fragment = new (IEC_CLASSES.FRAGMENT_CLASS as unknown as new (
      a?: Record<string, unknown>,
    ) => BaseIdentifier)({
      base,
      ...(fragmentNumber !== undefined ? { fragment_number: fragmentNumber } : {}),
      ...(edition !== undefined ? { edition } : {}),
    });
    (fragment as unknown as { typedStage: TypedStage | undefined }).typedStage = typedStage;
    return fragment;
  }

  /** The standalone supplement's fields become the primary's (the
   *  reference's standalone_supplement_hash slice-and-merge). */
  private standaloneSupplementHash(tree: TreeObject): TreeObject {
    const out: TreeObject = {};
    for (const key of ["publisher", "copublishers", "type_with_stage_fr", "languages", "all_parts"]) {
      if (tree[key] !== undefined) out[key] = tree[key];
    }
    const renames: Record<string, string> = {
      supp_type_with_stage: "type_with_stage",
      supp_number_with_part: "number_with_part",
      supp_stage_iteration: "stage_iteration",
      supp_date: "date",
      supp_undated_marker: "undated_marker",
      supp_edition: "edition",
    };
    for (const [wire, primary] of Object.entries(renames)) {
      if (tree[wire] !== undefined) out[primary] = tree[wire];
    }
    return out;
  }


  private commonAttrs(tree: TreeObject, attrs: Record<string, unknown>): void {
    Object.assign(attrs, numberComponents(tree["number_with_part"]));
    // A title-bearing publication (pubid#830): the title IS the
    // designation's number slot — the index key, the shape the gem's
    // "IEC White Paper AI:2018" already takes.
    if (tree["number_with_part"] === undefined && tree["title"] !== undefined) {
      attrs["number"] = String(tree["title"]);
    }
    // Letters-prefixed numbers (IECEE "CAB", "AD") only take digit-first
    // parts — "CAB-G01" rejects (Ruby parity; digit numbers like 61158-X
    // keep letter parts). "DIR" is the exception: the Directives number
    // is its own grammar branch and takes letter parts ("DIR-IEC-SUP").
    const number = attrs["number"] as string | undefined;
    const part = attrs["part"] as string | undefined;
    if (
      number !== undefined && /^[A-Z]{2,4}$/.test(number) && number !== "DIR" &&
      part !== undefined && /^[A-Za-z]/.test(part)
    ) {
      throw new ParseFailed(`IEC: letter part ${part} after letters number ${number}`, 0);
    }
    const dateTree = tree["date"];
    if (dateTree !== undefined) {
      const date = buildDate(dateTree);
      if (date) attrs["date"] = date;
    }
    // The designation's dotted sub-number ("60038-2.3", "/DAM 2.3:2022" —
    // pubid#725): the shared second_part token binds it next to the
    // number, and every layer that carries a designation holds it as the
    // Iteration facet — the way the ISO flavor does.
    const stageIteration = s(tree["stage_iteration"]);
    if (stageIteration !== undefined) {
      attrs["stage_iteration"] = new Iteration({ string: stageIteration });
    }
    if (tree["undated_marker"] !== undefined) attrs["date"] = new PubidDate({ undated: true });
    const edition = s(tree["edition"]);
    if (edition !== undefined) attrs["edition"] = edition;
    if (tree["languages"] !== undefined) {
      attrs["languages"] = parseLanguages(tree["languages"]);
    }
    const publisher = s(tree["publisher"]);
    if (publisher !== undefined) attrs["publisher"] = publisher;
    const copubTree = tree["copublishers"];
    if (copubTree !== undefined && copubTree !== null && copubTree !== "") {
      const list = Array.isArray(copubTree) ? copubTree : [copubTree];
      const bodies = list
        .map((c) => (isObj(c) ? String(c["copublisher"]) : String(c)))
        .filter((b) => b !== "" && b !== "null" && b !== "undefined");
      if (bodies.length > 0) attrs["copublishers"] = bodies;
    }
    if (tree["all_parts"] !== undefined) attrs["all_parts"] = true;
    if (tree["database"] !== undefined) attrs["database"] = true;
  }


  private buildSingle(tree: TreeObject): BaseIdentifier {
    const stageAbbr = s(tree["type_with_stage"]) ?? s(tree["type_with_stage_fr"]) ?? "";
    const typedStage = locateStage(stageAbbr) ?? locateStage("IS")!;
    // The kind IS the type code: every IecTypeCode slot carries its own
    // class now, including "wp" — the White Paper deliverable
    // (pubid-ts#195), not the working document (which the work-programme
    // and working-document builders construct through
    // WORKING_DOCUMENT_CLASS directly).
    const kind = typedStage.typeCode;

    const attrs: Record<string, unknown> = {};
    this.commonAttrs(tree, attrs);
    // TRF with an embedded CISPR document: the form itself has no number
    // — the document it reports on is built as the nested identifier and
    // serializes under `cispr_identifier` (pubid#687). The runtime
    // columns stay for the renderer and the official-URN slot.
    if (tree["trf_org"] !== undefined) {
      const cisprComponents = numberComponents(tree["number_with_part"]);
      attrs["cispr_number"] = cisprComponents["number"];
      attrs["cispr_part"] = cisprComponents["part"];
      const cispr = new (IEC_CLASSES.KIND_CLASSES["is"]! as unknown as new (
        a?: Record<string, unknown>,
      ) => BaseIdentifier)({ publisher: "CISPR", ...cisprComponents });
      attrs["cispr_identifier"] = cispr;
      delete attrs["number"];
      delete attrs["part"];
      delete attrs["subpart"];
    }
    // The supplement-of-supplement path stores the base separately.
    const parsed: Parsed = {
      typedStage,
      kind: kind as Parsed["kind"],
      attrs,
    };

    // The ensure_base decode (ruby SupplementIdentifier#ensure_base;
    // the 2026-11-12 owner ruling reversing #693): a standalone draft
    // face whose designation is designation-shaped ("IEC/DCOR 60038-1",
    // "IEC CDISH 60050-191") moves the designation WHOLE onto a
    // concrete InternationalStandard base — number, part, subpart and
    // the date (old notation prints the base's year) — while the
    // supplement keeps a number of its own, defaulting to 1 (the
    // no-number rule: an unnumbered DCOR/DISH/CDISH means
    // Corrigendum/Interpretation-Sheet 1). The concrete base is what
    // makes the decode hash-match (and equal) the modern on-base parse
    // of the same document. A supplement with no part (a true
    // standalone like "IEC/AMD 1:2017") keeps its own number below.
    if (
      (kind === "amd" || kind === "cor" || kind === "ish") &&
      tree["base"] === undefined &&
      attrs["part"] !== undefined
    ) {
      const baseAttrs: Record<string, unknown> = {};
      // The designation's dotted sub-part moves with it (pubid#725):
      // "IEC/DCOR 60038-2.3" is base 60038-2 with stage iteration 3 —
      // the same identity the plain on-base parse holds — not a facet of
      // the implied supplement. Only the designation-shaped layout (a
      // part present) carries it; a true standalone's own iteration
      // ("IEC/AMD 1.2:2017", no part) stays where it is.
      for (const key of ["publisher", "copublishers", "number", "part", "subpart", "date", "stage_iteration"] as const) {
        if (attrs[key] !== undefined) baseAttrs[key] = attrs[key];
      }
      const base = new (IEC_CLASSES.KIND_CLASSES["is"]! as unknown as new (
        a?: Record<string, unknown>,
      ) => BaseIdentifier)(baseAttrs);
      const suppAttrs: Record<string, unknown> = { base, number: "1" };
      // Supplements copy the delegated publisher/copublishers level
      // (ruby reads them through the base; the stored wire copies the
      // non-default level).
      if (attrs["publisher"] !== undefined && attrs["publisher"] !== "IEC") {
        suppAttrs["publisher"] = attrs["publisher"];
      }
      if (Array.isArray(attrs["copublishers"]) && (attrs["copublishers"] as string[]).length > 0) {
        suppAttrs["copublishers"] = attrs["copublishers"];
      }
      const supplement = this.construct({ kind: kind as Parsed["kind"], attrs: suppAttrs, typedStage }, suppAttrs);
      (supplement as unknown as Record<string, unknown>)["base"] = base;
      return supplement;
    }

    // Consolidated supplements (+AMD…+AMD…)
    const consolidated = tree["consolidated_supplements"];
    let identifier = this.construct(parsed, attrs);

    if (consolidated !== undefined) {
      identifier = this.wrapConsolidated(identifier, consolidated);
    }
    const vapSuffix = s(tree["vap_suffix"]);
    if (vapSuffix !== undefined) {
      identifier = this.wrapVap(identifier, vapSuffix);
    }
    return identifier;
  }


  private construct(parsed: Parsed, attrs: Record<string, unknown>): BaseIdentifier {
    const klass = IEC_CLASSES.KIND_CLASSES[parsed.kind]!;
    if (klass === undefined) throw new ParseFailed(`IEC: unknown kind ${String(parsed.kind)}`, 0);
    const identifier = new (klass as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
    (identifier as unknown as { typedStage: TypedStage | undefined }).typedStage = parsed.typedStage;
    // The wire "stage" is the draft stage code (published stages drop).
    const ts = parsed.typedStage;
    if (ts !== undefined && ts.stageCode !== "published") {
      (identifier as unknown as Record<string, unknown>)["stage"] = ts.code;
    }
    return identifier;
  }


  private wrapConsolidated(base: BaseIdentifier, data: TreeValue): BaseIdentifier {
    const list = Array.isArray(data) ? data : [data];
    const members: BaseIdentifier[] = [base];
    for (const raw of list) {
      if (!isObj(raw)) continue;
      const type = s(raw["supplement_type"]);
      const number = s(raw["supplement_number"]);
      if (type === undefined || number === undefined) continue;
      const date = s(raw["supplement_year"]);
      const attrs: Record<string, unknown> = {
        number,
        ...(date !== undefined ? { date: new PubidDate({ year: date }) } : {}),
      };
      // The consolidated tail prints the type in full ("+AMD1:2009") or
      // abbreviated ("+A1:2009", the IEC webstore's and BSI's spelling);
      // both build an Amendment (Builder#wrap_with_consolidated, pubid#933).
      // A token the gem's own filter_map drops is dropped here too — never
      // read as a corrigendum.
      if (type !== "AMD" && type !== "A" && type !== "COR") continue;
      const kind = type === "COR" ? "cor" : "amd";
      const member = this.construct(
        { kind: kind as Parsed["kind"], attrs, typedStage: locateStage(type === "COR" ? "COR" : "AMD")! },
        attrs,
      );
      members.push(member);
    }
    return new (IEC_CLASSES.CONSOLIDATED_CLASS as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)({
      identifiers: members,
    });
  }


  private wrapVap(base: BaseIdentifier, vapSuffix: string): BaseIdentifier {
    const vap = vapSuffix.split("-");
    let edition: string | undefined;
    // A consolidated base carries the edition on its FIRST member (Ruby).
    const kind = base.constructor.polymorphicName.slice("pubid:iec:".length);
    const holder =
      kind === "consolidated-identifier"
        ? ((base as unknown as { identifiers: BaseIdentifier[] }).identifiers[0] as unknown as Record<string, unknown>)
        : (base as unknown as Record<string, unknown>);
    if (holder["edition"] !== undefined) {
      edition = String(holder["edition"]);
      delete holder["edition"];
    }
    return new (IEC_CLASSES.VAP_CLASS as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)({
      base,
      vap,
      ...(edition !== undefined ? { edition } : {}),
    });
  }

  /**
   * The legacy DAM-family prefix face (IEC/FDAM 60038-1, ISO/IEC PDAM
   * 2 10646:2012, ISO/IEC FPDAM 9075/1): the JTC1 ballot spelling puts
   * the stage token before the base designation. Decode onto the
   * modern identity (owner ruling 2026-11-12): the designation is the
   * BASE's, kept whole — the old slash-part spelling "9075/1" is base
   * 9075 part 1 — and the supplement's number is the captured N,
   * defaulting to 1 (the no-number rule). The date rides with the
   * designation (old notation prints the base's year); a draft
   * supplement carries none of its own. The base builds through the
   * ordinary single-document path, so it is the same
   * InternationalStandard the modern on-base parse holds and
   * parse(legacy) == parse(modern).
   */

  private buildLegacySupplement(tree: TreeObject): BaseIdentifier {
    const baseTree: TreeObject = {};
    if (tree["publisher"] !== undefined) baseTree["publisher"] = tree["publisher"];
    if (tree["legacy_copublisher"] !== undefined) {
      baseTree["copublishers"] = [s(tree["legacy_copublisher"])];
    }
    if (tree["legacy_base_number"] !== undefined) {
      // The slash-part designation ("9075/1") captured number and part
      // separately; they go on straight as the object the splitter reads.
      baseTree["number_with_part"] = {
        number: s(tree["legacy_base_number"]),
        ...(s(tree["legacy_base_part"]) !== undefined ? { part: s(tree["legacy_base_part"]) } : {}),
      };
    } else if (tree["legacy_base_number_with_part"] !== undefined) {
      baseTree["number_with_part"] = tree["legacy_base_number_with_part"];
    }
    if (tree["date"] !== undefined) baseTree["date"] = tree["date"];
    if (tree["undated_marker"] !== undefined) baseTree["undated_marker"] = tree["undated_marker"];
    if (tree["edition"] !== undefined) baseTree["edition"] = tree["edition"];
    if (tree["languages"] !== undefined) baseTree["languages"] = tree["languages"];
    // The designation's dotted sub-number is the BASE's ("IEC/FDAM
    // 60038-2.3" - base 60038-2, stage iteration 3; pubid#725).
    if (tree["stage_iteration"] !== undefined) baseTree["stage_iteration"] = tree["stage_iteration"];

    const base = this.buildInner(baseTree as Tree);
    // The wrap: one amendment/corrigendum layer over the whole base; the
    // third_part's fragment notation rode the outermost layer (applied by
    // the dispatch ahead of this branch).
    const suppTree: TreeObject = {
      type_with_stage: s(tree["legacy_stage"]),
      number_with_part: s(tree["legacy_supplement_number"]) ?? "1",
    };
    return this.wrapSupplementLayer(base, suppTree);
  }

  /** The sheet notation. The grammar's sheet rule carries its own
   *  third_part, so the plain sheet claims the flat edition onto the
   *  wrapper ("IEC 60695-2-1/0:1994 ED1" — the ED prints after the
   *  sheet); a sheet under a supplement keeps its edition on the base
   *  (that path's base carries its own edition slot). */
  private buildSheet(tree: TreeObject, moveEdition = true): BaseIdentifier {
    const sheetNumber = s(tree["sheet_number"]);
    const sheetYear = s(tree["sheet_year"]);
    const rest: TreeObject = { ...tree };
    delete rest["sheet_number"];
    delete rest["sheet_year"];
    const edition = moveEdition ? s(tree["edition"]) : undefined;
    if (moveEdition) delete rest["edition"];
    const base = this.buildInner(rest as Tree);
    return new (IEC_CLASSES.SHEET_CLASS as unknown as new (
      a?: Record<string, unknown>,
    ) => BaseIdentifier)({
      base,
      ...(sheetNumber !== undefined ? { sheet_number: sheetNumber } : {}),
      ...(sheetYear !== undefined ? { sheet_year: sheetYear } : {}),
      ...(edition !== undefined ? { edition } : {}),
    });
  }


  private buildWorkingProgramme(tree: TreeObject): BaseIdentifier {
    // The grammar captures a trailing space on wp_type ("PWI TR 100-36"
    // -> "TR "); ruby strips it at the construction site (its builder's
    // :wp_type cast) so the stored value — and the hash and URN — is the
    // stripped form, an all-space value dropping out entirely.
    const wpTypeRaw = s(tree["wp_type"])?.replace(/\s+$/, "");
    const attrs: Record<string, unknown> = {
      wp_stage: s(tree["wp_stage"]),
      wp_type: wpTypeRaw === "" ? undefined : wpTypeRaw,
    };
    Object.assign(attrs, numberComponents(tree["number_with_part"]));
    const edition = s(tree["edition"]);
    if (edition !== undefined) attrs["edition"] = edition;
    const identifier = new (IEC_CLASSES.WORKING_DOCUMENT_CLASS as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
    const ts = locateStage(s(tree["wp_stage"]) === "PNW" ? "PNW" : "PWI")!;
    (identifier as unknown as { typedStage: TypedStage | undefined }).typedStage = ts;
    if (ts !== undefined && ts.stageCode !== "published") {
      (identifier as unknown as Record<string, unknown>)["stage"] = ts.code;
    }
    return identifier;
  }


  private buildWorkingDocument(tree: TreeObject): BaseIdentifier {
    const attrs: Record<string, unknown> = {
      technical_committee: s(tree["technical_committee"]),
      // The document number is the inherited `number` (pubid#687: the
      // parallel wd_number slot used to serialize nowhere).
      number: s(tree["wd_number"]),
      wd_language: s(tree["wd_language"]),
      wd_stage: s(tree["wd_stage"]),
    };
    return new (IEC_CLASSES.WORKING_DOCUMENT_CLASS as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
  }

  /** Materializes one supplement (Amendment/Corrigendum/...) from its
   *  layer's fields and wraps the base. */
  private buildSupplementLayer(base: BaseIdentifier, supp: TreeObject): BaseIdentifier {
    const stageAbbr = s(supp["type_with_stage"]) ?? "";
    const typedStage = locateStage(stageAbbr) ?? locateStage("AMD")!;
    let kind: Parsed["kind"];
    if (typedStage.typeCode === "cor") kind = "cor";
    else if (typedStage.typeCode === "ish") kind = "ish";
    else kind = "amd";

    const attrs: Record<string, unknown> = {};
    this.commonAttrs(supp, attrs);
    // Supplements copy the delegated publisher/copublishers level.
    const baseRec = base as unknown as Record<string, unknown>;
    if (attrs["publisher"] === undefined && baseRec["publisher"] !== undefined && baseRec["publisher"] !== "IEC") {
      attrs["publisher"] = baseRec["publisher"];
    }
    if (attrs["copublishers"] === undefined && Array.isArray(baseRec["copublishers"]) && baseRec["copublishers"].length > 0) {
      attrs["copublishers"] = baseRec["copublishers"];
    }

    const supplement = this.construct({ kind: kind as Parsed["kind"], attrs, typedStage }, attrs);
    (supplement as unknown as Record<string, unknown>)["base"] = base;
    return supplement;
  }
}
/** --- URN: the positional-slot machine (lib/pubid/iec/urn_generator.rb) --- */

const TYPE_SLOT_CODES = new Set(["tr", "ts", "pas", "srd", "guide", "tec", "wp", "tmop"]);
// The title-bearing publications (pubid#830) — keyed by kind, like
// ADJUNCT_TOKENS — and the token each one prints in the type slot. They
// number their documents by TITLE, and their published `urn:iec:std:`
// values (relaton-data-iec) carry that title verbatim in the number
// slot: its case and its spaces kept, an inner colon included
// ("urn:iec:std:iec:IoT:WSN:2014-11:White Paper::"). The White Paper
// alone spells its token out; the other three carry their type codes.
// A title-bearing document resolves here before the generic type_code
// lookup (the gem's TITLE_BEARING_TYPE_TOKENS).
const TITLE_BEARING_TYPE_TOKENS: Record<string, string> = {
  "white-paper": "White Paper",
  "societal-technology-trend-report": "sttr",
  "technology-report": "tec",
  "technology-and-market-outlook-paper": "tmop",
};
// The slots of the positional URN that keep the printed case for a
// title-bearing publication: the number slot (the title) and the type
// slot (the White Paper's spelled-out token).
const CASED_SLOTS = new Set([4, 6]);
const DELIVERABLES = new Set(["cmv", "csv", "exv", "prv", "rlv", "ser"]);
const ADJUNCT_TOKENS: Record<string, string> = {
  amendment: "amd",
  corrigendum: "cor",
  "interpretation-sheet": "ish",
};

function idKind(id: BaseIdentifier): string {
  return id.constructor.polymorphicName.slice("pubid:iec:".length);
}

function maybeOf<T>(id: BaseIdentifier, attr: string): T | undefined {
  return (id as unknown as Record<string, unknown>)[attr] as T | undefined;
}

function findDown<T>(id: BaseIdentifier | undefined, attr: string): T | undefined {
  let current = id;
  while (current !== undefined) {
    const value = maybeOf<T>(current, attr);
    if (value !== undefined && !(Array.isArray(value) && value.length === 0) && value !== "") {
      return value;
    }
    current =
      (maybeOf<BaseIdentifier>(current, "base") as BaseIdentifier | undefined) ??
      (maybeOf<BaseIdentifier[]>(current, "identifiers")?.[0] as BaseIdentifier | undefined);
  }
  return undefined;
}

function rootOf(id: BaseIdentifier): BaseIdentifier {
  let current = id;
  while (true) {
    const base = maybeOf<BaseIdentifier>(current, "base");
    if (base !== undefined) {
      current = base;
      continue;
    }
    const ids = maybeOf<BaseIdentifier[]>(current, "identifiers");
    if (ids !== undefined && ids.length > 0 && ids[0] !== current) {
      current = ids[0]!;
      continue;
    }
    return current;
  }
}

function adjunctFields(id: BaseIdentifier, plus: boolean): string[] {
  const kind = idKind(id);
  const token = ADJUNCT_TOKENS[kind];
  if (token === undefined) return [];
  const date = maybeOf<PubidDate>(id, "date");
  // The supplement's dotted sub-number rides its number slot
  // ("amd:2.3:2022"; pubid#725): ISO's official URN keeps the facet
  // through its version atom, and this scheme has no version slot, so
  // the number slot carries the designation as printed. The parser
  // rebuilds "/AMD2.3:2022" from the slot, which re-parses losslessly.
  const iteration = maybeOf<Iteration>(id, "stage_iteration");
  const number = String(maybeOf(id, "number") ?? "") +
    (iteration !== undefined ? `.${iteration.render()}` : "");
  return [
    plus ? "plus" : "",
    token,
    number,
    date !== undefined ? (date.render() ?? "") : "",
  ];
}

function adjunctSlots(id: BaseIdentifier | undefined): string[] {
  if (id === undefined) return [];
  const kind = idKind(id);
  if (kind === "consolidated-identifier") {
    const members = maybeOf<BaseIdentifier[]>(id, "identifiers") ?? [];
    return [
      ...adjunctSlots(members[0]),
      ...members.slice(1).flatMap((m) => adjunctFields(m, true)),
    ];
  }
  const recursed = adjunctSlots(maybeOf<BaseIdentifier>(id, "base"));
  if (ADJUNCT_TOKENS[kind] !== undefined) {
    return [...recursed, ...adjunctFields(id, false)];
  }
  return recursed;
}

export function iecToUrn(identifier: BaseIdentifier): string {
  // The document the URN names: the origin standard with wrappers peeled.
  const doc = rootOf(identifier);
  const trf = doc;
  let docWithNumber: BaseIdentifier | { number?: unknown; part?: unknown; subpart?: unknown; publisher?: unknown; copublishers?: unknown; date?: unknown; typedStage?: unknown };
  if (maybeOf<string>(trf, "number") === undefined && maybeOf<string>(trf, "cispr_number") !== undefined) {
    // TRF: read number/part from the runtime CISPR columns.
    docWithNumber = {
      get number() { return maybeOf<string>(trf, "cispr_number"); },
      get part() { return maybeOf<string>(trf, "cispr_part"); },
      get subpart() { return undefined; },
      get publisher() { return "CISPR"; },
      get copublishers() { return []; },
      get date() { return undefined; },
      get typedStage() { return (trf as unknown as { typedStage?: TypedStage }).typedStage; },
    };
  } else {
    docWithNumber = maybeOf<string>(doc, "number") !== undefined
      ? doc
      : (maybeOf<BaseIdentifier>(doc, "cispr_identifier") as BaseIdentifier | undefined) ?? doc;
  }

  const number = maybeOf<string>(docWithNumber as BaseIdentifier, "number");
  if (number === undefined) return "urn:iec:std:";
  // Only a registered class can be title-bearing; a nested document
  // object without a polymorphic name (the TRF org path) is not one.
  const docKind = (docWithNumber as BaseIdentifier).constructor.polymorphicName;
  const titleToken = docKind === undefined ? undefined : TITLE_BEARING_TYPE_TOKENS[idKind(docWithNumber as BaseIdentifier)];
  // The number slot: the designation with its spaces hyphenated — or a
  // title-bearing publication's TITLE printed verbatim, its spaces and
  // inner colons included, as the published rows carry it (pubid#830).
  const joined = [number, maybeOf<string>(docWithNumber as BaseIdentifier, "part"), maybeOf<string>(docWithNumber as BaseIdentifier, "subpart")]
    .filter((v) => v !== undefined && v !== "")
    .join("-");
  if (joined === "") return "urn:iec:std:";
  const numSegment = titleToken === undefined ? joined.replace(/\s+/g, "-") : joined;

  const publishers = [
    maybeOf<string>(docWithNumber as BaseIdentifier, "publisher") ?? "IEC",
    ...(maybeOf<string[]>(docWithNumber as BaseIdentifier, "copublishers") ?? []),
  ]
    .filter((p): p is string => p !== undefined && p !== "")
    .map((p) => p.split(/\s+/).at(-1)!)
    .filter((p) => p !== "");
  const authority = publishers.join("-");

  const date = maybeOf<PubidDate>(docWithNumber as BaseIdentifier, "date");
  const dateSlot = date !== undefined ? (date.render() ?? "") : "";

  const ts = (docWithNumber as BaseIdentifier as unknown as { typedStage?: TypedStage }).typedStage;
  const typeToken = titleToken ?? (ts !== undefined && TYPE_SLOT_CODES.has(ts.typeCode) ? ts.typeCode : "");
  // The gem's stage_token (urn_generator.rb): nil when the stage is
  // published OR when the typed stage carries no harmonized code — there
  // is NO stage-code fallback, so a harmonized-less draft row (BPUB,
  // the draft-supplement rows) leaves the slot empty (#187).
  const stageToken =
    ts !== undefined && ts.stageCode !== "published" && ts.harmonized !== undefined
      ? `stage-${ts.harmonized}`
      : "";
  const stageOrType = [typeToken, stageToken].filter((t) => t !== "").join("-");

  const vap = findDown<string[]>(identifier, "vap");
  const vapCodes = (vap ?? [])
    .map((c) => c.toLowerCase())
    .filter((c) => DELIVERABLES.has(c));
  let deliverable = vapCodes.join("-");
  if (deliverable === "") {
    const edition = findDown<string>(identifier, "edition");
    deliverable = edition !== undefined ? `ed-${edition}` : "";
  }

  const langs = maybeOf<Language[]>(identifier, "languages") ?? [];
  const language = langs.map((l) => l.code).join("-");

  const slots = ["urn", "iec", "std", authority, numSegment, dateSlot, stageOrType, deliverable];
  const adjuncts = adjunctSlots(identifier);
  const bareSeries =
    slots.at(-1) === "ser" &&
    slots.slice(5, 7).every((x) => x === "") &&
    adjuncts.length === 0 &&
    language === "";
  if (!bareSeries) slots.push(language);

  const fields = [...slots, ...adjuncts];
  // Every published URN is lower-case throughout, with one exception: a
  // title-bearing publication's number and type slots keep the printed
  // case; every other slot of such a URN lower-cases like any other.
  if (titleToken === undefined) return fields.join(":").toLowerCase();
  return fields.map((field, index) => (CASED_SLOTS.has(index) ? field : field.toLowerCase())).join(":");
}

// Attach the URN generator to every registered IEC class (the base
// toUrn resolves constructor.urnGenerator).
class IecUrnGenerator {
  constructor(private readonly identifier: BaseIdentifier) {}
  generate(): string {
    return iecToUrn(this.identifier);
  }
}
for (const klass of [
  ...Object.values(IEC_CLASSES.KIND_CLASSES),
  IEC_CLASSES.WORKING_DOCUMENT_CLASS,
  IEC_CLASSES.SHEET_CLASS,
  IEC_CLASSES.VAP_CLASS,
  IEC_CLASSES.CONSOLIDATED_CLASS,
  IEC_CLASSES.FRAGMENT_CLASS,
]) {
  if (klass !== undefined) {
    (klass as unknown as Record<string, unknown>).urnGenerator = IecUrnGenerator;
  }
}
// --- the standalone no-part dotted face reject (pubid#727) --------------

// A supplement's OWN dotted sub-number has nowhere to print on the
// standalone (no-part, self-base) face: the standalone renderer prints
// the base number and the supplement number only, so the parsed dot was
// dropped at render and parse(render) != parse. No IEC source prints a
// no-part standalone face with a dotted number — the facet is attested
// only on the on-base draft faces ("IEC 60038-2/DAM 2.3:2022") — so the
// shape is rejected at parse instead of being built unrenderable (the
// #726 ruling for unattested dotted shapes; the TS mirror of the gem's
// reject_standalone_dotted_supplement walk over the built base chain).
// The check is the SHAPE, not a grammar route: one condition covers the
// standalone branch ("IEC/AMD 1.2:2017"), the publisher-less plain route
// ("AMD 1.2:2017") and a dotted layer under an undotted second
// supplement ("IEC/AMD 1.2:2017/COR 1:2018"). The single-document draft
// faces ("IEC CD 1.2:2017"), the DAM-family decodes ("IEC/DAM 1.2") and
// the on-base faces (a real base) keep their dot on a printable layer
// and pass. from_hash deliberately still deserializes the shape (no
// stored row carries it; residue pinned).
const STANDALONE_DOTTED_SUPPLEMENT_MESSAGE =
  'the standalone no-part supplement face carries a dotted sub-number ' +
  '(e.g. "IEC/AMD 1.2:2017"): no IEC source prints one, and the ' +
  "standalone face has no layer to print the dot on, so the stored " +
  "sub-number would be dropped at render — the dotted sub-number is " +
  "attested only on the on-base draft forms";

const SUPPLEMENT_POLYMORPHIC_NAMES = new Set([
  "pubid:iec:amendment",
  "pubid:iec:corrigendum",
  "pubid:iec:interpretation-sheet",
]);

export function rejectStandaloneDottedSupplement(id: BaseIdentifier): void {
  let node: BaseIdentifier | undefined = id;
  while (node !== undefined && SUPPLEMENT_POLYMORPHIC_NAMES.has(node.constructor.polymorphicName)) {
    const layer = node as unknown as Record<string, unknown>;
    const iteration = layer["stage_iteration"] as Iteration | undefined;
    const base = layer["base"] as BaseIdentifier | undefined;
    if (iteration !== undefined && (base === undefined || layer["synthetic_base"] === true)) {
      throw new ParseFailed(STANDALONE_DOTTED_SUPPLEMENT_MESSAGE, 0);
    }
    node = base;
  }
}

// --- the un-renderable trailing-edition chain reject (pubid#788) --------

// The bare consolidated chain with a trailing edition
// ("IEC 60068:2005+AMD1:2012 ED2") parses, and then cannot render: the
// edition rides the base member, so the composition prints it onto the
// base designation ("IEC 60068:2005 ED2+AMD1:2012") — a face no IEC
// source prints (0 of the 33,070 primary docidentifiers in
// relaton-data-iec carry an edition facet on a chain) and the grammar
// rejects, so parse(render) raises. The consolidated edition IS the CSV
// product ("IEC 60034-18-41:2014+AMD1:2019 CSV", the OBP PDF named
// {ed1.1}); where the printed edition appears at all it is the CSV
// face's own facet ("IEC 60068:2005+AMD1:2012 CSV ED1" — the Vap carries
// the edition after the deliverable code and renders back parseably).
// So the shape is rejected at parse — the #727 ruling for unattested,
// un-renderable faces — rather than built unrenderable. The check is the
// SHAPE on the built object, not a grammar route (the same ruling as
// rejectStandaloneDottedSupplement): a bare ConsolidatedIdentifier with
// an edition on any member, found by the gem's descend_wrapper walk (a
// node with a `base` attribute descends to it, a node with `identifiers`
// to its first member). from_hash stays open (stored-data
// compatibility): parse can no longer produce the shape and no stored
// row carries it. The edition-bearing face that DOES round-trip is the
// CSV one ("IEC 60068:2005+AMD1:2012 CSV ED1" — the edition rides the
// Vap after the deliverable code).
const CONSOLIDATED_EDITION_MESSAGE =
  'the bare consolidated chain carries a trailing edition ' +
  '(e.g. "IEC 60068:2005+AMD1:2012 ED2"): no IEC source prints one — ' +
  "0 of the 33,070 primary docidentifiers in relaton-data-iec carry an " +
  "edition facet on a chain — and the canonical render prints the " +
  'edition onto the base designation ("IEC 60068:2005 ED2+AMD1:2012"), ' +
  "which cannot be re-parsed. The consolidated edition is the CSV face " +
  '("IEC 60034-18-41:2014+AMD1:2019 CSV", the OBP PDF named {ed1.1}); ' +
  'where the printed edition appears it rides the CSV face ("IEC ' +
  '60068:2005+AMD1:2012 CSV ED1"), which parses and round-trips';

export function rejectUnrenderableConsolidatedEdition(id: BaseIdentifier): void {
  let node: BaseIdentifier | undefined = id;
  while (node !== undefined) {
    if (node.constructor.polymorphicName === "pubid:iec:consolidated-identifier") {
      const members =
        (node as unknown as { identifiers?: BaseIdentifier[] }).identifiers ?? [];
      if (
        members.some(
          (member) =>
            (member as unknown as Record<string, unknown>)["edition"] !== undefined &&
            (member as unknown as Record<string, unknown>)["edition"] !== null,
        )
      ) {
        throw new ParseFailed(CONSOLIDATED_EDITION_MESSAGE, 0);
      }
    }
    // Ruby descend_wrapper: a node whose class declares a `base`
    // attribute descends to it; a node with `identifiers` to its first
    // member; a leaf ends the walk.
    const attrs = (node.constructor as unknown as { attributes?: Record<string, unknown> })
      .attributes;
    if (attrs !== undefined && "base" in attrs) {
      node = (node as unknown as Record<string, unknown>)["base"] as
        | BaseIdentifier
        | undefined;
    } else if (attrs !== undefined && "identifiers" in attrs) {
      node = (node as unknown as { identifiers?: BaseIdentifier[] }).identifiers?.[0];
    } else {
      node = undefined;
    }
  }
}
/** The parse preprocessor (Ruby Parser.parse): tab and ", Ed."
 * normalization plus the IEV shorthand expansion. A judgment about
 * inputs - the CODEGEN-SPEC section 3 residue, hand-side ahead of the
 * injected wire. */
export function preprocessIec(input: string): string {
  return input
    .replaceAll("\t", " ")
    .replace(/,\s+Ed\./, " Ed.")
    .replace(/^IEV(?=$|[\s-])/, "IEC 60050");
}

/** The bound -> wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeIecGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new IecBuilder();
  return {
    // Inverse of the IEC UrnGenerator (lib/pubid/iec/urn_parser.rb):
    // reassemble the positional URN fields into a text code, parse it, then
    // attach languages and the all-parts wrap.
    parseUrn(urn: string): Identifier {
      const parsed = urnToCode(urn);
      if (!parsed) throw new Error(`Invalid IEC URN: ${urn}`);
      let [code, lang, allParts] = parsed;
      // The "ser" slot names every part of the document: the reference
      // wraps via to_all_parts, which strips the part and the date (a
      // series names the document across editions, "IEC 60034 (all
      // parts)"). The part rides dash-joined on the number, the date in
      // its own slot.
      if (allParts) {
        code = code
          .replace(/:[^:]*$/, "")
          .replace(/\s(19|20)\d\d(-\d\d)?$/, "")
          .replace(/-[^\s:-]+$/, "");
      }
      // The reference parses the unprefixed rebuild and its grammar
      // defaults the IEC publisher; the ts grammar needs it explicit.
      const id = this.parse(code);
      if (lang && lang !== "" && "languages" in (id as object)) {
        (id as unknown as { languages: unknown }).languages = lang
          .split("-")
          .map((c) => new Language({ code: c }));
      }
      if (allParts) {
        (id as unknown as { all_parts: boolean }).all_parts = true;
      }
      return id;
    },

    parse(input: string): Identifier {
      let tree: TreeObject;
      try {
        tree = parseWire(preprocessIec(input));
      } catch {
        throw new ParseFailed("IEC: parse failed", 0);
      }
      const built = builder.build(tree as Tree) as unknown as Identifier;
      // The shape check runs on the BUILT object (ruby Identifier.parse
      // walks the base chain after ensure_base) - BSI's delegation and
      // every parse route raise through this entry; from_hash stays open.
      rejectStandaloneDottedSupplement(built as BaseIdentifier);
      rejectUnrenderableConsolidatedEdition(built as BaseIdentifier);
      return built;
    },
  };
}
// Port of Relaton::Iec.urn_to_code + the slot helpers
// (lib/pubid/iec/urn_parser.rb): reassemble the positional URN fields into
// a text code. Returns [code, language, allParts].
function urnToCode(urn: string): [string, string | undefined, boolean] | undefined {
  const fields = urn.toUpperCase().split(":");
  if (fields.length < 5) return undefined;

  const [head, num, date, type, deliv, lang] = fields.slice(3, 9);
  let allParts = false;

  let code = head!.replaceAll("-", "/");
  const typeCode = typeSlotToCode(type);
  if (typeCode !== "") code += ` ${typeCode}`;
  code += ` ${num!}`;
  if (date !== undefined && date !== "") code += `:${date}`;
  code += adjunctToCode(fields.slice(9));

  if ((deliv ?? "").toLowerCase() === "ser") {
    allParts = true;
  } else if (deliv !== undefined) {
    const edition = editionSlotToCode(deliv);
    if (edition) code += ` ${edition}`;
    else if (deliv !== "") code += ` ${deliv}`;
  }

  return [code, lang?.toLowerCase(), allParts];
}

// The type slot holds a legacy type token ("TS"), a stage
// ("STAGE-10.20"), or both ("TS-STAGE-50.00"); a stage is written back as
// the abbreviation resolved from the typed-stage registry.
function typeSlotToCode(type: string | undefined): string {
  if (type === undefined || type === "") return "";
  const match = type.match(/^([A-Z]+-)?STAGE-([\d.]+)$/);
  if (!match) return type;
  const stageType = (match[1] ?? "IS-").replace("-", "").toLowerCase();
  const stage = TYPED_STAGES.find(
    (t) => t.typeCode === stageType && (t.harmonized ?? "") === match[2],
  );
  return stage ? stage.abbr : "";
}

// "ED-7" in the deliverable slot is an edition, not a deliverable code.
function editionSlotToCode(deliv: string | undefined): string | undefined {
  const match = deliv?.match(/^ED-(.+)$/);
  return match ? `ED${match[1]}` : undefined;
}

// Adjuncts are (relation, type, number, date) quartets; a "PLUS" relation
// yields "+", otherwise "/".
function adjunctToCode(fields: string[]): string {
  if (!fields.length) return "";
  const [rel = "", type = "", num = "", date = ""] = fields.slice(0, 4);
  let code = (rel === "" ? "/" : "+") + type + num;
  if (date !== "") code += `:${date}`;
  return code + adjunctToCode(fields.slice(4));
}
