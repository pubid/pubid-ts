//! The cen_cenelec semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the parse-tree → identifier
//! pipeline (base document: adopted / ENV adoption / implicit IEC
//! adoption / plain, then the supplement wrapping — slash → standalone,
//! plus → consolidated — and the fragment path) plus the parser.rb
//! input normalization. Pure — no `node:*` module, no engine import —
//! so both entries (the node barrel over the wasm artifact runtime, the
//! worker entry over the pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — including the version capture as ONE flat string
//! (" V2.2.1", leading space included; the retired hand grammar.ts
//! nested it as v_major/v_minor/v_patch, the artifact spells it flat).

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import {
  AdoptedEuropeanNormClass,
  AmendmentClass,
  BundledIdentifierClass,
  CEN_DOCUMENT_CLASSES,
  CenIdentifier,
  ConsolidatedIdentifierClass,
  CorrigendumClass,
  DEFAULT_TYPED_STAGE,
  EuropeanPrestandardClass,
  FragmentClass,
  SheetIdentifierClass,
  SheetRangeClass,
  implicitIecReference,
  PUBLISHER_TYPES,
  locateStage,
  locateTypeClass,
} from "./model.js";

/** The catalogue's source-designation tail: the BSI storefront prints an
 * adopted norm's origin designation in parentheses and marks the row
 * "AS": "CEN ISO/TS 15694 (ISO/TS 15694:2004) AS". The source repeats
 * the adopted document, so the canonical designation is the adoption
 * itself, with the source's year ("CEN ISO/TS 15694:2004", pubid#920). */
const SOURCE_DESIGNATION_TAIL = /\s*\((?<source>(?:ISO|IEC|CISPR)[^()]*)\)\s+AS$/;

/** "CEN ISO/TS 15694 (ISO/TS 15694:2004) AS" -> "CEN ISO/TS 15694:2004":
 * the parenthesised source is the adopted document
 * ("ISO/TS 15694:2004"), and its year is the adoption's own when the
 * designation does not already carry one. */
export function stripSourceDesignationTail(input: string): string {
  const match = SOURCE_DESIGNATION_TAIL.exec(input);
  if (match === null) return input;

  const prefix = input.slice(0, match.index);
  const year = /:(\d{4})$/.exec(match.groups?.["source"] ?? "")?.[1];
  if (year === undefined || /:\d{4}$/.test(prefix)) return prefix;
  return `${prefix}:${year}`;
}

/** Parser.parse normalization (parser.rb self.parse): applied before
 * the grammar runs (the peel is a judgment about inputs, not a fact
 * about the grammar — the CODEGEN-SPEC section 3 residue). */
export function preprocessCenCenelec(input: string): string {
  let normalized = input.replace(/[‑­]/g, "-");
  normalized = normalized.replace(/#.*$/, "").trim();
  normalized = normalized.replace(/\s*\([^)]*corrigendum[^)]*\)/i, "");
  normalized = normalized
    .replaceAll("CEN-CLC", "CEN/CLC")
    .replaceAll("CLC-CEN", "CLC/CEN")
    .replaceAll("GUIDE", "Guide");
  return stripSourceDesignationTail(normalized);
}

const isObj = (v: unknown): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const str = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  const s = String(v);
  return s.length > 0 ? s : undefined;
};

const presentString = (v: unknown): string | undefined => {
  const s = str(v);
  return s === undefined || s === "" ? undefined : s;
};

function flattenArray(data: Tree[]): TreeObject {
  return Object.assign({}, ...data) as TreeObject;
}

class CenBuilder {
  /** The foreign-flavor resolver for the adopted identifiers
   * (pubid-ts#236): the node barrel wires the central registry, the
   * worker entry wires the worker-available subset. */
  readonly #resolveForeign: ForeignResolver;

  constructor(resolveForeign: ForeignResolver) {
    this.#resolveForeign = resolveForeign;
  }

