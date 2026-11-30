//! The iala worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/iala.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire, so the shared delta in
//! implementation.ts reads one shape on both engines, and the codegen
//! differential (pubid-grammar#158's parity scaffold) pins the artifact
//! against the hand mirror on every corpus row.
//!
//! Wire notes carried from iala.parg's edition-2 conversion: the dotted
//! continuation and the dash subpart ride the array paths
//! `doc_number_dots[].dotted_segment` / `subpart[].subpart_number`;
//! edition_value and language hoist out of their composites to the top
//! level; the annex base composite stays unbound (every capture inside
//! it is the only occurrence of its name, so it hoists too) — the
//! builder reads one flat map for plain and annex alike.
//!
//! Retirement: this file dies when a worker entry can register the
//! artifact runtime (the #232 bundled-artifact pattern is async — wasm
//! init — while the parse API is sync; the gap is a parsanol-ts
//! follow-up). Until then the differential gate keeps the two engines
//! locked.

import { Grammar, P, match, ref, str } from "../../grammar/engine.js";
import { ParseFailed, parseGrammar } from "../../grammar/engine.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { SubstrateRuntime } from "./generated/substrate.js";

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const dash = str("-");
  const colon = str(":");
  const dot = str(".");
  const digits = match("[0-9]").repeat(1, Infinity);

  // GA before G, or G is left with a dangling "A".
  rule("type_letter", () =>
    str("GA")
      .or(str("S"), str("R"), str("G"), str("M"), str("C"), str("A"), str("L"), str("X"), str("P"))
      .as("type_letter"),
  );

  // Any length: the dataset zero-pads ("S1070") but canonical unpadded
  // forms ("M1", "GA1.1") also round-trip.
  rule("doc_number", () => match("[0-9]").repeat(1, Infinity).as("doc_number"));

  // The dotted segment carries its own capture (iala.parg edition 2);
  // the array binding pairs the occurrences.
  rule("dotted_number", () => dot.then(digits.as("dotted_segment")));

  rule("number_with_dots", () =>
    rules["doc_number"]!.then(rules["dotted_number"]!.repeat(0, Infinity).as("doc_number_dots")),
  );

  // "-1", "-9-10" — repeated, captured as a list through the
  // subpart[].subpart_number array path.
  rule("subpart_number", () => dash.then(digits.as("subpart_number")));

  rule("subpart", () => rules["subpart_number"]!.repeat(1, Infinity).as("subpart"));

  rule("code", () =>
    rules["type_letter"]!.then(rules["number_with_dots"]!, rules["subpart"]!.maybe()),
  );

  const editionValue = () =>
    digits.then(dot.then(digits).repeat(0, Infinity)).as("edition_value");

  rule("edition_human", () =>
    space.then(str("Ed"), space, editionValue()).as("edition"),
  );
  rule("edition_compact", () => colon.then(str("ed"), editionValue()).as("edition"));

  rule("language", () =>
    space
      .maybe()
      .then(
        str("("),
        str("E").or(str("F"), str("S"), str("C"), str("A"), str("R")).as("language"),
        str(")"),
      )
      .as("language_group"),
  );

  rule("publisher", () => str("IALA").then(space).maybe());

  // The letter's absent-lowercase guard keeps "Ed 1"'s E from being
  // mis-captured as an annex letter. The letter takes an optional
  // trailing digit (the S-201 package's sub-numbered annexes "Annex B2"
  // / "Annex D1"), grammar#146.
  const annexLetter = () =>
    space
      .then(
        match("[A-Z]").then(match("[0-9]").maybe()).as("annex_letter"),
        match("[a-z]").absent(),
      )
      .maybe();

  rule("annex_identifier", () =>
    rules["publisher"]!
      .then(rules["type_letter"]!, rules["number_with_dots"]!, rules["subpart"]!.maybe())
      .as("base")
      .then(
        space,
        str("Annex").or(str("ANNEX")).as("annex_marker"),
        annexLetter(),
        rules["edition_human"]!.or(rules["edition_compact"]!).maybe(),
        rules["language"]!.maybe(),
      ),
  );

  rule("plain_identifier", () =>
    rules["publisher"]!
      .then(rules["code"]!, rules["edition_human"]!.or(rules["edition_compact"]!).maybe(), rules["language"]!.maybe()),
  );

  // The S-100-family code: the hyphenated grant ("S-201"), the hundreds
  // digit fixed to 2 and exactly "200" excluded ("spans from S-201"),
  // so WMO's S-4xx and IHO's S-1xx never parse here.
  rule("s100_number", () =>
    str("200")
      .absent()
      .then(str("2").then(match("[0-9]"), match("[0-9]")))
      .as("s100_number"),
  );
  // The lower-case code spelling ("IALA s-201", the site-URL shape)
  // binds the typed form, never the codeless slug.
  rule("s100_code", () => str("S").or(str("s")).then(dash, rules["s100_number"]!));
  // The bare dotted edition is canonical; "Ed 2.0.0" is the alias.
  rule("s100_edition", () =>
    space.then(str("Ed").then(space).maybe(), editionValue()).as("edition"),
  );

  rule("s100_annex_identifier", () =>
    rules["publisher"]!
      .then(rules["s100_code"]!)
      .then(
        space,
        str("Annex").or(str("ANNEX")).as("annex_marker"),
        annexLetter(),
        rules["edition_human"]!.or(rules["edition_compact"]!, rules["s100_edition"]!).maybe(),
        rules["language"]!.maybe(),
      ),
  );

  rule("s100_identifier", () =>
    rules["publisher"]!
      .then(rules["s100_code"]!)
      .then(
        rules["edition_human"]!.or(rules["edition_compact"]!, rules["s100_edition"]!).maybe(),
        rules["language"]!.maybe(),
      ),
  );

  // The codeless slug (gem #772): two or more hyphen-joined [a-z0-9]
  // runs, the first run NOT code-like (0-2 letters then digits — "s1070",
  // "ga01", "1070"), so a typed-code typo still fails. Last alternative:
  // every typed code keeps priority, and the mandatory "IALA " prefix
  // keeps any lower-case word from parsing.
  rule("slug_segment", () => match("[a-z0-9]").repeat(1, Infinity));
  rule("slug_code_like", () =>
    match("[a-z]")
      .repeat(0, 2)
      .then(match("[0-9]").repeat(1, Infinity), match("[a-z0-9]").absent()),
  );
  rule("slug", () =>
    rules["slug_code_like"]!
      .absent()
      .then(
        rules["slug_segment"]!,
        dash.then(rules["slug_segment"]!).repeat(1, Infinity),
      )
      .as("slug"),
  );
  rule("slug_identifier", () =>
    str("IALA ")
      .then(rules["slug"]!, rules["edition_human"]!.maybe(), rules["language"]!.maybe()),
  );

  rule("identifier", () =>
    rules["annex_identifier"]!.or(
      rules["plain_identifier"]!,
      rules["s100_annex_identifier"]!,
      rules["s100_identifier"]!,
      rules["slug_identifier"]!,
    ),
  );

  return rules;
}

export const ialaWorkerGrammar: Grammar = {
  rules: buildRules(),
  root: "identifier",
};

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function ialaWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(ialaWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
