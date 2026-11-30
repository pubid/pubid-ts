//! The xsf semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the artifact's wire carries
//! `number` (the XEP number or the named README/xxxx document)
//! verbatim and the gem's builder assigns it unchanged. Pure — no
//! `node:*` module, no engine import — so both entries (the node barrel
//! over the wasm artifact runtime, the worker entry over the pure-TS
//! worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the single `number` capture of xsf.parg.

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { BaseBuilder } from "../../model/builder.js";
import { XsfIdentifier } from "./model.js";

class XsfBuilder extends BaseBuilder {
  protected defaultIdentifierClass() {
    return XsfIdentifier as unknown as IdentifierStatic;
  }
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeXsfGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new XsfBuilder();
  return {
    parse(input: string): Identifier {
      const tree = parseWire(input);
      if (typeof tree !== "object" || tree === null || Array.isArray(tree)) {
        throw new Error("XSF: unexpected parse tree");
      }
      return builder.build(tree as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
