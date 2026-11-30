//! The ogc semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the revision normalizes to
//! lower case and an empty trim drops (the corpus's trailing-space
//! faces). Pure — no `node:*` module, no engine import — so both
//! entries (the node barrel over the wasm artifact runtime, the worker
//! entry over the pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat bound map of ogc.parg edition 2.

import type { TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseBuilder } from "../../model/builder.js";
import { OgcIdentifier } from "./model.js";

class OgcBuilder extends BaseBuilder {
  protected defaultIdentifierClass() {
    return OgcIdentifier as unknown as import("../../model/identifier.js").IdentifierStatic;
  }

  protected cast(key: string, value: unknown): unknown {
    if (key === "revision") {
      const normalized = String(value).trim().toLowerCase();
      return normalized === "" ? null : { revision: normalized };
    }
    return value;
  }
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeOgcGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new OgcBuilder();
  return {
    parse(input: string): Identifier {
      let bound: TreeObject;
      try {
        bound = parseWire(input);
      } catch (err) {
        if (err instanceof ParseFailed) throw err;
        throw new ParseFailed("OGC: the artifact rejected the input", 0);
      }
      if (typeof bound !== "object" || Array.isArray(bound)) {
        throw new ParseFailed("OGC: unexpected parse tree", 0);
      }
      return builder.build(bound as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
