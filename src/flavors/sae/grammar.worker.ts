//! The sae worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/sae.parg — synchronous, no `node:*` module,
//! no wasm — for the worker entries, where the artifact runtime's
//! node:fs walk (and the lazy wasm init) cannot run. Its captures are
//! the artifact's DECLARED wire (publisher/type/number/dash/tail/part/
//! part_tail/amendment/year/month — sae.parg edition 2), so the shared
//! delta in implementation.ts reads one shape on both engines, and the
//! codegen differential (pubid-grammar#158's parity scaffold) pins the
//! artifact against the hand mirror on every corpus row.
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
 * Port of grammars/sae.parg — 1:1, alternatives in the grammar's order
 * (PEG commits to the first alternative that matches, so the doc_type
 * list is longest-first per family: the dashed spellings, then the
 * hyphen-free ones, then the bare prefixes; "AMS" must come after every
 * "AMS..." family). Root: identifier.
 *
 * SAE identifiers, in SAE's printed form and in the hyphen-free form of
 * its Crossref DOI suffixes (10.4271/<code>):
 *
 *   SAE <type>[ |-]<number>[-<dash>][<tail>][/<part>[<part_tail>]][_A<n>][:yyyy|_yyyymm]
 */
const DOC_TYPES = [
  "AMS-QQ-A", "AMS-QQ-C", "AMS-QQ-N", "AMS-QQ-P", "AMS-QQ-S", "AMS-QQ-W",
  "AMS-WW-T", "GEIA-STD", "AMS-DTL", "AMS-PRF", "AMS-STD", "EIA-STD",
  "GEIA-HB", "GEIA-OP", "GEIA-TB", "GEIASTD", "AMSDTL", "AMSPRF",
  "AMSQQA", "AMSQQC", "AMSQQN", "AMSQQP", "AMSQQS", "AMSQQW", "AMSSTD",
  "AMSWWT", "EIA-IS", "EIASTD", "GEIAHB", "GEIAOP", "GEIATB",
  "AMS-A", "AMS-B", "AMS-C", "AMS-D", "AMS-F", "AMS-G", "AMS-H", "AMS-I",
  "AMS-L", "AMS-M", "AMS-P", "AMS-R", "AMS-S", "AMS-T", "AMS-W",
  "EIAIS", "USCAR", "AMSA", "AMSB", "AMSC", "AMSD", "AMSF", "AMSG",
  "AMSH", "AMSI", "AMSL", "AMSM", "AMSP", "AMSR", "AMSS", "AMST",
  "AMSW", "GEIA", "AIR", "AMS", "ARD", "ARP", "CMB", "CRP", "EIA",
  "MAM", "MAP", "SSB", "TSB", "AS", "JA", "MA", "MS", "J",
] as const;

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const digit = match("[0-9]");
  const digits = digit.repeat(1, Infinity);
  const letter = match("[A-Za-z]");
  const letters = letter.repeat(1, Infinity);

  const docType = DOC_TYPES.map((t) => str(t)).reduce((a, b) => a.or(b));
  rule("doc_type", () => docType.as("type"));
  rule("type_sep", () => space.or(str("-")));
  rule("number", () => digits.as("number"));
  // A dash number: J1939-71, EIA649-2, and the DOI's EIA649_1. At most
  // three digits and no digit after, so "_202104" stays a date.
  rule("dash", () =>
    str("-").or(str("_")).then(digit.repeat(1, 3), digit.absent()).as("dash"),
  );
  rule("tail", () => letters.as("tail"));
  rule("part", () =>
    str("/").then(
      letter.repeat(0, Infinity).then(digits).or(letters).as("part"),
      letters.as("part_tail").maybe(),
    ),
  );
  rule("amendment", () => str("_A").then(digits).as("amendment"));
  rule("date", () =>
    str(":").then(digit.repeat(4, 4).as("year")).or(
      str("_").then(digit.repeat(4, 4).as("year"), digit.repeat(2, 2).as("month")),
    ),
  );
  rule("identifier", () =>
    str("SAE").as("publisher").then(
      space,
      rules["doc_type"]!,
      rules["type_sep"]!.maybe(),
      rules["number"]!,
      rules["dash"]!.maybe(),
      rules["tail"]!.maybe(),
      rules["part"]!.maybe(),
      rules["amendment"]!.maybe(),
      rules["date"]!.maybe(),
    ),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const saeWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function saeWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(saeWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
