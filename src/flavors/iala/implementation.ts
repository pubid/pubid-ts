//! The iala semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder (class-driven padding, the
//! annex/product-spec/slug dispatch) and the MRN URN parse lane. Pure —
//! no `node:*` module, no engine import — so both entries (the node
//! barrel over the wasm artifact runtime, the worker entry over the
//! pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat map with edition_value / language hoisted
//! out of their composites and the dotted/subpart repeats riding
//! doc_number_dots[] / subpart[] (iala.parg edition 2). The MRN URN
//! parser stays hand-side: no derive.urn is declared, so it is the
//! documented semantic residue (CODEGEN-SPEC.md section 3.5).

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { BaseIdentifier } from "../../model/identifier.js";
import {
  IalaAnnex,
  IalaIdentifier,
  IalaProductSpecification,
  IalaPublication,
  KIND_CLASSES,
  TYPE_SPECS,
  type IalaTypeSpec,
} from "./model.js";

const isObj = (v: Tree): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const s = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  const str = Array.isArray(v) ? v.join("") : String(v);
  return str.length > 0 ? str : undefined;
};

function flatten(data: Tree): TreeObject {
  return Array.isArray(data) ? (Object.assign({}, ...data) as TreeObject) : (data as TreeObject);
}

/** The dotted continuation rides doc_number_dots[] — the array of
 * {dotted_segment} leaves (iala.parg edition 2). */
function dottedSegments(hash: TreeObject): string[] {
  const dots = hash["doc_number_dots"];
  if (!Array.isArray(dots)) return [];
  const segments: string[] = [];
  for (const entry of (dots as unknown[]).flat(10)) {
    const seg = isObj(entry as Tree) ? s((entry as TreeObject)["dotted_segment"]) : s(entry);
    if (seg !== undefined) segments.push(seg);
  }
  return segments;
}

/** The dash subparts ride subpart[] — the array of {subpart_number}
 * leaves. */
function subpartNumbers(hash: TreeObject): string[] {
  const subpart = hash["subpart"];
  if (!Array.isArray(subpart)) return [];
  const numbers: string[] = [];
  for (const entry of (subpart as unknown[]).flat(10)) {
    const num = isObj(entry as Tree) ? s((entry as TreeObject)["subpart_number"]) : s(entry);
    if (num !== undefined) numbers.push(num);
  }
  return numbers;
}

function canonicalBase(base: string, spec: IalaTypeSpec): string {
  return spec.numberWidth !== undefined ? base.padStart(spec.numberWidth, "0") : base;
}

function canonicalDots(segments: string[], spec: IalaTypeSpec): string {
  if (segments.length === 0) return "";
  if (spec.dottedSegmentWidth === undefined) return `.${segments.join(".")}`;
  return `.${segments.map((seg) => (seg === "" ? seg : seg.padStart(spec.dottedSegmentWidth!, "0"))).join(".")}`;
}

function buildNumber(hash: TreeObject, spec: IalaTypeSpec): string | undefined {
  const base = s(hash["doc_number"]);
  if (base === undefined) return undefined;
  const dots = canonicalDots(dottedSegments(hash), spec);
  const subparts = subpartNumbers(hash);
  const subpartStr = subparts.length > 0 ? `-${subparts.join("-")}` : "";
  return `${canonicalBase(base, spec)}${dots}${subpartStr}`;
}

class IalaBuilder {
  build(data: Tree): BaseIdentifier {
    const hash = flatten(data);
    if (hash["annex_marker"] !== undefined) return this.buildAnnex(hash);
    if (hash["s100_number"] !== undefined) return this.buildProductSpec(hash);
    if (hash["slug"] !== undefined) return this.buildPublication(hash);
    return this.buildFlat(hash);
  }

