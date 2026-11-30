//! GENERATED FILE — do not edit. Emitted by pubid-grammar
//! `scripts/codegen` (pubid/pubid-grammar#158) from
//! artifacts/ashrae.json (checksum
//! sha256:45662d5b142a9409250b538902aabf114f43c7adac8cf7b77933779a0aaa41c3, source_hash f243f40eaf76dd9515c112d51b386bc5463c5f0b2c467675b4d56c26be2ac789,
//! compiler_version 1.5.1.0).
//!
//! The parse lane runs the baked artifact through the
//! registered parsanol runtime — no grammar is re-transcribed here
//! and the substrate carries no consumer import.
//! The mechanical/semantic split is docs/CODEGEN-SPEC.md; the
//! hand flavor module imports this substrate and carries only
//! the semantic delta (docs/CODEGEN-SPEC.md section 3).

export const FLAVOR = "ashrae";
export const GRAMMAR = "PubidAshrae";
export const ENTRY = "identifier";
export const SHAPE = "parsanol-tree/v2";
export const EDITION = 2;
export const ARTIFACT_CHECKSUM = "sha256:45662d5b142a9409250b538902aabf114f43c7adac8cf7b77933779a0aaa41c3";
export const SOURCE_HASH = "f243f40eaf76dd9515c112d51b386bc5463c5f0b2c467675b4d56c26be2ac789";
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
export const BINDINGS: readonly BindingRow[] = [{"capture":"publisher","path":"publisher","type":"string","card":null,"preprocess":null},{"capture":"type","path":"type","type":"string","card":null,"preprocess":null},{"capture":"code","path":"code","type":"string","card":null,"preprocess":null},{"capture":"year","path":"year","type":"string","card":null,"preprocess":null},{"capture":"suffix","path":"suffix","type":"string","card":null,"preprocess":null},{"capture":"reaffirmed","path":"reaffirmed","type":"string","card":null,"preprocess":null},{"capture":"copublisher","path":"copublisher","type":"string","card":null,"preprocess":null},{"capture":"additional_copublisher","path":"additional_copublisher","type":"raw","card":null,"preprocess":null},{"capture":"addendum_code","path":"addendum_code","type":"string","card":null,"preprocess":null},{"capture":"month","path":"month","type":"string","card":null,"preprocess":null},{"capture":"day","path":"day","type":"string","card":null,"preprocess":null},{"capture":"errata_year","path":"errata_year","type":"string","card":null,"preprocess":null},{"capture":"numeric_date","path":"numeric_date","type":"string","card":null,"preprocess":null},{"capture":"errata_keyword","path":"errata_keyword","type":"string","card":null,"preprocess":null},{"capture":"optional_suffixes","path":"optional_suffixes","type":"string","card":null,"preprocess":null},{"capture":"package_description","path":"package_description","type":"string","card":null,"preprocess":null},{"capture":"package_year","path":"package_year","type":"string","card":null,"preprocess":null},{"capture":"target_year","path":"target_year","type":"string","card":null,"preprocess":null},{"capture":"base_publisher","path":"base_publisher","type":"string","card":null,"preprocess":null},{"capture":"interpretation_keyword","path":"interpretation_keyword","type":"string","card":null,"preprocess":null},{"capture":"addenda_keyword","path":"addenda_keyword","type":"string","card":null,"preprocess":null},{"capture":"addendum_keyword","path":"addendum_keyword","type":"string","card":null,"preprocess":null},{"capture":"addendum_date","path":"addendum_date","type":"raw","card":null,"preprocess":null},{"capture":"errata_on_addendum","path":"errata_on_addendum","type":"raw","card":null,"preprocess":null},{"capture":"base","path":"base","type":"raw","card":null,"preprocess":null},{"capture":"code_with_year","path":"code_with_year","type":"raw","card":null,"preprocess":null},{"capture":"errata_date","path":"errata_date","type":"raw","card":null,"preprocess":null},{"capture":"interpretation_identifier","path":"interpretation_identifier","type":"raw","card":null,"preprocess":null},{"capture":"combined_addenda","path":"combined_addenda","type":"raw","card":null,"preprocess":null},{"capture":"addenda_package","path":"addenda_package","type":"raw","card":null,"preprocess":null},{"capture":"publisher_addendum","path":"publisher_addendum","type":"raw","card":null,"preprocess":null},{"capture":"publisher_base_addendum","path":"publisher_base_addendum","type":"raw","card":null,"preprocess":null},{"capture":"publisher_addendum_copublisher","path":"publisher_addendum_copublisher","type":"raw","card":null,"preprocess":null},{"capture":"publisher_addendum_copublisher_no_type","path":"publisher_addendum_copublisher_no_type","type":"raw","card":null,"preprocess":null},{"capture":"addendum_no_type","path":"addendum_no_type","type":"raw","card":null,"preprocess":null},{"capture":"addendum","path":"addendum","type":"raw","card":null,"preprocess":null},{"capture":"standard_addendum","path":"standard_addendum","type":"raw","card":null,"preprocess":null}];

