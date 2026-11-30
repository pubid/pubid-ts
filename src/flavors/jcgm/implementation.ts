//! The jcgm semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder and the URN parser. The
//! artifact's wire is the FLAT bound map of jcgm.parg edition 2 — the
//! amendment/corrigendum base wrapper capture dropped (the base keeps
//! the canonical number/date captures on the same map and the
//! supplement layer captures ride as supp_number/supp_date, mirroring
//! the iec supp_* position-scoped convention). The delta rebuilds the
//! nested base the model carries from those flat captures. Pure — no
//! `node:*` module, no engine import — so both entries (the node barrel
//! over the wasm artifact runtime, the worker entry over the pure-TS
//! worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker).

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseIdentifier, type IdentifierStatic } from "../../model/identifier.js";
import { BaseBuilder } from "../../model/builder.js";
import { PubidDate, Language } from "../../model/component.js";
import { KIND_CLASSES, type JcgmKind } from "./model.js";

function isObj(v: unknown): v is TreeObject {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function parseLanguages(value: Tree): Language[] {
  const raw = String(value);
  return raw.split("/").map((code) => {
    const original = code.trim();
    const mapped = Language.CHAR_MAP[original] ?? original.toLowerCase();
    return new Language({ code: mapped, originalCode: original });
  });
}

function buildDate(value: Tree): PubidDate | undefined {
  if (value === undefined || value === null) return undefined;
  const dateStr = String(value);
  const parts = dateStr.split("-");
  return new PubidDate({ year: parts[0], month: parts[1], day: parts[2] });
}

/** The base fields the flat map carries at the top level: the
 * amendment/corrigendum's own number/date ride the supp_* captures, so
 * the base reads the canonical captures (jcgm.parg edition 2). */
function baseFields(data: Record<string, unknown>): Record<string, unknown> {
  const base: Record<string, unknown> = {};
  if (data["publisher"] !== undefined) base["publisher"] = data["publisher"];
  if (data["gum_number"] !== undefined) base["gum_number"] = data["gum_number"];
  else if (data["number"] !== undefined) base["number"] = data["number"];
  if (data["date"] !== undefined) base["date"] = data["date"];
  if (data["languages"] !== undefined) base["languages"] = data["languages"];
  return base;
}

class JcgmBuilder extends BaseBuilder {
  protected defaultIdentifierClass() {
    return KIND_CLASSES["guide"];
  }

  protected selectClass(data: Record<string, unknown>): IdentifierStatic {
    const typeWithStage = data["type_with_stage"] === undefined || data["type_with_stage"] === null
      ? undefined
      : String(data["type_with_stage"]);
    if (typeWithStage === "Meeting") return KIND_CLASSES["meeting"];
    if (typeWithStage === "Amd") return KIND_CLASSES["amendment"];
    if (typeWithStage === "Cor" || typeWithStage === "Corrigendum") {
      return KIND_CLASSES["corrigendum"];
    }
    if (data["gum_number"] !== undefined) return KIND_CLASSES["gum-guide"];
    return KIND_CLASSES["guide"];
  }

  build(data: Record<string, unknown> | Record<string, unknown>[]): BaseIdentifier {
    const flat = Array.isArray(data) ? Object.assign({}, ...data) : data;
    const klass = this.selectClass(flat);
    const attrs: Record<string, unknown> = {};

    if (flat["type_with_stage"] === "Amd" || flat["type_with_stage"] === "Cor" ||
      flat["type_with_stage"] === "Corrigendum") {
      // The supplement's base: the flat map's canonical captures
      // (number/date/languages), rebuilt as the nested identifier.
      attrs["base"] = this.build(baseFields(flat));
      if (flat["supp_number"] !== undefined) attrs["number"] = String(flat["supp_number"]);
      if (flat["supp_date"] !== undefined) {
        const date = buildDate(flat["supp_date"] as Tree);
        if (date) attrs["date"] = date;
      }
    } else {
      if (flat["gum_number"] !== undefined) attrs["number"] = String(flat["gum_number"]);
      else if (flat["number"] !== undefined) attrs["number"] = String(flat["number"]);
      if (flat["date"] !== undefined) {
        const date = buildDate(flat["date"] as Tree);
        if (date) attrs["date"] = date;
      }
      if (flat["languages"] !== undefined) attrs["languages"] = parseLanguages(flat["languages"] as Tree);
    }

    return new (klass as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
  }
}

// lib/pubid/jcgm/urn_parser.rb build_document: Guide vs GumGuide by the
// "gum." number prefix; the year and language segments are matched by
// pattern, not position.
function buildUrnDocument(parts: string[]): BaseIdentifier {
  const number = parts[0];
  if (number === undefined || number === "") {
    throw new Error("JCGM URN has no document number");
  }
  const gum = number.startsWith("gum.");
  const rest = parts.slice(1);
  const year = rest.find((seg) => /^(19|20)\d{2}$/.test(seg));
  const langSegment = rest.find((seg) => /^[a-z]{2}(,[a-z]{2})*$/.test(seg));
  const langLetters: Record<string, string> = {
    ru: "R", fr: "F", en: "E", ar: "A", es: "S", de: "D",
  };
  const languages = langSegment
    ? langSegment.split(",").map((code) => new Language({ code, originalCode: langLetters[code] ?? code }))
    : [];
  const cls = gum ? KIND_CLASSES["gum-guide"] : KIND_CLASSES.guide;
  const cleanNumber = gum ? number.slice("gum.".length) : number;
  return new cls({
    number: cleanNumber,
    date: year ? new PubidDate({ year }) : undefined,
    languages,
  }) as unknown as BaseIdentifier;
}

// nil for an absent year; a component for a well-formed 19xx/20xx year;
// anything else rejects (no re-parse validates it any more).
function urnDate(segment: string | undefined): PubidDate | undefined {
  if (segment === undefined || segment === "") return undefined;
  if (!/^(19|20)\d{2}$/.test(segment)) {
    throw new Error(`Invalid year in JCGM URN: ${JSON.stringify(segment)}`);
  }
  return new PubidDate({ year: segment });
}

// "011" reads back as "11" (Identifiers::Meeting.ordinal normalization).
function toMeetingNumber(segment: string | undefined): string {
  return String(Number(segment));
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeJcgmGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new JcgmBuilder();
  return {
    // Inverse of JcgmUrnGenerator (lib/pubid/jcgm/urn_parser.rb): rebuild
    // identifiers DIRECTLY from the URN segments — re-parsing through the
    // grammar flattened segments and lost languages/supplements.
    parseUrn(urn: string): Identifier {
      const parts = urn.replace(/^urn:jcgm:/, "").split(":");
      if (parts[0] === "meeting") {
        const number = toMeetingNumber(parts[1]);
        const date = urnDate(parts[2]);
        return new (KIND_CLASSES.meeting)({ number, date }) as unknown as Identifier;
      }
      const markerAt = parts.findIndex((seg) => seg === "corrigendum" || seg === "amendment");
      if (markerAt === -1) {
        return buildUrnDocument(parts) as unknown as Identifier;
      }
      const kind = (parts[markerAt] === "amendment" ? "amendment" : "corrigendum") as JcgmKind;
      const base = buildUrnDocument(parts.slice(0, markerAt));
      const tail = parts.slice(markerAt + 1);
      const number = tail[0] === undefined || tail[0] === "" ? undefined : tail[0];
      const date = urnDate(tail[1]);
      return new (KIND_CLASSES[kind])({ base, number, date }) as unknown as Identifier;
    },

    parse(input: string): Identifier {
      let tree: TreeObject;
      try {
        tree = parseWire(input);
      } catch (err) {
        if (err instanceof ParseFailed) throw err;
        throw new ParseFailed("JCGM: the artifact rejected the input", 0);
      }
      return builder.build(tree as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
