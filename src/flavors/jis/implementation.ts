//! The jis semantic delta over the generated substrate
//! (pubid/pubid-grammar#164): the builder dispatch — the supplement
//! layers dispatch on their flat type captures and read the top level
//! (the artifact's declared wire carries no wrapper keys). Pure — no
//! `node:*` module, no engine import — so both entries (the node barrel
//! over the wasm artifact runtime, the worker entry over the pure-TS
//! worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire shape.

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseIdentifier } from "../../model/identifier.js";
import {
  extractParts,
  isObj,
  JisIdentifier,
  KIND_CLASSES,
  WES_CLASSES,
  type JisKind,
  type WesKind,
} from "./model.js";

class JisBuilder {
  build(data: Tree): BaseIdentifier {
    const tree = (Array.isArray(data) ? Object.assign({}, ...data) : data) as TreeObject;
    const identifier = this.dispatch(tree);
    // The SYMBOL clause attaches to the outermost identifier.
    if (tree["symbol_present"] !== undefined) {
      (identifier as unknown as Record<string, unknown>)["symbol"] =
        tree["symbol_value"] === undefined || tree["symbol_value"] === null
          ? ""
          : String(tree["symbol_value"]);
    }
    return identifier;
  }

  private dispatch(tree: TreeObject): BaseIdentifier {
    // The artifact's supplement layers bind FLAT: the layer dispatches
    // on its type capture, and the layer's fields read the top level.
    if (tree["amd_type"] !== undefined) return this.buildSupplement(tree, "amendment", "amd");
    if (tree["corr_type"] !== undefined) return this.buildSupplement(tree, "corrigendum", "corr");
    if (tree["expl_type"] !== undefined) return this.buildExplanation(tree);
    return this.buildSingle(tree);
  }

  private buildSingle(tree: TreeObject): BaseIdentifier {
    if (tree["wes"] !== undefined) return this.buildWes(tree);
    const type = tree["type"] === undefined || tree["type"] === null ? undefined : String(tree["type"]);
    const kind: JisKind =
      type === "TR" ? "technical-report" : type === "TS" ? "technical-specification" : "japanese-industrial-standard";
    const attrs: Record<string, unknown> = {
      series: String(tree["series"]),
      number: String(tree["number"]),
      parts: extractParts(tree["parts"]),
    };
    if (tree["year"] !== undefined && tree["year"] !== null) attrs["year"] = Number(tree["year"]);
    if (tree["language"] !== undefined && tree["language"] !== null) attrs["language"] = String(tree["language"]);
    if (tree["all_parts"] !== undefined) attrs["all_parts"] = true;
    if (tree["reaffirmed"] !== undefined && tree["reaffirmed"] !== null) attrs["reaffirmed"] = true;
    return new (KIND_CLASSES[kind] as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
  }

  private buildWes(tree: TreeObject): BaseIdentifier {
    const attrs: Record<string, unknown> = {
      number: String(tree["number"]),
      parts: extractParts(tree["parts"]),
    };
    if (tree["year"] !== undefined && tree["year"] !== null) attrs["year"] = Number(tree["year"]);
    const wesType =
      tree["wes_type"] === undefined || tree["wes_type"] === null ? undefined : String(tree["wes_type"]);
    const kind: WesKind =
      wesType === "TR"
        ? "welding-engineering-technical-report"
        : wesType === "TS"
        ? "welding-engineering-technical-specification"
        : "welding-engineering-standard";
    // "wes_language" is a language printed before the year
    // ("WES 1112(E):2022"); an id carries one language, not two.
    if (tree["wes_language"] !== undefined && tree["wes_language"] !== null) {
      if (tree["language"] !== undefined && tree["language"] !== null) {
        throw new ParseFailed("JIS: a WES id carries one language, not two", 0);
      }
      attrs["language"] = String(tree["wes_language"]);
      attrs["language_before_year"] = true;
    } else if (tree["language"] !== undefined && tree["language"] !== null) {
      attrs["language"] = String(tree["language"]);
    }
    if (tree["all_parts"] !== undefined) attrs["all_parts"] = true;
    if (tree["reaffirmed"] !== undefined && tree["reaffirmed"] !== null) attrs["reaffirmed"] = true;
    return new (WES_CLASSES[kind] as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
  }

  private buildSupplement(
    tree: TreeObject,
    kind: "amendment" | "corrigendum",
    prefix: string,
  ): BaseIdentifier {
    const base = this.buildSingle({ ...tree });
    const attrs: Record<string, unknown> = {
      base,
      number: Number(tree[`${prefix}_number`]),
    };
    // Nil-safe year (pubid#745): the yearless "…/AMD 1" parses with no
    // year; a plain Number(undefined) would fabricate NaN.
    if (tree[`${prefix}_year`] !== undefined && tree[`${prefix}_year`] !== null) {
      attrs["year"] = Number(tree[`${prefix}_year`]);
    }
    if (tree[`${prefix}_reaffirmed`] !== undefined && tree[`${prefix}_reaffirmed`] !== null) {
      attrs["reaffirmed"] = true;
    }
    return new (KIND_CLASSES[kind] as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
  }

  private buildExplanation(tree: TreeObject): BaseIdentifier {
    const base = this.buildSingle({ ...tree });
    const attrs: Record<string, unknown> = { base, year: (base as unknown as JisIdentifier).year };
    if (tree["expl_number"] !== undefined && tree["expl_number"] !== null) {
      attrs["number"] = Number(tree["expl_number"]);
    }
    return new (KIND_CLASSES["explanation"] as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
  }
}

/** The bound -> wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeJisGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new JisBuilder();
  return {
    parse(input: string): Identifier {
      const tree = parseWire(input);
      if (typeof tree !== "object" || tree === null) {
        throw new ParseFailed("JIS: unexpected parse tree", 0);
      }
      return builder.build(tree) as unknown as Identifier;
    },
  };
}
