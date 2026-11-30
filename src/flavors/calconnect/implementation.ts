//! The calconnect semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the flat year/month/day
//! trio folds into the shared PubidDate exactly as the Ruby flavor's
//! `map "year", with: {to: :year_to_kv}` trio does, and a date-less
//! reference carries no date attribute. Pure — no `node:*` module, no
//! engine import — so both entries (the node barrel over the wasm
//! artifact runtime, the worker entry over the pure-TS worker engine)
//! run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat bound map of calconnect.parg edition 2.

import type { TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseBuilder } from "../../model/builder.js";
import { BaseIdentifier } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { PubidDate } from "../../model/component.js";
import { CalconnectIdentifier } from "./model.js";

class CalconnectBuilder extends BaseBuilder {
  protected defaultIdentifierClass(): IdentifierStatic {
    return CalconnectIdentifier as unknown as IdentifierStatic;
  }

  protected cast(key: string, value: unknown): unknown {
    // The date needs year+month+day combined; assembled in build().
    if (key === "year" || key === "month" || key === "day") return null;
    return value;
  }

  build(data: Record<string, unknown> | Record<string, unknown>[]): BaseIdentifier {
    const flat = Array.isArray(data) ? Object.assign({}, ...data) : data;
    const attrs: Record<string, unknown> = {};
    if (flat["series"] !== undefined && flat["series"] !== null) attrs["series"] = String(flat["series"]);
    if (flat["number"] === undefined || flat["number"] === null) {
      throw new ParseFailed("CalConnect: no number", 0);
    }
    attrs["number"] = String(flat["number"]);
    if (flat["year"] !== undefined && flat["year"] !== null) {
      attrs["date"] = new PubidDate({
        year: String(flat["year"]),
        month: flat["month"] === undefined || flat["month"] === null ? undefined : String(flat["month"]),
        day: flat["day"] === undefined || flat["day"] === null ? undefined : String(flat["day"]),
      });
    }
    return new CalconnectIdentifier(attrs);
  }
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeCalconnectGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new CalconnectBuilder();
  return {
    parse(input: string): Identifier {
      let bound: TreeObject;
      try {
        bound = parseWire(input);
      } catch (err) {
        if (err instanceof ParseFailed) throw err;
        throw new ParseFailed("CalConnect: the artifact rejected the input", 0);
      }
      if (typeof bound !== "object" || bound === null || Array.isArray(bound)) {
        throw new ParseFailed("CalConnect: unexpected parse tree", 0);
      }
      return builder.build(bound as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
