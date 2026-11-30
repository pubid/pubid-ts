//! The sae semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — lib/pubid/sae/builder.rb's
//! segment-to-attribute decisions. The grammar only segments the code;
//! what a letter tail means (a revision, the metric M of a J report, a
//! digital-annex DA) and which spelling of the type is printed is
//! decided here, which owns the type table (SaeType.TYPES). Pure — no
//! `node:*` module, no engine import — so both entries (the node barrel
//! over the wasm artifact runtime, the worker entry over the pure-TS
//! worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat bound map of sae.parg edition 2.

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { SaeDate, SaeIdentifier, SaeType } from "./model.js";

/** lib/pubid/sae/builder.rb#refuse. */
function refuse(what: string): never {
  throw new Error(`SAE identifier with ${what} is not supported`);
}

function s(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  const text = String(v);
  return text.length > 0 ? text : undefined;
}

/** A one-letter tail is the revision (AMS4121J, AS22520/45A), except the
 * M of a J or JA report, which marks the metric document (J174M) and
 * stays in the number (Builder#revision_letter?). */
function revisionLetter(abbr: string, tail: string): boolean {
  if (tail.length !== 1) return false;
  return !(tail === "M" && SaeType.METRIC_SUFFIX.has(abbr));
}

/** attributes_for: type/number, then dash, tail, part, amendment, date —
 * each decision depends on the family. */
function attributesFor(data: Record<string, unknown>): Record<string, unknown> {
  const abbr = SaeType.canonical(String(data["type"]));
  const attrs: Record<string, unknown> = {
    type: new SaeType({ abbr }),
    number: String(data["number"] ?? ""),
  };

  // A dash is a USCAR revision (USCAR2-6); in every other family it is
  // part of the number (J1939-71, EIA649-2) (Builder#apply_dash).
  const dash = s(data["dash"]);
  if (dash !== undefined) {
    if (SaeType.DASH_REVISION.has(abbr ?? "")) attrs["revision"] = dash;
    else attrs["number"] = `${attrs["number"]}-${dash}`;
  }

  // A longer tail names another document (J1939DA, J2735SET) and stays
  // in the number; a revision letter before a part or after a dash
  // revision is refused (Builder#apply_tail).
  const tail = s(data["tail"]);
  if (tail !== undefined) {
    if (!revisionLetter(abbr ?? "", tail)) {
      attrs["number"] = `${attrs["number"]}${tail}`;
    } else if (s(data["part"]) !== undefined || attrs["revision"] !== undefined) {
      refuse(`a revision letter ${tail} before a part or after a dash revision`);
    } else {
      attrs["revision"] = tail;
    }
  }

  // A one-letter part tail is the part document's revision
  // (AS22520/45A); a longer one joins the part (Builder#apply_part).
  const part = s(data["part"]);
  if (part !== undefined) {
    attrs["part"] = part;
    const partTail = s(data["part_tail"]);
    if (partTail !== undefined) {
      if (partTail.length === 1) attrs["revision"] = partTail;
      else attrs["part"] = `${part}${partTail}`;
    }
  }

  const amendment = s(data["amendment"]);
  if (amendment !== undefined) attrs["amendment"] = amendment;

  const year = s(data["year"]);
  if (year !== undefined) {
    const monthRaw = s(data["month"]);
    const month = monthRaw !== undefined ? Number(monthRaw) : undefined;
    if (month !== undefined && !(1 <= month && month <= 12)) {
      refuse(`month ${monthRaw}`);
    }
    attrs["date"] = new SaeDate({ year, month });
  }

  return attrs;
}

/** Builder.build: the attributes feed the Identifier constructor
 * directly (lib/pubid/sae/builder.rb — Identifier.new(**attributes)),
 * so the components the delta constructs (SaeType, SaeDate) ride the
 * constructor's coercion. */
export function buildSaeIdentifier(bound: TreeObject): Identifier {
  return new SaeIdentifier(
    attributesFor(bound as Record<string, unknown>),
  ) as unknown as Identifier;
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeSaeGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildSaeIdentifier(parseWire(input));
    },
  };
}
