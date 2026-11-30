//! The jcgm worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/jcgm.parg — synchronous, no `node:*` module,
//! no wasm — for the worker entries, where the artifact runtime's
//! node:fs walk (and the lazy wasm init) cannot run. Its captures are
//! the artifact's DECLARED wire (publisher/number/gum_number/date/
//! supp_number/supp_date/languages/type_with_stage — jcgm.parg edition
//! 2: the amendment/corrigendum base wrapper capture dropped, the base
//! keeps the canonical captures and the supplement layer rides
//! supp_*), so the shared delta in implementation.ts reads one shape on
//! both engines, and the codegen differential (pubid-grammar#158's
//! parity scaffold) pins the artifact against the hand mirror on every
//! corpus row.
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
 * Port of grammars/jcgm.parg — 1:1, the identifier alternatives in the
 * grammar's order (PEG: meeting / amendment / corrigendum /
 * numbered_corrigendum / base / named_guide). Root: identifier.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const digits = match("[0-9]").repeat(1, Infinity);
  // CommonParseRules year_digits: 19xx/20xx not followed by a digit
  // (the parg inlines this body at every capture site).
  const yearDigits = str("19").or(str("20")).then(match("\\d").repeat(2, 2), digits.absent());
  const monthDigits = match("[0-9]").repeat(2, 2);
  const dayDigits = match("[0-9]").repeat(2, 2);
  const fullDate = yearDigits.then(str("-"), monthDigits, str("-"), dayDigits).as("date");
  const yearOnly = yearDigits.as("date");
  // The supplement dates capture under supp_* — the base's canonical
  // date capture rides the same map, so reusing the date-keyed sequences
  // would collide on the merge (jcgm.parg edition 2).
  const suppFullDate = yearDigits.then(str("-"), monthDigits, str("-"), dayDigits).as("supp_date");
  const suppYearOnly = yearDigits.as("supp_date");
  const datePortion = str(":").then(fullDate.or(yearOnly));
  // "Amd 1" and the dotted "Amd.1:2026" BIPM prints are both accepted on
  // input; rendering stays "Amd 1" (the gem's jcgm parser, pubid#574).
  const supplementSeparator = space.or(str(".").then(space.maybe()));

  rule("publisher", () => str("JCGM").as("publisher"));
  rule("ordinal_suffix", () => str("st").or(str("nd"), str("rd"), str("th")));
  rule("number_portion", () =>
    str("GUM-").then(digits.as("gum_number")).or(digits.as("number")),
  );
  rule("language_portion", () =>
    str("(")
      .then(
        (str("E/F").or(str("F/E")).or(match("[A-Z]"))).as("languages"),
        str(")"),
      ),
  );
  rule("base", () =>
    rules["publisher"]!
      .then(space, rules["number_portion"]!)
      .then(datePortion.maybe())
      .then(rules["language_portion"]!.maybe()),
  );
  rule("meeting_identifier", () =>
    rules["publisher"]!
      .then(space, digits.as("number"), rules["ordinal_suffix"]!)
      .then(space, str("Meeting").as("type_with_stage"))
      .then(
        str(" (").then(yearDigits.as("date"), str(")")).maybe(),
      ),
  );
  rule("amendment_identifier", () =>
    rules["base"]!
      .then(str("/"), str("Amd").as("type_with_stage"))
      .then(supplementSeparator, digits.as("supp_number"))
      .then(
        str(":").then(suppFullDate.or(suppYearOnly)).maybe(),
      ),
  );
  rule("corrigendum_identifier", () =>
    rules["base"]!.then(space, str("Corrigendum").as("type_with_stage")),
  );
  rule("numbered_corrigendum_identifier", () =>
    rules["base"]!
      .then(str("/"), str("Cor").as("type_with_stage"))
      .then(supplementSeparator, digits.as("supp_number"))
      .then(
        str(":").then(suppFullDate.or(suppYearOnly)).maybe(),
      ),
  );
  rule("named_number", () =>
    (str("GUM").or(str("VIM").then(str("-").then(digits).maybe()))).as("number"),
  );
  rule("named_guide_identifier", () =>
    rules["publisher"]!.then(space, rules["named_number"]!),
  );
  rule("identifier", () =>
    rules["meeting_identifier"]!
      .or(rules["amendment_identifier"]!)
      .or(rules["corrigendum_identifier"]!)
      .or(rules["numbered_corrigendum_identifier"]!)
      .or(rules["base"]!)
      .or(rules["named_guide_identifier"]!),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const jcgmWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function jcgmWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(jcgmWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