  private buildFlat(hash: TreeObject): BaseIdentifier {
    const typeLetter = s(hash["type_letter"])?.toUpperCase();
    const spec = TYPE_SPECS.get(typeLetter ?? "");
    if (spec === undefined) throw new ParseFailed(`IALA: unknown type letter ${typeLetter}`, 0);
    const klass = KIND_CLASSES.get(spec.letter)!;
    const attrs: Record<string, unknown> = {};
    const number = buildNumber(hash, spec);
    if (number !== undefined) attrs["number"] = number;
    const edition = s(hash["edition_value"]);
    if (edition !== undefined) attrs["edition"] = edition;
    const language = s(hash["language"])?.toUpperCase();
    if (language !== undefined) attrs["language"] = language;
    return new (klass as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
  }

  // The S-100-family product specification: the s100_number capture
  // (the digits after "S-", e.g. "201") is the whole identity; the
  // hyphen and the S are the code face the renderer and the URN
  // generator add. The edition is the S-100 dotted x.y.z, verbatim.
  private buildProductSpec(hash: TreeObject): BaseIdentifier {
    const attrs: Record<string, unknown> = {};
    const number = s(hash["s100_number"]);
    if (number !== undefined) attrs["number"] = number;
    const edition = s(hash["edition_value"]);
    if (edition !== undefined) attrs["edition"] = edition;
    const language = s(hash["language"])?.toUpperCase();
    if (language !== undefined) attrs["language"] = language;
    return new IalaProductSpecification(attrs);
  }

  // The codeless publication: the slug is its whole identity and goes
  // into `number`, verbatim (no padding applies).
  private buildPublication(hash: TreeObject): BaseIdentifier {
    const attrs: Record<string, unknown> = {};
    const number = s(hash["slug"]);
    if (number !== undefined) attrs["number"] = number;
    const edition = s(hash["edition_value"]);
    if (edition !== undefined) attrs["edition"] = edition;
    const language = s(hash["language"])?.toUpperCase();
    if (language !== undefined) attrs["language"] = language;
    return new IalaPublication(attrs);
  }

  // The typed-code base for an annex: number identity only — the
  // edition/language captures the artifact hoists belong to the ANNEX
  // (the annex grammar's base composite carried none of them).
  private buildTypedBase(hash: TreeObject): BaseIdentifier {
    const typeLetter = s(hash["type_letter"])?.toUpperCase();
    const spec = TYPE_SPECS.get(typeLetter ?? "");
    if (spec === undefined) throw new ParseFailed(`IALA: unknown type letter ${typeLetter}`, 0);
    const klass = KIND_CLASSES.get(spec.letter)!;
    const attrs: Record<string, unknown> = {};
    const number = buildNumber(hash, spec);
    if (number !== undefined) attrs["number"] = number;
    return new (klass as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
  }

  // The artifact hoists the annex base composite: every capture inside
  // it is the only occurrence of its name on the annex path, so the
  // builder reads one flat map for plain and annex alike and dispatches
  // on annex_marker (iala.parg edition 2). The S-100 annex carries
  // s100_number; the legacy annex carries the typed-code captures.
  private buildAnnex(hash: TreeObject): BaseIdentifier {
    const s100Number = s(hash["s100_number"]);
    const base = s100Number !== undefined
      ? new IalaProductSpecification({ number: s100Number })
      : this.buildTypedBase(hash);
    const attrs: Record<string, unknown> = {
      base,
      annex_form: s(hash["annex_marker"]),
    };
    const letter = s(hash["annex_letter"]);
    if (letter !== undefined) attrs["letter"] = letter;
    const edition = s(hash["edition_value"]);
    if (edition !== undefined) attrs["edition"] = edition;
    const language = s(hash["language"])?.toUpperCase();
    if (language !== undefined) attrs["language"] = language;
    return new IalaAnnex(attrs);
  }
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeIalaGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new IalaBuilder();
  const parseHuman = (input: string): BaseIdentifier => {
    let tree: Tree;
    try {
      tree = parseWire(input.trim());
    } catch (err) {
      // The artifact's rejection surfaces as the parse-failure class
      // the flavor's error contract pins (the grammar lane threw
      // ParseFailed before the substrate drove this lane).
      throw new ParseFailed(
        `IALA: cannot parse ${JSON.stringify(input)}: ${(err as Error).message}`,
        0,
      );
    }
    if (typeof tree !== "object" || tree === null) {
      throw new ParseFailed("IALA: unexpected parse tree", 0);
    }
    return builder.build(tree);
  };

  const URN_PREFIX = "urn:mrn:iala:pub:";

  /**
   * Parses an MRN URN by reconstructing the human form and re-parsing
   * (lib/pubid/iala/urn_parser.rb). The edition marker is
   * case-insensitive with an optional dot ("Ed1.0" / "ed.1.0"), and
   * the annex casing mirrors the generator: bare "annex" → "Annex",
   * lettered "annex-a" → "ANNEX A".
   */
  const parseUrn = (urn: string): BaseIdentifier => {
    if (!urn.toLowerCase().startsWith(URN_PREFIX)) {
      throw new ParseFailed(`Invalid IALA URN: ${JSON.stringify(urn)}`, 0);
    }
    const parts = urn.slice(URN_PREFIX.length).split(":");
    const code = parts[0] ?? "";
    let edition: string | undefined;
    let language: string | undefined;
    let annexForm: string | undefined;
    let annexLetter: string | undefined;
    for (const seg of parts.slice(1)) {
      // The letter carries the sub-numbered S-100 annex letters
      // ("annex-b2"); the generator emits "annex" (bare) for the
      // Annex-without-letter form and "annex-X" for the uppercase
      // ANNEX form — mirror it so the round-trip is exact.
      const annexMatch = /^annex(-([a-z]\d?))?$/i.exec(seg);
      if (annexMatch !== null) {
        annexLetter = annexMatch[2]?.toUpperCase();
        annexForm = annexLetter !== undefined ? "ANNEX" : "Annex";
      } else if (/^ed\.?/i.test(seg)) {
        edition = seg.replace(/^ed\.?/i, "");
      } else if (/^[a-z]$/i.test(seg)) {
        language = seg.toUpperCase();
      }
    }
    let text = `IALA ${code.toUpperCase()}`;
    if (annexForm !== undefined) text += ` ${annexForm}`;
    if (annexLetter !== undefined) text += ` ${annexLetter}`;
    if (edition !== undefined) text += ` Ed ${edition}`;
    if (language !== undefined) text += ` (${language})`;
    return parseHuman(text);
  };

  return {
    parse(input: string): Identifier {
      const identifier = input.toLowerCase().startsWith(URN_PREFIX) ? parseUrn(input) : parseHuman(input);
      return identifier as unknown as Identifier;
    },
  };
}
