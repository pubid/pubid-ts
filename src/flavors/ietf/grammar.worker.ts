//! The ietf worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/ietf.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (number/series/draft_rest
//! — ietf.parg edition 2), so the shared delta in implementation.ts
//! reads one shape on both engines, and the codegen differential
//! (pubid-grammar#158's parity scaffold) pins the artifact against the
//! hand mirror on every corpus row.
//!
//! Retirement: this file dies when a worker entry can register the
//! artifact runtime (the #232 bundled-artifact pattern is async — wasm
//! init — while the parse API is sync; the gap is a parsanol-ts
//! follow-up). Until then the differential gate keeps the two engines
//! locked.

import { Grammar, P, match, str } from "../../grammar/engine.js";
import { ParseFailed, parseGrammar } from "../../grammar/engine.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { SubstrateRuntime } from "./generated/substrate.js";

/**
 * Port of grammars/ietf.parg — 1:1. Three families keyed on the
 * leading token — RFC, sub-series (BCP/STD/FYI, padded forms allowed),
 * and Internet-Drafts (the wide draft tail is safe: the alternation is
 * leading-token keyed). Root: identifier.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const digits = match("[0-9]").repeat(1, Infinity);

  // "RFC 2119" and the zero-padded space-less spelling rfc-index.xml
  // emits ("RFC0001") — the Builder strips the pad.
  rule("rfc", () => str("RFC").then(str(" ").maybe(), digits.as("number")));

  // "BCP 3" / "STD 66" / "FYI 1", plus the padded "<is-also>STD0066"
  // form relaton builds cross-references from, unnormalized.
  rule("subseries", () =>
    str("BCP")
      .or(str("STD"), str("FYI"))
      .as("series")
      .then(str(" ").maybe(), digits.as("number")),
  );

  // Draft slug characters plus the two historical shapes the corpus
  // carries: a dot inside a topic token and uppercase protocol names.
  rule("draft_rest", () =>
    match("[a-zA-Z0-9+_.\\-]").repeat(1, Infinity).as("draft_rest"),
  );

  rule("draft", () => str("draft-").then(rules["draft_rest"]!));

  rule("identifier", () =>
    rules["rfc"]!.or(rules["subseries"]!, rules["draft"]!),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const ietfWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function ietfWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(ietfWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
