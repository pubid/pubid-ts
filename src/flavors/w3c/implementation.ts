//! The w3c semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the maturity-token kind
//! dispatch plus the fixed-width trailing-date split (8/6/4 digits —
//! slugs like "url-1" or "DSIG-label-971024.html" never mis-split).
//! Pure — no `node:*` module, no engine import — so both entries (the
//! node barrel over the wasm artifact runtime, the worker entry over
//! the pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — {type?, rest} (w3c.parg edition 2).

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { BaseBuilder } from "../../model/builder.js";
import { kindForToken, w3cClassForKind } from "./model.js";

const DATE_RE = /^(.+)-(\d{8}|\d{6}|\d{4})$/;

class W3cBuilder extends BaseBuilder {
  protected selectClass(data: Record<string, unknown>): IdentifierStatic {
    const type = data["type"];
    return w3cClassForKind(
      kindForToken(type === undefined || type === null ? undefined : String(type)),
    );
  }

  protected defaultIdentifierClass(): IdentifierStatic {
    return w3cClassForKind("standard");
  }

  protected cast(key: string, value: unknown): unknown {
    if (key !== "rest") return value;
    const rest = String(value);
    const m = DATE_RE.exec(rest);
    return m ? { number: m[1], date: m[2] } : { number: rest };
  }
}

export function buildW3cIdentifier(bound: TreeObject): Identifier {
  const builder = new W3cBuilder();
  return builder.build(bound as Record<string, unknown>) as unknown as Identifier;
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeW3cGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      const wire = parseWire(input);
      if (typeof wire !== "object" || wire === null || Array.isArray(wire)) {
        throw new Error("W3C: unexpected parse tree");
      }
      return buildW3cIdentifier(wire);
    },
  };
}
