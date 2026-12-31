//! The api semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — type dispatch plus the
//! shared base-builder assignment loop (chapter routes into `number`;
//! :type is dispatch-only and dropped) and the MPMP pre-parse
//! normalization. Pure — no `node:*` module, no engine import — so both
//! entries (the node barrel over the wasm artifact runtime, the worker
//! entry over the pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — a FLAT bound map (the combined form's first/second
//! wrappers are dropped in the artifact; the second side's fields ride
//! the second_* names, api.parg edition 2).

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { TypelessStandardClass, TYPE_CLASS_MAP } from "./model.js";
import type { IdentifierStatic } from "../../model/identifier.js";

const isObj = (v: unknown): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const strv = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  if (Array.isArray(v)) {
    if (v.length === 0) return undefined;
    const joined = v.flat(10).map(String).join("");
    return joined.length > 0 ? joined : undefined;
  }
  const s = String(v).trim();
  return s.length > 0 ? s : undefined;
};

type Ctor = new (attrs?: Record<string, unknown>) => Identifier;

function castValue(key: string, value: unknown): string | undefined {
  if (key === "reaffirmation") {
    return isObj(value) ? strv((value as Record<string, unknown>)["year"]) : strv(value);
  }
  return strv(value);
}

function assignAttributes(identifier: Identifier, data: Record<string, unknown>): void {
  const self = identifier as unknown as Record<string, unknown>;
  const known = new Set([
    "publisher", "number", "part", "subpart", "year", "reaffirmation",
    "section", "subsection", "addendum", "errata",
  ]);
  for (const [key, value] of Object.entries(data)) {
    if (key === "type") continue;
    if (key === "chapter") {
      const chapter = strv(value);
      if (chapter !== undefined) self["number"] = chapter;
      continue;
    }
    // :part_number / :second_part_number are parse-tree keys the gem's
    // base builder silently drops (not attributes) — matched 1:1.
    if (!known.has(key)) continue;
    const realized = castValue(key, value);
    if (realized !== undefined) self[key] = realized;
  }
}

// The artifact's bound map is already the parse-order fold (the second
// side's fields ride the second_* names), so the hand grammar's
// first/second merge is gone; what remains is the gem's combined-form
// law: the second side's number/part/year overwrite the first's, and
// select_class saw no top-level :type, so a combined form always built
// the typeless class. Reproduce both.
const SECOND_KEYS = ["second_number", "second_part", "second_year", "second_type"];
const SECOND_OVERWRITES: Record<string, string> = {
  second_number: "number",
  second_part: "part",
  second_year: "year",
};

function unflattenCombined(data: Record<string, unknown>): Record<string, unknown> {
  if (!SECOND_KEYS.some((k) => k in data)) return data;
  const out = { ...data };
  delete out["type"];
  for (const [source, target] of Object.entries(SECOND_OVERWRITES)) {
    if (source in out) out[target] = out[source];
  }
  return out;
}

export function buildApiIdentifier(bound: TreeObject): Identifier {
  const unflattened = unflattenCombined(bound as Record<string, unknown>);
  // The type token selects the class in either face the catalogue prints it
  // ("API STD 650", "API Std 650"): the flavor's builder owns the class, so
  // the two spellings of one type are one document (the gem upcases the token
  // before the lookup, pubid#937).
  const typeStr = strv(unflattened["type"])?.toUpperCase();
  const klass = (typeStr !== undefined ? TYPE_CLASS_MAP[typeStr] : undefined)
    ?? TypelessStandardClass;
  const identifier = new (klass as unknown as Ctor)();
  assignAttributes(identifier, unflattened);
  return identifier;
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. The MPMP
 * normalization runs before the lane (the artifact parses the corrected
 * spelling, api.parg header). */
export function makeApiGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildApiIdentifier(parseWire(preprocessApi(input)));
    },
  };
}

/** Parser#parse normalization: the MPMP typo, and the catalogue's year-less
 * trailing colon (`API STD 6AV1:`, relaton-data-bsi#2 / pubid-grammar#226),
 * a curated exact-id exception. */
const NO_YEAR_COLON_EXCEPTION: Record<string, string> = {
  "API STD 6AV1:": "API STD 6AV1",
};

export function preprocessApi(input: string): string {
  const normalized = input.replaceAll("API MPMP", "API MPMS");
  return NO_YEAR_COLON_EXCEPTION[normalized] ?? normalized;
}
