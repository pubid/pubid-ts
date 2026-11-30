//! The etsi worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/etsi.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire, so the shared delta in
//! implementation.ts reads one shape on both engines.
//!
//! Wire notes (the artifact wins, the corpus decides): the number binds
//! as ONE composed string ("300 175" / "GSM 02.01" / "NFV-EVE 008") —
//! the .parg's number alternatives carry no inner prefix/main/sub
//! names; empty parts bind absent (no empty-string `parts` capture);
//! and the supplements rows are flat {supplement_kind: "/A"|"/C",
//! supplement_number} pairs, not nested amendment/corrigendum wrappers.
//!
//! Retirement: this file dies when a worker entry can register the
//! artifact runtime (the #232 bundled-artifact pattern is async — wasm
//! init — while the parse API is sync; the gap is a parsanol-ts
//! follow-up).

import { Grammar, P, match, str } from "../../grammar/engine.js";
import { ParseFailed, parseGrammar } from "../../grammar/engine.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { SubstrateRuntime } from "./generated/substrate.js";
import { TYPES } from "./model.js";

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const digits = match("[0-9]").repeat(1, Infinity);
  const alnum = match("[A-Za-z0-9]");
  const alnums = alnum.repeat(1, Infinity);
  const dot = str(".");

  rule("etsi_prefix", () => str("ETSI").then(space));
  rule("type", () =>
    TYPES.reduce<P>((acc, t) => acc.or(str(t)), str(TYPES[0])).as("type"),
  );
  // The number alternatives bind their composed text flat (no inner
  // capture names) — the artifact's number wire is one string.
  rule("gsm_with_space_number", () =>
    str("GSM").then(space, digits, dot, digits),
  );
  rule("dotted_number", () => digits.then(dot, digits));
  rule("complex_number", () =>
    alnums
      .then(str("-").then(alnums).maybe())
      .then(space, digits),
  );
  rule("simple_number", () => digits);
  rule("number", () =>
    rules["gsm_with_space_number"]!
      .or(rules["dotted_number"]!)
      .or(rules["complex_number"]!)
      .or(rules["simple_number"]!)
      .as("number"),
  );
  rule("minor", () => space.then(digits.as("minor")));
  rule("part", () => str("-").then(alnums.as("part")));
  rule("parts", () => rules["part"]!.repeat(1, Infinity).as("parts"));
  rule("version", () => str("V").then(match("[0-9.]").repeat(1, Infinity).as("version")));
  rule("edition", () => str("ed.").then(digits.as("edition")));
  rule("version_or_edition", () => rules["version"]!.or(rules["edition"]!));
  rule("date_part", () =>
    str("(")
      .then(
        match("[0-9]").repeat(4, 4).as("year"),
        str("-"),
        match("[0-9]").repeat(2, 2).as("month"),
        str(")"),
      ),
  );
  // The flat supplement rows: supplement_kind "/A"|"/C" plus the
  // ordinal (the hand grammar wrapped these as amendment/corrigendum).
  rule("amendment", () => str("/A").as("supplement_kind").then(digits.as("supplement_number")));
  rule("corrigendum", () => str("/C").as("supplement_kind").then(digits.as("supplement_number")));
  rule("supplements", () =>
    rules["amendment"]!.or(rules["corrigendum"]!).repeat(1, Infinity).as("supplements"),
  );
  rule("identifier", () =>
    rules["etsi_prefix"]!
      .then(rules["type"]!, space, rules["number"]!)
      .then(rules["minor"]!.maybe())
      .then(rules["parts"]!.maybe())
      .then(rules["supplements"]!.maybe())
      .then(space.then(rules["version_or_edition"]!).maybe())
      .then(space.then(rules["date_part"]!).maybe()),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const etsiWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function etsiWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(etsiWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
