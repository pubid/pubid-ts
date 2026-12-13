//! The idf semantic delta over the generated substrate
//! (pubid/pubid-grammar#162): the builder — stage lookup, number/part
//! split, language mapping, supplement wrapping. Pure — no `node:*`
//! module, no engine import — so both entries (the node barrel over the
//! wasm artifact runtime, the worker entry over the pure-TS worker
//! engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the supplement's base flattened to base_-prefixed
//! captures (base_number_with_part / base_date / base_stage_iteration /
//! base_type_with_stage) where the retired hand grammar.ts nested it
//! under a `base` object.

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import {
  AmendmentClass,
  CorrigendumClass,
  IDF_TYPE_CLASSES,
  IdfAllPartsIdentifier,
  IdfIdentifier,
  IdfTypedStageComponent,
  InternationalStandardClass,
  locateStage,
} from "./model.js";
import { Language, PubidDate } from "../../model/component.js";

const str = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  const s = String(v);
  return s.length > 0 ? s : undefined;
};

const LANG_CHAR_MAP: Record<string, string> = {
  R: "ru", F: "fr", E: "en", A: "ar", S: "es", D: "de",
};

type IdfCtor = new (attrs?: Record<string, unknown>) => IdfIdentifier;

/** The base view of a supplement row: the artifact flattens the wrapped
 * identifier's captures under base_ prefixes; the builder reads the
 * same shape either way. */
function baseView(d: TreeObject): TreeObject {
  return {
    publisher: d["publisher"],
    number_with_part: d["base_number_with_part"],
    date: d["base_date"],
    stage_iteration: d["base_stage_iteration"],
    type_with_stage: d["base_type_with_stage"],
  };
}

function buildIdentifier(tree: Tree): Identifier {
  const d = Array.isArray(tree) ? (Object.assign({}, ...tree) as TreeObject) : (tree as TreeObject);
  const allParts = d["all_parts"] !== undefined;
  const identifier = buildFrom(d) as unknown as IdfIdentifier;
  // "(all parts)" names every part of the document, so it wraps the built
  // identifier — the Ruby AllPartsWrap seam (pubid#827).
  if (allParts) {
    return new IdfAllPartsIdentifier({ identifiers: [identifier] }) as unknown as Identifier;
  }
  return identifier;
}

function buildFrom(d: TreeObject): IdfIdentifier {
  if (d["base_number_with_part"] !== undefined || d["base_type_with_stage"] !== undefined) {
    const base = buildFrom(baseView(d));
    const attrs = assignAttributes(d);
    const typedStage = locateStage(str(d["type_with_stage"]) ?? "AMD");
    const isCor = typedStage?.type_code === "cor";
    const klass = (isCor ? CorrigendumClass : AmendmentClass) as unknown as IdfCtor;
    // The supplement's wire "year" is its DATE flattened by the shared
    // scalar flattener; the stage iteration rides as its own capture.
    const stageIteration = str(d["stage_iteration"]);
    return new klass({
      ...attrs,
      ...(stageIteration !== undefined ? { stage_iteration: stageIteration } : {}),
      base,
      typedStage: typedStage === undefined ? undefined : new IdfTypedStageComponent(typedStage),
    });
  }

  const rawStage = str(d["type_with_stage"]);
  const stageIteration = str(d["stage_iteration"]);
  // The stage abbr may carry a trailing iteration digit in the capture.
  let stageAbbr = rawStage;
  let iteration = stageIteration;
  if (rawStage !== undefined && iteration === undefined && /\d$/.test(rawStage) && !/\b(RM|FDIS|DIS|COR|AMD)\b/.test(rawStage)) {
    const m = /(\d+)$/.exec(rawStage);
    if (m !== null) {
      stageAbbr = rawStage.slice(0, -(m[1] ?? "").length);
      iteration = m[1];
    }
  }
  const typedStage = locateStage(stageAbbr ?? "");
  const typeCode = typedStage?.type_code ?? "is";
  const klass = (IDF_TYPE_CLASSES[typeCode] ?? InternationalStandardClass) as unknown as IdfCtor;

  const attrs = assignAttributes(d);
  return new klass({
    ...attrs,
    ...(iteration !== undefined ? { stage_iteration: iteration } : {}),
    ...(typedStage !== undefined ? { typedStage: new IdfTypedStageComponent(typedStage) } : {}),
  });
}

function assignAttributes(d: TreeObject): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};

  if (d["number_with_part"] !== undefined) {
    const value = String(
      Array.isArray(d["number_with_part"])
        ? (d["number_with_part"] as unknown[]).join("")
        : d["number_with_part"],
    );
    const parts = value.split("-");
    attrs["number"] = parts.shift();
    const part = parts.shift();
    if (part !== undefined && part !== "") attrs["part"] = part;
    if (parts.length > 0) attrs["subpart"] = parts.join("-");
  }

  if (d["date"] !== undefined) {
    const value = String(
      Array.isArray(d["date"]) ? (d["date"] as unknown[]).join("") : d["date"],
    );
    if (/^\d{4}(-\d{2})?$/.test(value)) {
      const [year, month] = value.split("-");
      attrs["date"] = new PubidDate(month !== undefined ? { year, month } : { year });
    }
  }

  if (d["languages"] !== undefined) {
    const raw = String(d["languages"]).replaceAll("/", ",");
    attrs["languages"] = raw
      .split(",")
      .map((lang) => lang.trim())
      .filter((lang) => lang !== "")
      .map((lang) => new Language({ code: LANG_CHAR_MAP[lang] ?? lang }));
  }

  return attrs;
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeIdfGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      let tree: Tree;
      try {
        tree = parseWire(input) as Tree;
      } catch (err) {
        // The artifact's rejection surfaces as the parse-failure class
        // the flavor's error contract pins (the grammar lane threw
        // ParseFailed before the substrate drove this lane).
        throw new ParseFailed(
          `idf: cannot parse ${JSON.stringify(input)}: ${(err as Error).message}`,
          0,
        );
      }
      return buildIdentifier(tree);
    },
  };
}
