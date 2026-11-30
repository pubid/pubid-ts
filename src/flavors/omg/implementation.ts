//! The omg semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the default class only, the
//! artifact's wire carries acronym/version/part verbatim and the gem's
//! builder assigns them unchanged. Pure — no `node:*` module, no engine
//! import — so both entries (the node barrel over the wasm artifact
//! runtime, the worker entry over the pure-TS worker engine) run the
//! same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — a flat bound map (omg.parg edition 2).

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { BaseBuilder } from "../../model/builder.js";
import { OmgIdentifier } from "./model.js";

class OmgBuilder extends BaseBuilder {
  protected defaultIdentifierClass() {
    return OmgIdentifier as unknown as IdentifierStatic;
  }
}

export function buildOmgIdentifier(bound: TreeObject): Identifier {
  const builder = new OmgBuilder();
  return builder.build(bound as Record<string, unknown>) as unknown as Identifier;
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeOmgGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildOmgIdentifier(parseWire(input));
    },
  };
}
