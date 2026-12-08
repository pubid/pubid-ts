//! The jis worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! transcription of grammars/jis.parg (edition 2) — synchronous, no
//! `node:*` module, no wasm — for the worker entries, where the
//! artifact runtime's node:fs walk (and the lazy wasm init) cannot run.
//! Its captures are the artifact's DECLARED wire (the supplement layers
//! bind FLAT — amd_*, corr_*, expl_* land on the top level; parts collect
//! under parts[].part), so the shared delta in implementation.ts reads
//! one shape on both engines, and the codegen differential
//! (pubid-grammar#164's parity scaffold) pins this engine against the
//! artifact on every corpus row.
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
 * Port of lib/pubid/jis/ on the unified model — 10,575 corpus rows.
 * "JIS[ TR|TS] <series> <number>[-parts][:year[R]][(E|J)][（規格群）]
 * [/AMD|EXPL|CORRIGENDUM …] [SYMBOL <value>]". Full-width Japanese
 * separators parse and normalize; year is an INTEGER in the hash; the
 * code ("B 0205-1") lives in the series/number/parts columns and is
 * composed on demand. URN: urn:jis:<code>[:year][:lang]["all"]? with a
 * supplement notation appended lowercased.
 *
 * WES (welding-engineering-standard, pubid#638) rides the same flavor:
 * "WES <number>[-parts][:year[R]]…" with no series letter and no JIS
 * prefix — the code itself carries the "WES" root. A WES id may also
 * carry a TR/TS type after the root ("WES TR 2032:2024", its own
 * welding-engineering-technical-report/-specification classes,
 * pubid#716) and a language before the year ("WES 1112(E):2022",
 * bound only when a colon follows; recorded as language_before_year,
 * which equality ignores — the two (E) positions are one document).
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const jpDash = str("ｰ");
  const jpSpace = str("　");
  const jpColon = str("：");
  const jpLparen = str("（");
  const jpRparen = str("）");
  const space = str(" ").or(jpSpace);
  const dash = str("-").or(jpDash);
  const colon = str(":").or(jpColon);
  const digits = match("[0-9]").repeat(1, Infinity);

  rule("jis_prefix", () => str("JIS").then(space.or(str("/")).maybe()));
  rule("type_prefix", () =>
    (str("TR").or(str("TS"))).as("type").then(space.or(str("/"))),
  );
  rule("series", () => match("[A-Z]").as("series"));
  rule("number", () => digits.as("number"));
  rule("part", () => dash.then(digits.as("part")));
  rule("parts", () => rules["part"]!.repeat(0, Infinity).as("parts"));
  // The reaffirmed tail binds the WHOLE run of R's ("JIS X 0208:1997RR"
  // binds reaffirmed "RR"), the artifact grammar's ("R" (*"R")) — the
  // builder reads presence only, so any run maps to the boolean true.
  rule("reaffirmed", () =>
    str("R").then(str("R").repeat(0, Infinity)).maybe().as("reaffirmed"),
  );
  rule("year", () => colon.then(digits.as("year"), rules["reaffirmed"]!));
  rule("language", () =>
    jpLparen.or(str("(")).then(
      match("[EJ]").as("language"),
      jpRparen.or(str(")")),
    ),
  );
  rule("all_parts", () =>
    jpLparen.then(str("規格群"), jpRparen)
      .or(str("(").then(str("規格群"), str(")")))
      .as("all_parts"),
  );
  rule("amendment", () =>
    str("/").then(
      (str("AMENDMENT").or(str("AMD"))).as("amd_type"),
      space,
      digits.as("amd_number"),
      // Colon and year are ONE optional unit (pubid#745): the yearless
      // "…/AMD 1" parses; the bare trailing colon stays rejected.
      colon.then(digits.as("amd_year")).maybe(),
      // The whole R run, like the base year tail.
      str("R").then(str("R").repeat(0, Infinity)).maybe().as("amd_reaffirmed"),
    ),
  );
  rule("explanation", () =>
    str("/").then(
      (str("EXPLANATION").or(str("EXPL"))).as("expl_type"),
      space.then(digits.as("expl_number")).maybe(),
    ),
  );
  rule("corrigendum", () =>
    str("/").then(
      (str("CORRIGENDUM").or(str("CORR"))).as("corr_type"),
      space,
      digits.as("corr_number"),
      // One optional unit, like the amendment tail (pubid#745).
      colon.then(digits.as("corr_year")).maybe(),
      // The whole R run, like the base year tail.
      str("R").then(str("R").repeat(0, Infinity)).maybe().as("corr_reaffirmed"),
    ),
  );
  // The supplement layers bind FLAT (the artifact's declared wire):
  // amd_*/corr_*/expl_* land on the top level, no wrapper keys.
  rule("supplement", () =>
    rules["amendment"]!
      .or(rules["explanation"]!)
      .or(rules["corrigendum"]!),
  );
  rule("symbol_clause", () =>
    space.then(
      str("SYMBOL").as("symbol_present"),
      space.then(match("[^\\n]").repeat(1, Infinity).as("symbol_value")).maybe(),
    ),
  );
  rule("identifier", () =>
    rules["jis_prefix"]!
      .maybe()
      .then(rules["type_prefix"]!.maybe())
      .then(space.maybe(), rules["series"]!, space.maybe(), rules["number"]!)
      .then(rules["parts"]!)
      .then(rules["year"]!.maybe())
      .then(rules["language"]!.maybe())
      .then(rules["all_parts"]!.maybe())
      .then(rules["supplement"]!.maybe())
      .then(rules["symbol_clause"]!.maybe()),
  );
  // WES (Japan Welding Engineering Society) rides the JIS flavor with the
  // same tail but no prefix and no series letter; the root tries it first,
  // as the reference grammar does. A WES id may also carry a TR/TS type
  // after the root ("WES TR 2032:2024") and a language before the year
  // ("WES 1112(E):2022" — bound only when a colon follows, so
  // "WES 1112(E)" with no year still reads as no language).
  rule("wes_type", () => (str("TR").or(str("TS"))).as("wes_type").then(space));
  rule("wes_language", () =>
    jpLparen.or(str("(")).then(
      match("[EJ]").as("wes_language"),
      jpRparen.or(str(")")),
    ).then(colon.present()),
  );
  rule("wes_identifier", () =>
    str("WES").as("wes")
      .then(space)
      .then(rules["wes_type"]!.maybe())
      .then(rules["number"]!)
      .then(rules["parts"]!)
      .then(rules["wes_language"]!.maybe())
      .then(rules["year"]!.maybe())
      .then(rules["language"]!.maybe())
      .then(rules["all_parts"]!.maybe())
      .then(rules["supplement"]!.maybe())
      .then(rules["symbol_clause"]!.maybe()),
  );
  rule("root", () => rules["wes_identifier"]!.or(rules["identifier"]!));
  return rules;
}

export const jisWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function jisWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(jisWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
