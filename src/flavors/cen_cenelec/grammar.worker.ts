//! The cen_cenelec worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/cen_cenelec.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact runtime's
//! node:fs walk (and the lazy wasm init) cannot run. Its captures are the
//! artifact's DECLARED wire, so the shared delta in implementation.ts
//! reads one shape on both engines, and the codegen differential
//! (pubid-grammar#158's parity scaffold) pins this engine against the
//! artifact on every corpus row.
//!
//! Wire note (the artifact wins, the corpus decides): the version
//! capture binds as ONE flat string (" V2.2.1", leading space included)
//! — the .parg's version rule carries no inner v_major/v_minor/v_patch
//! names, unlike the retired hand grammar.ts transcription, so the
//! builder reads the string directly.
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

/**
 * Port of lib/pubid/cen_cenelec/parser.rb — 1:1. Root alternation:
 * fragment_identifier | (stage_prefix|publisher) adopted? type? number
 * supplements? edition?.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const digit = match("[0-9]");
  const digits = digit.repeat(1, Infinity);
  const space = str(" ");
  const dash = str("-");
  const slash = str("/");
  const plus = str("+");
  const colon = str(":");
  const anyChar = match("[\\s\\S]");

  const publisherToken = (name: string) => str(name);

  rule("publisher", () =>
    publisherToken("CWA").or(publisherToken("HD"), publisherToken("ES"), publisherToken("CR"), publisherToken("ENV")).as("publisher")
      .or(
        publisherToken("EN").as("publisher").then(ref(rules, "copublishers").maybe()),
      )
      .or(
        publisherToken("CEN").as("publisher").then(ref(rules, "copublishers").maybe()),
      )
      .or(
        publisherToken("CLC").as("publisher").then(ref(rules, "copublishers").maybe()),
      )
      .or(publisherToken("EN").as("publisher")),
  );

  rule("stage_prefix", () => str("FprEN").or(str("prEN")).as("type_with_stage"));

  rule("copublishers", () => ref(rules, "copublisher").repeat(1, Infinity).as("copublishers"));

  rule("copublisher", () =>
    slash.then(publisherToken("CLC").or(publisherToken("ETSI")).as("copublisher")));

  // The artifact's declared wire: one flat " V2.2.1" string (no inner
  // v_major/v_minor/v_patch captures).
  rule("version", () =>
    space.then(str("V")).then(digits).then(str(".").then(digits))
      .then(str(".").then(digits))
      .as("version"));

  rule("type", () => str("Guide").or(str("GUIDE"), str("TR"), str("TS")).as("type"));

  rule("number", () => digits.then(match(" [0-9]").then(digits).repeat(0, Infinity)).as("number"));

  // The part carries its printed separator ("-" the EN face, "." the
  // harmonization documents' dotted part, "HD 21.11 S1:2001").
  rule("part", () =>
    (dash.or(str(".")).as("part_separator"))
      .then(match("[0-9-]").repeat(1, Infinity).as("part")));

  rule("parts", () => ref(rules, "part").repeat(0, Infinity).as("parts"));

  // The sheet column of a harmonization document ("HD 120 S1:2003"):
  // CENELEC publishes an HD in sheets, the ordinal between the number and
  // the date; the " S" prefix prints with it (pubid#826).
  rule("sheet", () => space.then(str("S")).then(digits.as("sheet")));

  rule("year", () => colon.then(digit.repeat(4, 4).as("year")));

  rule("month_digits", () =>
    str("01").or(str("02"), str("03"), str("04"), str("05"), str("06"), str("07"), str("08"), str("09"), str("10"), str("11"), str("12")).as("month"),
  );

  rule("year_with_month", () =>
    colon.then(digit.repeat(4, 4).as("year")).then(dash).then(ref(rules, "month_digits")));

  rule("date", () => ref(rules, "year_with_month").or(ref(rules, "year")));

  rule("amendment", () =>
    plus.as("amd_sep_plus").or(slash.as("amd_sep_slash"))
      .then(str("A"))
      .then(digits.as("amd_number"))
      .then(colon.then(digit.repeat(4, 4).as("amd_year")).maybe()),
  );

  rule("corrigendum", () =>
    plus.as("amd_sep_plus").or(slash.as("amd_sep_slash"))
      .then(str("AC"))
      .then(digits.maybe().as("cor_number"))
      .then(
        ref(rules, "year_with_month")
          .or(colon.then(digit.repeat(4, 4).as("year")))
          .maybe(),
      ),
  );

  rule("supplement", () => ref(rules, "amendment").or(ref(rules, "corrigendum")).as("supplement"));

  rule("supplements", () => ref(rules, "supplement").repeat(0, Infinity).as("supplements"));

  rule("edition", () => space.then(str("ED")).then(digits.as("edition")));

  rule("fragment_identifier", () =>
    // Spelled-out keyword form: EN 60038 AMD1 FRAG2.
    ref(rules, "stage_prefix").or(ref(rules, "publisher"))
      .then(space)
      .then(ref(rules, "number"))
      .then(ref(rules, "parts"))
      .then(space)
      .then(str("AMD"))
      .then(digits.as("amendment_number"))
      .then(space)
      .then(str("FRAG"))
      .then(digits.as("fragment_number"))
      .or(
        // Compact supplement notation: the base may carry a year, the
        // amendment uses the /A1 or +A1 join (with an optional year of
        // its own) instead of the spelled-out keyword.
        ref(rules, "stage_prefix").or(ref(rules, "publisher"))
          .then(space)
          .then(ref(rules, "number"))
          .then(ref(rules, "parts"))
          .then((ref(rules, "year")).maybe())
          .then(str("/").or(str("+")))
          .then(str("A"))
          .then(digits.as("amendment_number"))
          .then((str(":").then(digits.as("amendment_year"))).maybe())
          .then(space)
          .then(str("FRAG"))
          .then(digits.as("fragment_number")),
      ),
  );

  rule("adopted_org_prefix", () => str("ISO").or(str("IEC"), str("CISPR")));

  rule("adopted_string", () =>
    ref(rules, "adopted_org_prefix")
      .then(
        ref(rules, "supplement").absent()
          .then(ref(rules, "edition").absent())
          .then(anyChar)
          .repeat(0, Infinity),
      )
      .as("adopted_string"),
  );

  rule("identifier", () =>
    ref(rules, "fragment_identifier").or(
      ref(rules, "stage_prefix").or(ref(rules, "publisher"))
        .then(space.then(ref(rules, "adopted_string")).maybe())
        .then(
          space.then(ref(rules, "type")).or(slash.then(ref(rules, "type"))).maybe(),
        )
        .then(
          space.then(ref(rules, "number")).then(ref(rules, "parts"))
            .then(ref(rules, "sheet").maybe())
            .then(ref(rules, "version").maybe())
            .then(ref(rules, "year").maybe())
            .maybe(),
        )
        .then(ref(rules, "supplements"))
        .then(ref(rules, "edition").maybe()),
    ),
  );

  return rules;
}

export const cenCenelecWorkerGrammar: Grammar = {
  rules: buildRules(),
  root: "identifier",
};

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function cenCenelecWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(cenCenelecWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
