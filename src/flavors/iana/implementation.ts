//! The iana semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the artifact's registry
//! capture builds as the model's `number` (the wire rename the model
//! mapping carries). Pure — no `node:*` module, no engine import — so
//! both entries (the node barrel over the wasm artifact runtime, the
//! worker entry over the pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat bound map of iana.parg edition 2.

import type { TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseBuilder } from "../../model/builder.js";
import { IanaIdentifier } from "./model.js";

class IanaBuilder extends BaseBuilder {
  protected defaultIdentifierClass() {
    return IanaIdentifier as unknown as import("../../model/identifier.js").IdentifierStatic;
  }

  protected cast(key: string, value: unknown): unknown {
    if (key === "registry") return { number: String(value) };
    return value;
  }
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeIanaGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new IanaBuilder();
  return {
    parse(input: string): Identifier {
      let bound: TreeObject;
      try {
        bound = parseWire(input);
      } catch (err) {
        if (err instanceof ParseFailed) throw err;
        throw new ParseFailed("IANA: the artifact rejected the input", 0);
      }
      if (typeof bound !== "object" || Array.isArray(bound)) {
        throw new ParseFailed("IANA: unexpected parse tree", 0);
      }
      return builder.build(bound as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
