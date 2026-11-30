//! The oasis semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — the artifact's wire carries
//! `original` (the slug verbatim after the "OASIS " prefix), and the
//! builder decomposes it order-independently by classifying WHOLE
//! dash-fragments (stage tokens are case-sensitive). Pure — no
//! `node:*` module, no engine import — so both entries (the node barrel
//! over the wasm artifact runtime, the worker entry over the pure-TS
//! worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the single `original` capture of oasis.parg.

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { BaseBuilder } from "../../model/builder.js";
import { OasisIdentifier } from "./model.js";

// v?N(.N)+ (bare integers deliberately NOT versions); stage tokens are
// CASE-SENSITIVE; part spellings incl. bare "Pt"/"P".
const VERSION_RE = /^v?\d+(?:\.\d+)+$/i;
const STAGE_RE = /^(?:CSPRD|CSD|COS|CS|WD|OS|PS|PRD|CD|Errata)\d*$/;
const PART_RE = /^(?:Part|Pt|part|P)\d*$/;

type FragmentKind = "version" | "stage" | "part" | undefined;

function classify(fragment: string): FragmentKind {
  if (VERSION_RE.test(fragment)) return "version";
  if (STAGE_RE.test(fragment)) return "stage";
  if (PART_RE.test(fragment)) return "part";
  return undefined;
}

class OasisBuilder extends BaseBuilder {
  protected defaultIdentifierClass() {
    return OasisIdentifier as unknown as IdentifierStatic;
  }

  protected cast(key: string, value: unknown): unknown {
    if (key !== "original") return value;
    const original = String(value);
    const attrs: Record<string, unknown> = { original };
    const pairs = original.split("-").map((f) => [f, classify(f)] as const);
    const leadEnd = pairs.findIndex(([, kind]) => kind !== undefined);
    const lead = leadEnd === -1 ? pairs : pairs.slice(0, leadEnd);
    const rest = leadEnd === -1 ? [] : pairs.slice(leadEnd);
    const names = (ps: readonly (readonly [string, FragmentKind])[]): string | undefined => {
      const fragments = ps.filter(([, kind]) => kind === undefined).map(([f]) => f);
      return fragments.length === 0 ? undefined : fragments.join("-");
    };
    const firstOf = (kind: Exclude<FragmentKind, undefined>): string | undefined =>
      rest.find(([, k]) => k === kind)?.[0];
    const number = names(lead);
    if (number !== undefined) attrs["number"] = number;
    const version = firstOf("version");
    if (version !== undefined) attrs["version"] = version;
    const stage = firstOf("stage");
    if (stage !== undefined) attrs["stage"] = stage;
    const part = firstOf("part");
    if (part !== undefined) attrs["part"] = part;
    const label = names(rest);
    if (label !== undefined) attrs["label"] = label;
    return attrs;
  }
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeOasisGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new OasisBuilder();
  return {
    parse(input: string): Identifier {
      const tree = parseWire(input);
      if (typeof tree !== "object" || tree === null || Array.isArray(tree)) {
        throw new Error("OASIS: unexpected parse tree");
      }
      return builder.build(tree as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
