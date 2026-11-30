//! The gb semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the publisher code carries
//! the inline /T|/Z mandate (split here, the artifact binds the code
//! verbatim), the dash year flattens to a PubidDate, and the "(all
//! parts)" mark wraps the document. The mark rides the input suffix: the
//! artifact grammar accepts the text but binds no marker for it (a
//! judgment about inputs, docs/CODEGEN-SPEC.md section 3) — the exact
//! " (all parts)" face the hand grammar matched, detected before the
//! parse and wrapped after it. Pure — no `node:*` module, no engine
//! import — so both entries (the node barrel over the wasm artifact
//! runtime, the worker entry over the pure-TS worker engine) run the
//! same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat bound map of gb.parg edition 2.

import type { TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseBuilder } from "../../model/builder.js";
import { BaseIdentifier } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { PubidDate, Publisher } from "../../model/component.js";
import { GbAllPartsIdentifier, GbIdentifier } from "./model.js";

class GbBuilder extends BaseBuilder {
  protected defaultIdentifierClass() {
    return GbIdentifier as unknown as IdentifierStatic;
  }

  build(tree: Record<string, unknown>): BaseIdentifier {
    const id = super.build(tree);
    if (tree["all_parts"] === undefined) return id;
    // "(all parts)" wraps the document it parsed (the legacy marker the
    // hand grammar bound; the substrate lane injects it, see the peel
    // in makeGbGrammarImplementation).
    return new GbAllPartsIdentifier({
      identifiers: [id as GbIdentifier],
    }) as unknown as BaseIdentifier;
  }

  protected cast(key: string, value: unknown): unknown {
    if (key === "publisher_code") {
      // Split an inline /T or /Z mandate out of the code.
      const code = String(value);
      const m = /^(.*?)\/(T|Z)$/.exec(code);
      return m
        ? { publisher: new Publisher({ body: m[1] }), mandate: m[2] }
        : { publisher: new Publisher({ body: code }) };
    }
    if (key === "year") {
      return value === undefined || value === null ? null : { date: new PubidDate({ year: String(value) }) };
    }
    if (key === "all_parts") {
      // Presence marker only: the wrapper carries the members.
      return value;
    }
    return value;
  }
}

/** The exact suffix face the hand grammar's all_parts_flag matched
 * (one ASCII space, then the parenthesized text), at the input end. */
const ALL_PARTS_SUFFIX = / \(all parts\)$/;

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeGbGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new GbBuilder();
  return {
    parse(input: string): Identifier {
      // The artifact grammar accepts the "(all parts)" tail without
      // binding it; the peel carries the mark through the build.
      const marked = ALL_PARTS_SUFFIX.test(input);
      let bound: TreeObject;
      try {
        bound = parseWire(input);
      } catch (err) {
        if (err instanceof ParseFailed) throw err;
        throw new ParseFailed("GB: the artifact rejected the input", 0);
      }
      if (typeof bound !== "object" || Array.isArray(bound)) {
        throw new ParseFailed("GB: unexpected parse tree", 0);
      }
      const data = { ...(bound as Record<string, unknown>) };
      if (marked) data["all_parts"] = true;
      return builder.build(data) as unknown as Identifier;
    },
  };
}
