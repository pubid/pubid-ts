//! The easc semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the series/variant words
//! normalize to the Latin canonical, everything else rides the bound
//! map verbatim. Pure — no `node:*` module, no engine import — so both
//! entries (the node barrel over the wasm artifact runtime, the worker
//! entry over the pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat bound map of easc.parg edition 2.

import type { TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseBuilder } from "../../model/builder.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { SERIES_CLASSES, type EascSeries } from "./model.js";

class EascBuilder extends BaseBuilder {
  protected selectClass(data: Record<string, unknown>): IdentifierStatic {
    const raw = String(data["series"]).toUpperCase();
    if (raw !== "ПМГ" && raw !== "PMG" && raw !== "РМГ" && raw !== "RMG") {
      throw new ParseFailed(`EASC: unknown series ${raw}`, 0);
    }
    return SERIES_CLASSES[raw === "ПМГ" || raw === "PMG" ? "PMG" : "RMG"];
  }

  protected defaultIdentifierClass(): IdentifierStatic {
    return SERIES_CLASSES["PMG"];
  }

  protected cast(key: string, value: unknown): unknown {
    if (key === "series") {
      const raw = String(value).toUpperCase();
      return { series: raw === "ПМГ" || raw === "PMG" ? "PMG" : "RMG" };
    }
    if (key === "variant") return { variant: "V" };
    return value;
  }
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeEascGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new EascBuilder();
  return {
    parse(input: string): Identifier {
      let bound: TreeObject;
      try {
        bound = parseWire(input);
      } catch (err) {
        if (err instanceof ParseFailed) throw err;
        throw new ParseFailed("EASC: the artifact rejected the input", 0);
      }
      if (typeof bound !== "object" || Array.isArray(bound)) {
        throw new ParseFailed("EASC: unexpected parse tree", 0);
      }
      return builder.build(bound as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