  build(data: Tree): Identifier {
    const d = Array.isArray(data) ? flattenArray(data as TreeObject[]) : (data as TreeObject);

    if (d["fragment_number"] !== undefined) {
      return this.buildFragmentIdentifier(d);
    }

    // "TR" is a CEN or CLC technical report ("CEN/TR", "CLC/TR") — the
    // EN publisher never carries it (pubid ruling 2026-10-13).
    if (str(d["type"]) === "TR" && str(d["publisher"]) === "EN") {
      throw new ParseFailed(
        '"EN" cannot be "TR": a technical report is "CEN/TR" or "CLC/TR"',
        0,
      );
    }

    this.guardHdFaces(d);

    const base = this.buildBaseDocument(d);

    const run = this.supplementRun(d);
    if (run.length > 0) {
      return this.buildSupplementRun(base, run);
    }
    return base as unknown as Identifier;
  }

  /** The sheet and the dotted part belong to a harmonization document
   *  ("HD 120 S1:2003", "HD 21.11 S1:2001"); any other publisher raises. */
  private guardHdFaces(d: TreeObject): void {
    const publisher = str(d["publisher"]) ?? "";
    if (publisher === "HD") return;
    if (d["sheet"] !== undefined) {
      throw new ParseFailed(
        `"${publisher}" cannot carry a sheet: the sheet column belongs to a harmonization document ("HD 120 S1:2003")`,
        0,
      );
    }
    // pubid#912 — a CEN technical specification may carry a dotted part
    // ("DD CEN/TS 13001-3.1:2004"): 13001-3.1 is a real designation and the
    // dot is that TS's own part face, not a harmonization document's. The
    // sheet column above stays HD-only.
    if (str(d["type"]) === "TS") return;
    const dotted =
      Array.isArray(d["parts"]) &&
      (d["parts"] as TreeObject[]).some((p) => str(p["part_separator"]) === ".");
    if (dotted) {
      throw new ParseFailed(
        `"${publisher}" cannot carry a dotted part: the dotted part belongs to a harmonization document ("HD 21.11 S1:2001")`,
        0,
      );
    }
  }

  private buildBaseDocument(d: TreeObject): CenIdentifier {
    if (d["adopted_string"] !== undefined) {
      if (str(d["publisher"]) === "ENV") {
        return this.buildEnvAdoptedIdentifier(d);
      }
      return this.buildAdoptedIdentifier(d);
    }

    if (
      str(d["publisher"]) === "EN" &&
      (Array.isArray(d["parts"]) ? d["parts"].length === 0 : true) &&
      !this.hasSupplements(d)
    ) {
      const adopted = this.buildImplicitAdoption(d);
      if (adopted !== undefined) return adopted;
    }

    const baseData = { ...d };
    delete baseData["supplements"];
    return this.buildPlainIdentifier(baseData);
  }

  private hasSupplements(d: TreeObject): boolean {
    return this.supplementRun(d).length > 0;
  }

  private buildPlainIdentifier(baseData: TreeObject): CenIdentifier {
    const klass = this.locateIdentifierKlass(baseData);
    const attrs = this.assignAttributes(baseData);
    return new (klass as new (attrs?: Record<string, unknown>) => CenIdentifier)(attrs);
  }

  private locateIdentifierKlass(d: TreeObject): unknown {
    // The wave-2 faces own their classes (grammar #190).
    if (d["range_end"] !== undefined) return SheetRangeClass;
    if (d["sheet_number"] !== undefined) return SheetIdentifierClass;
    if (Array.isArray(d["bundle_numbers"]) && (d["bundle_numbers"] as unknown[]).length > 0) {
      return BundledIdentifierClass;
    }
    if (d["adopted_string"] !== undefined) return AdoptedEuropeanNormClass;

    const publisherStr = str(d["publisher"]) ?? "";
    if (PUBLISHER_TYPES.includes(publisherStr)) {
      const typedStage = locateStage(publisherStr);
      if (typedStage !== undefined) {
        const kind = locateTypeClass(typedStage.type_code);
        if (kind !== undefined) return CEN_DOCUMENT_CLASSES.get(kind);
      }
    }

    const typeOrStage =
      str(d["type_with_stage"]) ?? str(d["type"]) ?? str(d["stage"]) ?? "";
    const typedStage = locateStage(typeOrStage) ?? DEFAULT_TYPED_STAGE;
    return CEN_DOCUMENT_CLASSES.get(locateTypeClass(typedStage.type_code) ?? "en");
  }

