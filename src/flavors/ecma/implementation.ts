//! The ecma semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — TR/MEM carry their own
//! capture and build as the standard class under a printed prefix; the
//! human edition spellings alias the glued " ed<N>" token (pubid#698,
//! ruby Ecma::Parser.normalize_input) as a pre-parse rewrite, a
//! judgment about inputs the artifact does not carry
//! (docs/CODEGEN-SPEC.md section 3). Pure — no `node:*` module, no
//! engine import — so both entries (the node barrel over the wasm
//! artifact runtime, the worker entry over the pure-TS worker engine)
//! run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat bound map of ecma.parg edition 2.

import type { TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseBuilder } from "../../model/builder.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { KIND_CLASSES } from "./model.js";

class EcmaBuilder extends BaseBuilder {
  protected selectClass(data: Record<string, unknown>): IdentifierStatic {
    if (data["tr_number"] !== undefined && data["tr_number"] !== null) {
      return KIND_CLASSES["technical-report"];
    }
    if (data["mem_number"] !== undefined && data["mem_number"] !== null) {
      return KIND_CLASSES["memento"];
    }
    return KIND_CLASSES["standard"];
  }

  protected defaultIdentifierClass(): IdentifierStatic {
    return KIND_CLASSES["standard"];
  }

  protected cast(key: string, value: unknown): unknown {
    if (key === "tr_number" || key === "mem_number") {
      return { number: String(value) };
    }
    return value;
  }
}

/**
 * The human edition spellings that alias the glued " ed<N>" token
 * (pubid#698; ruby Ecma::Parser.normalize_input), in rewrite order.
 * Each rule rewrites INTO the exact canonical face, so the parse (and
 * therefore the render, the URN and the index key) is the one " ed<N>"
 * already produces, and a canonical face passes through
 * byte-identically.
 *
 *   ECMA-262 Edition 5.1   the document cover's own form
 *   ECMA-262 ed. 5.1       dotted, spaced
 *   ECMA-262 ed 5.1        spaced, undotted
 *   ECMA-262 ed.5.1        dotted, unspaced
 *   ECMA 262 5.1           bare trailing edition
 *
 * " ed5.1" (no separator) is the grammar's own face and is left alone;
 * a " vol<N>" number is never rewritten — the bare-trailing rule fires
 * only behind a document number's own digit ("ECMA 262 5.1"), so the
 * space-separator form itself ("ECMA 6") keeps its number and the
 * grammar's ed-then-vol order is untouched.
 */
const EDITION_ALIASES: [RegExp, string][] = [
  // "Edition <N>" starts mid-word, so the replacement carries no space
  // of its own — the space before it is kept as-is.
  [/\bedition[.\s]*(\d+(?:\.\d+)?)\b/gi, "ed$1"],
  // "ed. <N>" / "ed <N>" / "ed.<N>": same mid-word shape. The glued
  // "ed5.1" has no separator after "ed" and cannot match [.\s]+.
  [/\bed[.\s]+(\d+(?:\.\d+)?)\b/g, "ed$1"],
  // Bare trailing edition: fires only when a document number is already
  // present (a digit directly before the space — "ECMA 262 5.1"). A
  // glued "vol2" has no space, and a spaced "vol 2" has no digit before
  // the space, so a volume number is never rewritten.
  [/(\d) (\d+(?:\.\d+)?)$/, "$1 ed$2"],
];

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeEcmaGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new EcmaBuilder();
  return {
    parse(input: string): Identifier {
      const normalized = EDITION_ALIASES.reduce(
        (acc, [pattern, replacement]) => acc.replace(pattern, replacement),
        input,
      );
      let bound: TreeObject;
      try {
        bound = parseWire(normalized);
      } catch (err) {
        if (err instanceof ParseFailed) throw err;
        throw new ParseFailed("ECMA: the artifact rejected the input", 0);
      }
      if (typeof bound !== "object" || Array.isArray(bound)) {
        throw new ParseFailed("ECMA: unexpected parse tree", 0);
      }
      return builder.build(bound as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
