//! The tgpp semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the TR/TS kind dispatch
//! plus the parts collection (the artifact's wire carries `parts` as
//! the [{part}] repeat — the binding path parts[].part). Pure — no
//! `node:*` module, no engine import — so both entries (the node
//! barrel over the wasm artifact runtime, the worker entry over the
//! pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire (tgpp.parg edition 2).

import type { Tree, TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { BaseBuilder } from "../../model/builder.js";
import { KIND_CLASSES } from "./model.js";

function isObj(v: Tree): v is TreeObject {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function extractParts(raw: Tree): string[] {
  if (Array.isArray(raw)) {
    return raw.map((p) => (isObj(p) ? String(p["part"]) : String(p)));
  }
  if (isObj(raw) && raw["part"] !== undefined) return [String(raw["part"])];
  return [];
}

class TgppBuilder extends BaseBuilder {
  protected selectClass(data: Record<string, unknown>): IdentifierStatic {
    return KIND_CLASSES[String(data["type"]) === "TR" ? "technical-report" : "technical-specification"];
  }

  protected defaultIdentifierClass(): IdentifierStatic {
    return KIND_CLASSES["technical-specification"];
  }

  protected cast(key: string, value: unknown): unknown {
    if (key === "parts") return { parts: extractParts(value as Tree) };
    return value;
  }
}

export function buildTgppIdentifier(bound: TreeObject): Identifier {
  const builder = new TgppBuilder();
  return builder.build(bound as Record<string, unknown>) as unknown as Identifier;
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeTgppGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      const wire = parseWire(input);
      if (typeof wire !== "object" || wire === null || Array.isArray(wire)) {
        throw new Error("3GPP: unexpected parse tree");
      }
      return buildTgppIdentifier(wire);
    },
  };
}
