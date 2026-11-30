//! GENERATED FILE — do not edit. Emitted by pubid-grammar
//! `scripts/codegen` (pubid/pubid-grammar#158) from
//! artifacts/asme.json (checksum
//! sha256:cc14507eea54adab0b63d0f893970ca1b952bf3891f5f14eb8f0cc468a7b2327, source_hash 1216743cda8b0e28a6f9911ab4aa9d47f5acf2434ccfcb2ab12f80ab1d84066b,
//! compiler_version 1.5.1.0).
//!
//! The parse lane runs the baked artifact through the
//! registered parsanol runtime — no grammar is re-transcribed here
//! and the substrate carries no consumer import.
//! The mechanical/semantic split is docs/CODEGEN-SPEC.md; the
//! hand flavor module imports this substrate and carries only
//! the semantic delta (docs/CODEGEN-SPEC.md section 3).

export const FLAVOR = "asme";
export const GRAMMAR = "PubidAsme";
export const ENTRY = "identifier";
export const SHAPE = "parsanol-tree/v2";
export const EDITION = 2;
export const ARTIFACT_CHECKSUM = "sha256:cc14507eea54adab0b63d0f893970ca1b952bf3891f5f14eb8f0cc468a7b2327";
export const SOURCE_HASH = "1216743cda8b0e28a6f9911ab4aa9d47f5acf2434ccfcb2ab12f80ab1d84066b";
export const COMPILER_VERSION = "1.5.1.0";

/** The artifact's entries; ENTRY is the substrate's parse lane. */
export const ENTRY_NAMES = ["identifier"] as const;

/** One declared binding row (capture → wire path), artifact order. */
export interface BindingRow {
  capture: string;
  path: string;
  type: string;
  card: string | null;
  preprocess: string | null;
}

/** M2 — the declared binding table, in artifact declaration order. */
export const BINDINGS: readonly BindingRow[] = [{"capture":"designator","path":"designator","type":"string","card":null,"preprocess":null},{"capture":"designator_code","path":"designator_code","type":"raw","card":null,"preprocess":null},{"capture":"reaffirmation","path":"reaffirmation","type":"raw","card":null,"preprocess":null},{"capture":"number","path":"number","type":"string","card":null,"preprocess":null},{"capture":"ptc_suffix","path":"ptc_suffix","type":"string","card":null,"preprocess":null},{"capture":"year","path":"year","type":"string","card":null,"preprocess":null},{"capture":"draft_year","path":"draft_year","type":"string","card":null,"preprocess":null},{"capture":"csa_number","path":"csa_number","type":"string","card":null,"preprocess":null},{"capture":"ref_standard","path":"ref_standard","type":"string","card":null,"preprocess":null},{"capture":"revision_note","path":"revision_note","type":"string","card":null,"preprocess":null},{"capture":"language","path":"language","type":"string","card":null,"preprocess":null},{"capture":"handbook","path":"handbook","type":"string","card":null,"preprocess":null},{"capture":"first_publisher","path":"first_publisher","type":"string","card":null,"preprocess":null},{"capture":"first_code","path":"first_code","type":"string","card":null,"preprocess":null},{"capture":"second_publisher","path":"second_publisher","type":"string","card":null,"preprocess":null},{"capture":"joint_publisher","path":"joint_publisher","type":"string","card":null,"preprocess":null}];

/** M2 — the wire keys (the declared paths), declaration order. */
export const WIRE_KEYS = ["designator","designator_code","reaffirmation","number","ptc_suffix","year","draft_year","csa_number","ref_standard","revision_note","language","handbook","first_publisher","first_code","second_publisher","joint_publisher"] as const;

/** M3 — the render-face order. No render spec is declared; this is the capture declaration order and the joins stay hand-side. */
export const RENDER_FACES = ["designator","designator_code","reaffirmation","number","ptc_suffix","year","draft_year","csa_number","ref_standard","revision_note","language","handbook","first_publisher","first_code","second_publisher","joint_publisher"] as const;
/** The declared render spec variants, executable via renderBound(). */
export const RENDER_FACES_DECLARED = [] as const;
/** M4 — the declared derive (URN) template, or null when the
 * flavor declares none (composition stays hand-side). */
export const URN_TEMPLATE: string | null = null;
/** The declared derive spec names, executable via deriveBound(). */
export const DERIVE_DECLARED = [] as const;

/** The artifact's ordered-choice advisories (lint), verbatim —
 * ordering is semantic in an ordered-choice grammar. */
