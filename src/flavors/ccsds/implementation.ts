//! The ccsds semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder mirrors
//! Pubid::Ccsds::Builder — corrigenda fold last-wraps-first onto the
//! base; the update-code line normalizes first (Core::UpdateCodes).
//! Pure — no `node:*` module, no engine import — so the node entry (the
//! generated substrate over the wasm artifact runtime) and any
//! alternate engine share this delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))`, producing the
//! artifact's declared wire (the flat bound map of ccsds.parg edition 2,
//! the corrigenda repeats under the declared corrigenda[].cor_number
//! path).

import type { TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { CcsdsBaseIdentifier, CcsdsCorrigendumIdentifier, CcsdsIdentifier } from "./model.js";

// data/ccsds/update_codes.yaml — pre-parse normalizations (full-line).
const UPDATE_CODE_LINES: Record<string, string> = {
  "CCSDS 320.0-B-1-S Corrigendum 1": "CCSDS 320.0-B-1-S Cor. 1",
};

// lib/pubid/ccsds/parser.rb: a glued corrigendum ("Cor.1") is rewritten
// onto the spaced face the baked grammar reads (relaton-data-ccsds#18).
const GLUED_CORRIGENDUM = /\bCor\.(?=\d)/g;

function applyUpdateCodes(input: string): string {
  return UPDATE_CODE_LINES[input] ?? input;
}

function normalizeInput(input: string): string {
  return applyUpdateCodes(input).replace(GLUED_CORRIGENDUM, "Cor. ");
}

const s = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  const str = String(v);
  return str.length > 0 ? str : undefined;
};

function buildBase(data: Record<string, unknown>): CcsdsBaseIdentifier {
  return new CcsdsBaseIdentifier({
    number: s(data["number"]) ?? "",
    part: s(data["part"]),
    type: s(data["type"]),
    edition: s(data["edition"]),
    suffix: s(data["suffix"]),
    language: s(data["language"]),
  });
}

/** ruby Builder.build: corrigenda fold last-wraps-first onto the base. */
function build(data: Record<string, unknown>): CcsdsIdentifier {
  const corrigenda = data["corrigenda"];
  if (Array.isArray(corrigenda) && corrigenda.length > 0) {
    const base = buildBase({ ...data, corrigenda: undefined });
    return (corrigenda as Record<string, unknown>[]).reduce<CcsdsIdentifier>(
      (current, c) => new CcsdsCorrigendumIdentifier({ base: current, number: s(c["cor_number"]) ?? "" }),
      base,
    );
  }
  return buildBase(data);
}

/** The bound → wire lane is injected (the node entry over the generated
 * substrate; the same delta any alternate engine would share). */
export function makeCcsdsGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      const normalized = normalizeInput(input);
      let bound: TreeObject;
      try {
        bound = parseWire(normalized);
      } catch {
        throw new ParseFailed("ccsds: the artifact rejected the input", 0);
      }
      if (typeof bound !== "object" || Array.isArray(bound)) {
        throw new ParseFailed("ccsds: the artifact rejected the input", 0);
      }
      return build(bound as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
