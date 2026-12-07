//! The evs worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/evs.parg — synchronous, no `node:*` module,
//! no wasm — for the worker entries, where the artifact runtime's
//! node:fs walk (and the lazy wasm init) cannot run. Its captures are
//! the artifact's DECLARED wire (supp_plus / supp_slash / supp_space +
//! the kind/number/year leaves), so the shared delta in
//! implementation.ts reads one shape on both engines, and the codegen
//! differential (pubid-grammar#158's parity scaffold) pins this engine
//! against the artifact on every corpus row.
//!
//! Retirement: this file dies when a worker entry can register the
//! artifact runtime (the #232 bundled-artifact pattern is async — wasm
//! init — while the parse API is sync; the gap is a parsanol-ts
//! follow-up). Until then the differential gate keeps the two engines
//! locked.

import { Grammar, P, match, ref, str } from "../../grammar/engine.js";
import { ParseFailed, parseGrammar } from "../../grammar/engine.js";
import type { TreeObject } from "../../grammar/engine.js";
import { cenCenelecWorkerGrammar } from "../cen_cenelec/grammar.worker.js";
import type { SubstrateRuntime } from "./generated/substrate.js";

/**
 * Wire-faithful port of the EVS grammar (evs.parg v0.4.0): the national
 * prefix ("EVS" / "prEVS") over a CEN/CENELEC adoption, a direct ISO/IEC
 * adoption, or a plain Estonian standard — plus the EVS-list supplements
 * with the artifact's declared separator captures. The trailing language
 * code extracts in the parse wrapper (the CEN adopted spine is greedy
 * over plain text and would swallow it).
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const digit = match("[0-9]");
  const digits = digit.repeat(1, Infinity);
  const year4 = digit.repeat(4, 4);
  const space = str(" ");
  const plus = str("+");
  const slash = str("/");
  const colon = str(":");

  // " AMD1:2014" / "+AMD1" — the AMD amendment spelling
  rule("evs_amd", () =>
    (
      (plus.as("supp_plus").or(slash.as("supp_slash")).or(space.as("supp_space")))
        .then(str("AMD").as("amd_kind"))
        .then(digits.as("amd_number"))
        .then(colon.then(year4.as("amd_year")).maybe())
    ).as("evs_amd"),
  );

  // "+A1:2024" / "/A1:2024" — the CEN-style amendment face of a direct
  // ISO/IEC adoption. On an EN adoption the CEN spine consumes this face
  // itself, so it only reaches the EVS list after evs_intl. No space
  // spelling: that belongs to AMD alone (evs.parg rejects
  // "EVS-ISO 28000:2022 A1:2024").
  rule("evs_a", () =>
    (
      (plus.as("supp_plus").or(slash.as("supp_slash")))
        .then(str("A").as("amd_kind"))
        .then(digits.as("amd_number"))
        .then(colon.then(year4.as("amd_year")).maybe())
    ).as("evs_amd"),
  );

  // "+COR:2015" / "/COR" — the COR spelling; "+AC:2024" / "/AC:2024" is the
  // CEN-style corrigendum face, which like evs_a reaches the EVS list only
  // on a direct ISO/IEC adoption
  rule("evs_cor", () =>
    (
      (plus.as("supp_plus").or(slash.as("supp_slash")))
        .then(str("COR").or(str("AC")).as("cor_kind"))
        .then(digits.as("cor_number").maybe())
        .then(colon.then(year4.as("cor_year")).maybe())
    ).as("evs_cor"),
  );

  // " AC:2015" — the space-separated AC spelling
  rule("evs_ac", () =>
    (
      space.as("supp_space")
        .then(str("AC").as("cor_kind"))
        .then(digits.as("cor_number").maybe())
        .then(colon.then(year4.as("cor_year")).maybe())
    ).as("evs_cor"),
  );

  // "+NA:2010" / "/NA" — the national annex
  rule("evs_na", () =>
    (
      (plus.as("supp_plus").or(slash.as("supp_slash")))
        .then(str("NA"))
        .then(colon.then(year4.as("na_year")).maybe())
    ).as("na"),
  );

  // "EVS-ISO 9001:2015", "EVS-IEC 62368-1:2020", "EVS-ISO/IEC 20000-1:2013".
  // The joint org is listed first: ordered choice is decisive, so "ISO"
  // would otherwise claim "ISO/IEC" and fail on the slash.
  rule("evs_intl", () =>
    (
      str("ISO/IEC").or(str("ISO")).or(str("IEC")).as("intl_org")
        .then(space)
        .then(digits.as("number"))
        .then((str("-").then(digits.as("part"))).maybe())
        .then((colon.then(year4.as("year"))).maybe())
    ).as("intl"),
  );

  // "EVS 921:2019", "EVS-TS 1:2019", "EVS-TR 1:2019"
  rule("evs_plain", () =>
    (
      ((str("TS").or(str("TR"))).as("evs_type").then(space)).maybe()
        .then(digits.as("number"))
        .then((colon.then(year4.as("year"))).maybe())
    ).as("plain"),
  );

  rule("root", () =>
    str("pr").as("draft_prefix").maybe()
      .then(str("EVS"))
      .then(str("-").or(str(" ")).or(str("/")).as("evs_separator"))
      .then(
        (ref(cenCenelecWorkerGrammar.rules, "identifier").as("adopted"))
          .or(ref(rules, "evs_intl"))
          .or(ref(rules, "evs_plain")),
      )
      .then(ref(rules, "evs_supplements")),
  );

  // The supplement run: zero or more items in printed order — the
  // shop sells chains two to seven deep and interleaves the national
  // annex among the amendments (pubid#826). Each item wraps in
  // `supplement`, the run wraps in `supplements` (the wire shape).
  rule("evs_supplements", () =>
    ref(rules, "evs_supplement").repeat(0, Infinity).as("supplements"));

  rule("evs_supplement", () =>
    (ref(rules, "evs_amd").or(ref(rules, "evs_a"))
      .or(ref(rules, "evs_cor")).or(ref(rules, "evs_ac"))
      .or(ref(rules, "evs_na"))).as("supplement"));

  return rules;
}

export const evsWorkerGrammar: Grammar = {
  rules: buildRules(),
  root: "root",
};

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function evsWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(evsWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