/** M2 — the wire keys (the declared paths), declaration order. */
export const WIRE_KEYS = ["publisher","type","code","year","suffix","reaffirmed","copublisher","additional_copublisher","addendum_code","month","day","errata_year","numeric_date","errata_keyword","optional_suffixes","package_description","package_year","target_year","base_publisher","interpretation_keyword","addenda_keyword","addendum_keyword","addendum_date","errata_on_addendum","base","code_with_year","errata_date","interpretation_identifier","combined_addenda","addenda_package","publisher_addendum","publisher_base_addendum","publisher_addendum_copublisher","publisher_addendum_copublisher_no_type","addendum_no_type","addendum","standard_addendum"] as const;

/** M3 — the render-face order. No render spec is declared; this is the capture declaration order and the joins stay hand-side. */
export const RENDER_FACES = ["publisher","type","code","year","suffix","reaffirmed","copublisher","additional_copublisher","addendum_code","month","day","errata_year","numeric_date","errata_keyword","optional_suffixes","package_description","package_year","target_year","base_publisher","interpretation_keyword","addenda_keyword","addendum_keyword","addendum_date","errata_on_addendum","base","code_with_year","errata_date","interpretation_identifier","combined_addenda","addenda_package","publisher_addendum","publisher_base_addendum","publisher_addendum_copublisher","publisher_addendum_copublisher_no_type","addendum_no_type","addendum","standard_addendum"] as const;
/** The declared render spec variants, executable via renderBound(). */
export const RENDER_FACES_DECLARED = [] as const;
/** M4 — the declared derive (URN) template, or null when the
 * flavor declares none (composition stays hand-side). */
export const URN_TEMPLATE: string | null = null;
/** The declared derive spec names, executable via deriveBound(). */
export const DERIVE_DECLARED = [] as const;

/** The artifact's ordered-choice advisories (lint), verbatim —
 * ordering is semantic in an ordered-choice grammar. */
export const ORDER_WARNINGS = ["rule reaffirmed: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmed: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmed: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmed: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmed: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmed: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule month_name: branches 1 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule month_name: branches 1 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule month_name: branches 3 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule month_name: branches 4 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule month_name: branches 6 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_date: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_date: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_date: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_date_and_suffix: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_date_and_suffix: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_date_and_suffix: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_date_and_suffix: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_date_and_suffix: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_date_and_suffix: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_paren_date: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_paren_date: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_paren_date: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_identifier: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_identifier: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule errata_identifier: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 1 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 1 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 1 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 2 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 2 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 2 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 3 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 3 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 3 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 4 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 4 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 4 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 5 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 5 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule combined_addenda_identifier: branches 6 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule addenda_package_identifier: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule addenda_package_identifier: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule addenda_package_identifier: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 1 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 1 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 1 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 1 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 1 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 2 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 2 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 2 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 2 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 2 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 3 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 3 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 3 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 3 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 3 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 4 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 4 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 4 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 4 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 4 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 5 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 5 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 5 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 5 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 6 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 6 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 6 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 7 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 7 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule addendum_identifier: branches 8 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 7 are order-dependent (first set not statically known)","rule identifier: branches 1 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 7 are order-dependent (first set not statically known)","rule identifier: branches 3 and 7 are order-dependent (first set not statically known)","rule identifier: branches 4 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 7 are order-dependent (first set not statically known)","rule identifier: branches 4 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 7 are order-dependent (first set not statically known)","rule identifier: branches 5 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 7 are order-dependent (first set not statically known)","rule identifier: branches 6 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 7 and 8 are order-dependent (first set not statically known)","rule identifier: branches 7 and 9 are order-dependent (first set not statically known)","rule identifier: branches 7 and 10 are order-dependent (first set not statically known)","rule identifier: branches 8 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 8 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 9 and 10 are order-dependent (shared first bytes; ordered choice is decisive)"] as const;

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