export const ORDER_WARNINGS = ["rule dash: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 1 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 2 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 3 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 4 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 4 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 4 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 5 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 5 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 6 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 7 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 7 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 7 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 7 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 8 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 8 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 8 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 10 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 10 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule roman_numeral: branches 11 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 1 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 1 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 1 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 1 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 1 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 1 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 1 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 1 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 2 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 2 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 2 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 2 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 2 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 2 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 2 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 2 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 3 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 4 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 5 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 5 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 5 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 5 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 5 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 5 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 5 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 6 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 6 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 6 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 6 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 6 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 6 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 7 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 7 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 7 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 7 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 7 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 8 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 8 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 8 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 8 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 9 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 9 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 9 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 10 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 10 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule bpvc_letter: branches 11 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 1 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 1 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 2 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 2 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 3 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 3 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 4 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 4 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 5 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 7 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 7 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 8 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 10 and 25 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 10 and 26 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 11 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 11 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 11 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 12 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 12 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 13 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 15 and 16 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 15 and 17 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 16 and 17 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 18 and 19 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 18 and 20 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 18 and 35 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 19 and 20 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 19 and 35 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 20 and 35 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 22 and 23 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 25 and 26 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 28 and 29 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 30 and 31 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 32 and 33 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 32 and 34 are order-dependent (shared first bytes; ordered choice is decisive)","rule multi_char_code: branches 33 and 34 are order-dependent (shared first bytes; ordered choice is decisive)","rule designator: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule non_rparen: branches 1 and 2 are order-dependent (first set not statically known)","rule non_rbracket: branches 1 and 2 are order-dependent (first set not statically known)","rule standard_body: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule standard_body: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 5 are order-dependent (shared first bytes; ordered choice is decisive)"] as const;

/** The engine surface the substrate drives (structurally the
 * parsanol runtime; declared here so the substrate carries no
 * consumer import and drops into any location unchanged).
 * parseAndBind is the contract; the rest are the engine's
 * declared-artifact services, optional so an alternate engine
 * (the worker's pure-TS lane) can carry parse only. */
export interface SubstrateRuntime {
  parseAndBind(input: string): Record<string, unknown> | null | undefined;
  materialize?(input: string): { entry: string; attributes: Record<string, unknown> } | null | undefined;
  render?(bound: Record<string, unknown>, variant?: string): string;
  derive?(name: string, bound: Record<string, unknown>): string;
  runTests?(): string[];
}

let loadRuntime: (() => SubstrateRuntime) | undefined;
let once: SubstrateRuntime | undefined;
/** The vendor registers its engine once at module init:
 * `registerRuntime(() => PubidRuntime.load(FLAVOR, ENTRY))`. */
export function registerRuntime(load: () => SubstrateRuntime): void {
  loadRuntime = load;
}
/** The checksum-verified runtime over this flavor's artifact. */
export function runtime(): SubstrateRuntime {
  if (loadRuntime === undefined) {
    throw new Error(`${FLAVOR}: substrate runtime not registered — call registerRuntime() at module init`);
  }
  return (once ??= loadRuntime());
}

/** M1+M2 — parse and bind through the artifact. Rejects throw. */
export function parseBound(input: string): Record<string, unknown> {
  const bound = runtime().parseAndBind(input);
  if (bound === null || bound === undefined) {
    throw new Error(`${FLAVOR}: cannot parse ${JSON.stringify(input)}`);
  }
  return bound;
}

/** M2 — the mechanical bound→wire flatten: every capture node
 * ({value, offset, …}) resolves to its value, raw wrappers
 * recurse, arrays map. The declared scalar paths arrive
 * already resolved by the bindings; this normalizes the raw
 * wrappers the model layer reads. */
export function boundToWire(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(boundToWire);
  if (node !== null && typeof node === "object") {
    const record = node as Record<string, unknown>;
    if ("offset" in record && typeof record["value"] === "string") {
      return record["value"];
    }
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(record)) {
      out[key] = boundToWire(value);
    }
    return out;
  }
  return node;
}

/** The schema-driven static view (the artifact's schema, not
 * hand-written model code). Null on reject or when the
 * registered engine carries parse only. */
export function materialize(input: string) {
  return runtime().materialize?.(input) ?? null;
}

/** M3 — the declared renderer (F6). Undefined when the flavor
 * declares no render spec: the joins are semantic, hand-side. */
export function renderBound(bound: Record<string, unknown>): string | undefined {
  if (RENDER_FACES_DECLARED.length === 0) return undefined;
  return runtime().render?.(bound);
}

/** M4 — the declared derive evaluator (the URN template among
 * them). Undefined when the flavor declares none. */
export function deriveBound(name: string, bound: Record<string, unknown>): string | undefined {
  if (!(DERIVE_DECLARED as readonly string[]).includes(name)) return undefined;
  return runtime().derive?.(name, bound);
}

/** M5a — the artifact's embedded tests. Empty list is green. */
export function runEmbeddedTests(): string[] {
  return runtime().runTests?.() ?? [];
}