  private assignAttributes(baseData: TreeObject): Record<string, unknown> {
    const attrs: Record<string, unknown> = {};

    if (baseData["type_with_stage"] !== undefined) {
      const typedStage = locateStage(str(baseData["type_with_stage"]) ?? "") ?? DEFAULT_TYPED_STAGE;
      attrs["typedStage"] = typedStage;
      attrs["type"] = typedStage.type_code === "en" ? "EN" : typedStage.abbr;
    }
    if (baseData["type"] !== undefined) {
      attrs["type"] = str(baseData["type"]);
    }
    if (baseData["publisher"] !== undefined) {
      attrs["publisher"] = str(baseData["publisher"]);
    }
    if (Array.isArray(baseData["copublishers"])) {
      const copubs = (baseData["copublishers"] as TreeObject[])
        .map((c) => str(c["copublisher"]))
        .filter((c): c is string => c !== undefined);
      if (copubs.length > 0) attrs["copublishers"] = copubs;
    }
    if (baseData["copublisher"] !== undefined) {
      attrs["copublishers"] = [str(baseData["copublisher"])];
    }
    if (baseData["number"] !== undefined) {
      attrs["number"] = str(baseData["number"]);
    }
    if (baseData["version"] !== undefined) {
      // The artifact binds the version as one flat string, leading
      // space included (" V2.2.1") — the composition the retired hand
      // grammar built from v_major/v_minor/v_patch.
      attrs["version"] = str(baseData["version"]);
    }
    if (Array.isArray(baseData["parts"]) && baseData["parts"].length > 0) {
      const partsArr = baseData["parts"] as TreeObject[];
      // A multi-level part is the whole column: the first segment bare,
      // each subsequent one with its written separator ("HD 384.7.711
      // S1:2003" is three parts joined as "7.711") (pubid#826).
      const partStr = partsArr
        .map((p, i) =>
          i === 0 ? str(p["part"]) : `${str(p["part_separator"]) ?? ""}${str(p["part"]) ?? ""}`,
        )
        .join("");
      attrs["part"] = partStr;
      // The printed separator of the part column is the first segment's
      // ("." for the dotted harmonization part); the plain "-" is the
      // attribute's default and stays unserialized (the canonical hash
      // drops defaults).
      const firstSep = isObj(partsArr[0]) ? str(partsArr[0]["part_separator"]) : undefined;
      if (firstSep !== undefined && firstSep !== "-") attrs["part_separator"] = firstSep;
    }
    if (baseData["sheet"] !== undefined) {
      attrs["sheet"] = str(baseData["sheet"]);
    }
    if (baseData["range_sep"] !== undefined) {
      attrs["range_sep"] = str(baseData["range_sep"]);
    }
    if (baseData["range_end"] !== undefined) {
      attrs["range_end"] = str(baseData["range_end"]);
    }
    if (baseData["sheet_number"] !== undefined) {
      attrs["sheet_number"] = str(baseData["sheet_number"]);
    }
    if (Array.isArray(baseData["bundle_numbers"])) {
      const nums = (baseData["bundle_numbers"] as TreeObject[])
        .map((b) => str(b["bundle_number"]))
        .filter((b): b is string => b !== undefined);
      if (nums.length > 0) attrs["bundle_numbers"] = nums;
    }
    if (baseData["edition"] !== undefined) {
      attrs["edition"] = str(baseData["edition"]);
    }
    // The interpretation sheet (pubid#865) and the draft-amendment suffix
    // (pubid#866): the printed separators ride the spelling facets.
    for (const field of [
      "interpretation_sheet",
      "interpretation_sheet_year",
      "interpretation_sheet_separator",
      "interpretation_sheet_year_separator",
      "draft_amendment_stage",
      "draft_amendment_number",
      "draft_amendment_year",
      "draft_amendment_separator",
      "draft_amendment_year_separator",
    ]) {
      if (baseData[field] !== undefined) {
        attrs[field] = str(baseData[field]);
      }
    }
    const year = str(baseData["year"]);
    if (year !== undefined) {
      const month = str(baseData["month"]);
      attrs["date"] = new PubidDateRef(month !== undefined ? { year, month } : { year });
    }

    return attrs;
  }

  private parseAdoptedString(adoptedStr: string): Identifier | undefined {
    if (adoptedStr.startsWith("ISO/IEC") || adoptedStr.includes("ISO/IEC") || adoptedStr.startsWith("ISO")) {
      const impl = this.#resolveForeign("iso");
      if (impl === undefined) throw new Error("iso implementation unavailable");
      return impl.parse(adoptedStr);
    }
    if (adoptedStr.startsWith("IEC")) {
      const impl = this.#resolveForeign("iec");
      if (impl === undefined) throw new Error("iec implementation unavailable");
      return impl.parse(adoptedStr);
    }
    return undefined;
  }

