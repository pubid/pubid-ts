//! The plateau semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder. The grammar's declared wire
//! binds type/number/annex/edition/volume — and, on the Annex
//! supplement branch, the raw `base` subtree with its annex_letter;
//! the builder rejects that branch (Annex supplements crash on
//! construction in Ruby — pubid#407 parity), dispatches the kind on
//! `type`, coerces the INTEGER number/annex, drops the edition and the
//! volume for a Technical Report (the shared handbook rule matches TR
//! text; Ruby builder parity) and normalizes the ASCII "+" in the
//! volume label to the full-width "＋" (MLIT prints full-width). Pure —
//! no `node:*` module, no engine import — so both entries (the node
//! barrel over the wasm artifact runtime, the worker entry over the
//! pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat bound map of plateau.parg edition 2.

import type { TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseIdentifier } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { BaseBuilder } from "../../model/builder.js";
import { KIND_CLASSES, type PlateauKind } from "./model.js";

class PlateauBuilder extends BaseBuilder {
  protected defaultIdentifierClass(): IdentifierStatic {
    return KIND_CLASSES["handbook"];
  }

  build(data: Record<string, unknown> | Record<string, unknown>[]): BaseIdentifier {
    const flat: Record<string, unknown> = Array.isArray(data)
      ? Object.assign({}, ...data)
      : { ...data };
    if (flat["base"] !== undefined) {
      throw new ParseFailed("PLATEAU: Annex supplements are unsupported upstream", 0);
    }
    const kind: PlateauKind = String(flat["type"]) === "Handbook" ? "handbook" : "technical-report";
    const attrs: Record<string, unknown> = { number: Number(flat["number"]) };
    if (flat["annex"] !== undefined && flat["annex"] !== null) {
      attrs["annex"] = Number(flat["annex"]);
    }
    // A legacy Latin TR edition is captured by the shared handbook
    // rule and dropped for Technical Report (Ruby builder parity).
    if (flat["edition"] !== undefined && flat["edition"] !== null && kind === "handbook") {
      attrs["edition"] = String(flat["edition"]);
    }
    // The grammar reads a volume label only after an edition, on the
    // Handbook; the builder normalizes the ASCII "+" to the
    // full-width "＋" (MLIT prints full-width).
    if (flat["volume"] !== undefined && flat["volume"] !== null && kind === "handbook") {
      attrs["volume"] = String(flat["volume"]).replaceAll("+", "＋");
    }
    return new (KIND_CLASSES[kind] as new (attrs?: Record<string, unknown>) => BaseIdentifier)(
      attrs,
    );
  }
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makePlateauGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new PlateauBuilder();
  return {
    parse(input: string): Identifier {
      let bound: TreeObject;
      try {
        bound = parseWire(input);
      } catch (err) {
        if (err instanceof ParseFailed) throw err;
        throw new ParseFailed("PLATEAU: the artifact rejected the input", 0);
      }
      if (typeof bound !== "object" || bound === null || Array.isArray(bound)) {
        throw new ParseFailed("PLATEAU: unexpected parse tree", 0);
      }
      return builder.build(bound as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
