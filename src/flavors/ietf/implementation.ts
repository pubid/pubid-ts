//! The ietf semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the three families dispatch
//! on the bound captures (draft_rest / series / bare number), the RFC
//! zero-pad strips, the draft's trailing two-digit version splits.
//! Pure — no `node:*` module, no engine import — so both entries (the
//! node barrel over the wasm artifact runtime, the worker entry over
//! the pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat bound map of ietf.parg edition 2.

import type { TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import {
  IetfInternetDraft,
  IetfRfc,
  SUBSERIES_CLASSES,
  SUBSERIES_TOKENS,
} from "./model.js";

/** Strip the rfc-index.xml zero-pad ("STD0066" → "66"; "000" stays "0"). */
function unpad(number: string): string {
  return number.replace(/^0+(?=\d)/, "");
}

/**
 * A draft version is a trailing "-NN" of exactly two digits at the very
 * end: a three-digit topic tail ("…-256") keeps its char-before-last-two
 * a digit, not "-", so it stays in the slug.
 */
function splitDraftVersion(full: string): [string, string | undefined] {
  if (full.length > 3 && full.at(-3) === "-" && /^\d\d$/.test(full.slice(-2))) {
    return [full.slice(0, -3), full.slice(-2)];
  }
  return [full, undefined];
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeIetfGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      let bound: TreeObject;
      try {
        bound = parseWire(input);
      } catch (err) {
        if (err instanceof ParseFailed) throw err;
        throw new ParseFailed("IETF: the artifact rejected the input", 0);
      }
      const tree = bound as Record<string, unknown>;
      if (typeof tree !== "object" || tree === null) {
        throw new ParseFailed("IETF: unexpected parse tree", 0);
      }
      if (tree["draft_rest"] !== undefined) {
        const [slug, version] = splitDraftVersion(`draft-${String(tree["draft_rest"])}`);
        return new IetfInternetDraft({ number: slug, ...(version !== undefined ? { version } : {}) }) as unknown as Identifier;
      }
      if (tree["series"] !== undefined) {
        const klass = SUBSERIES_CLASSES[SUBSERIES_TOKENS[String(tree["series"])]!]!;
        return new klass({ number: unpad(String(tree["number"])) }) as unknown as Identifier;
      }
      return new IetfRfc({ number: unpad(String(tree["number"])) }) as unknown as Identifier;
    },
  };
}