  private buildAdoptedIdentifier(d: TreeObject): CenIdentifier {
    const adoptedStr = str(d["adopted_string"])?.trim();
    const adoptedId = adoptedStr !== undefined ? this.parseAdoptedString(adoptedStr) : undefined;

    const copublishers =
      Array.isArray(d["copublishers"])
        ? (d["copublishers"] as TreeObject[]).map((c) => str(c["copublisher"]))
        : d["copublisher"] !== undefined
          ? [str(d["copublisher"])]
          : [];

    const attrs: Record<string, unknown> = { adopted: adoptedId };
    if (d["type_with_stage"] !== undefined) {
      const typedStage = locateStage(str(d["type_with_stage"]) ?? "") ?? DEFAULT_TYPED_STAGE;
      attrs["typedStage"] = typedStage;
      attrs["type"] = "EN";
    }
    if (d["publisher"] !== undefined) {
      attrs["publisher"] = str(d["publisher"]);
    }
    // The ETSI version tail of an adoption ("EN ISO 10993-4 V2:2017");
    // the date rides beside the version only (a bare `year` belongs to
    // the supplement).
    if (d["version"] !== undefined) {
      attrs["version"] = str(d["version"]);
      const vyear = str(d["year"]);
      if (vyear !== undefined) attrs["date"] = new PubidDateRef({ year: vyear });
    }
    if (d["edition"] !== undefined) attrs["edition"] = str(d["edition"]);
    if (copublishers.length > 0) {
      attrs["copublishers"] = copublishers.filter((c): c is string => c !== undefined);
    }
    return new AdoptedEuropeanNormClass(
      attrs as unknown as Record<string, unknown>,
    ) as unknown as CenIdentifier;
  }

  private buildEnvAdoptedIdentifier(d: TreeObject): CenIdentifier {
    const adoptedStr = str(d["adopted_string"])?.trim();
    const adoptedId = adoptedStr !== undefined ? this.parseAdoptedString(adoptedStr) : undefined;
    return new EuropeanPrestandardClass({
      publisher: "ENV",
      adopted: adoptedId,
    } as unknown as Record<string, unknown>) as unknown as CenIdentifier;
  }

  private buildImplicitAdoption(d: TreeObject): CenIdentifier | undefined {
    const numStr = (str(d["number"]) ?? "").trim();
    if (!/^\d{1,6}$/.test(numStr)) return undefined;
    const num = Number.parseInt(numStr, 10);
    if (!(num >= 60000 && num <= 79999)) return undefined;
    const impl = this.#resolveForeign("iec");
    if (impl === undefined) return undefined;
    return new AdoptedEuropeanNormClass({
      publisher: "EN",
      implicit_adoption: true,
      adopted: impl.parse(implicitIecReference(numStr, str(d["year"]))),
    } as unknown as Record<string, unknown>) as unknown as CenIdentifier;
  }

  private buildFragmentIdentifier(d: TreeObject): Identifier {
    const baseData = { ...d };
    delete baseData["amendment_number"];
    delete baseData["fragment_number"];

    delete baseData["amendment_year"];
    const base = this.buildPlainIdentifier(baseData);
    // The compact spelling can carry the amendment's own year
    // (EN 60038/A1:2009 FRAG2); the AMD-keyword spelling cannot.
    const amendment = new AmendmentClass({
      base,
      number: str(d["amendment_number"]),
      ...(str(d["amendment_year"]) !== undefined ? { year: str(d["amendment_year"]) } : {}),
    } as unknown as Record<string, unknown>);
    return new FragmentClass({
      base: amendment,
      number: str(d["fragment_number"]),
    } as unknown as Record<string, unknown>) as unknown as Identifier;
  }

  private supplementDataOf(s: unknown): TreeObject {
    if (isObj(s) && s["supplement"] !== undefined) return s["supplement"] as TreeObject;
    return s as TreeObject;
  }

  /** The supplement run as printed: {type, separator: "+"|"/", number,
   *  year, month} — the mixed run is not truncated (pubid#826). */
  private supplementRun(d: TreeObject): RunItem[] {
    const supps = d["supplements"];
    if (!Array.isArray(supps) || supps.length === 0) return [];
    const run: RunItem[] = [];
    for (const s of supps) {
      const supp = this.supplementDataOf(s);
      const separator =
        supp["amd_sep_plus"] !== undefined ? "+" : (supp["amd_sep_slash"] !== undefined ? "/" : undefined);
      if (separator === undefined) continue;
      if (supp["amd_number"] !== undefined) {
        run.push({
          type: "amendment",
          separator,
          number: str(supp["amd_number"]),
          year: str(supp["amd_year"]),
          month: str(supp["month"]),
        });
      } else {
        run.push({
          type: "corrigendum",
          separator,
          number: str(supp["cor_number"]),
          year: str(supp["year"]),
          month: str(supp["month"]),
        });
      }
    }
    return run;
  }

  private supplementIdentifier(item: RunItem): CenIdentifier {
    return (item.type === "amendment"
      ? new AmendmentClass({
          number: presentString(item.number),
          year: presentString(item.year),
        } as unknown as Record<string, unknown>)
      : new CorrigendumClass({
          number: presentString(item.number),
          year: presentString(item.year),
          month: presentString(item.month),
        } as unknown as Record<string, unknown>)) as unknown as CenIdentifier;
  }

  private standaloneSupplement(item: RunItem, base: CenIdentifier): CenIdentifier {
    return (item.type === "amendment"
      ? new AmendmentClass({
          base,
          number: presentString(item.number),
          year: presentString(item.year),
        } as unknown as Record<string, unknown>)
      : new CorrigendumClass({
          base,
          number: presentString(item.number),
          year: presentString(item.year),
          month: presentString(item.month),
        } as unknown as Record<string, unknown>)) as unknown as CenIdentifier;
  }

  /** Build the run left to right, as it prints: a "+" item joins the
   *  consolidated bundle of the document before it, a "/" item wraps that
   *  document as a standalone amendment or corrigendum. */
  private buildSupplementRun(base: CenIdentifier, run: RunItem[]): Identifier {
    let bundle: CenIdentifier | undefined;
    let document: CenIdentifier = base;
    for (const item of run) {
      if (item.separator === "+") {
        if (bundle === undefined) {
          bundle = new ConsolidatedIdentifierClass({
            identifiers: [document],
          } as unknown as Record<string, unknown>) as unknown as CenIdentifier;
          (bundle as unknown as Record<string, unknown>)["identifiers"] = [document];
        }
        const supplementId = this.supplementIdentifier(item);
        const ids = [...((bundle as unknown as Record<string, unknown>)["identifiers"] as unknown[]), supplementId];
        (bundle as unknown as Record<string, unknown>)["identifiers"] = ids;
        document = bundle;
      } else {
        document = this.standaloneSupplement(item, document);
        bundle = undefined;
      }
    }
    return document as unknown as Identifier;
  }
}

interface RunItem {
  type: "amendment" | "corrigendum";
  separator: "+" | "/";
  number?: string | undefined;
  year?: string | undefined;
  month?: string | undefined;
}

import { PubidDate as PubidDateRef } from "../../model/component.js";

/** The tree → identifier pipeline, shared with composed flavors (evs):
 * both engines deliver the artifact's declared wire, so the delta reads
 * one shape. */
export function buildCenIdentifier(
  tree: Tree,
  resolveForeign: ForeignResolver,
): Identifier {
  return new CenBuilder(resolveForeign).build(tree);
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeCenCenelecGrammarImplementation(
  parseWire: (body: string) => TreeObject,
  resolveForeign: ForeignResolver,
): FlavorImplementation {
  const builder = new CenBuilder(resolveForeign);
  return {
    parse(input: string): Identifier {
      const cleaned = preprocessCenCenelec(input);
      let tree: Tree;
      try {
        tree = parseWire(cleaned) as Tree;
      } catch (err) {
        // The artifact's rejection surfaces as the parse-failure class
        // the flavor's error contract pins (the grammar lane threw
        // ParseFailed before the substrate drove this lane).
        throw new ParseFailed(
          `cen_cenelec: cannot parse ${JSON.stringify(input)}: ${(err as Error).message}`,
          0,
        );
      }
      return builder.build(tree);
    },
  };
}
