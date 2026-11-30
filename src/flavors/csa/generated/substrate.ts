//! GENERATED FILE — do not edit. Emitted by pubid-grammar
//! `scripts/codegen` (pubid/pubid-grammar#158) from
//! artifacts/csa.json (checksum
//! sha256:e888d145cfa9c4d0470be66a17c7a3b017320cba3e5ea550dc3eb480b79c24a7, source_hash 34c316c642076e1d45ebe5cca7462303856c43bf1b4c0c50b748800fc4b25720,
//! compiler_version 1.5.1.0).
//!
//! The parse lane runs the baked artifact through the
//! registered parsanol runtime — no grammar is re-transcribed here
//! and the substrate carries no consumer import.
//! The mechanical/semantic split is docs/CODEGEN-SPEC.md; the
//! hand flavor module imports this substrate and carries only
//! the semantic delta (docs/CODEGEN-SPEC.md section 3).

export const FLAVOR = "csa";
export const GRAMMAR = "PubidCsa";
export const ENTRY = "identifier";
export const SHAPE = "parsanol-tree/v2";
export const EDITION = 2;
export const ARTIFACT_CHECKSUM = "sha256:e888d145cfa9c4d0470be66a17c7a3b017320cba3e5ea550dc3eb480b79c24a7";
export const SOURCE_HASH = "34c316c642076e1d45ebe5cca7462303856c43bf1b4c0c50b748800fc4b25720";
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
export const BINDINGS: readonly BindingRow[] = [{"capture":"has_publisher","path":"has_publisher","type":"string","card":null,"preprocess":null},{"capture":"code","path":"code","type":"string","card":null,"preprocess":null},{"capture":"no_notation","path":"no_notation","type":"string","card":null,"preprocess":null},{"capture":"no_number","path":"no_number","type":"string","card":null,"preprocess":null},{"capture":"year_prefix","path":"year_prefix","type":"string","card":null,"preprocess":null},{"capture":"colon_format","path":"colon_format","type":"string","card":null,"preprocess":null},{"capture":"year","path":"year","type":"string","card":null,"preprocess":null},{"capture":"dash_format","path":"dash_format","type":"string","card":null,"preprocess":null},{"capture":"amendment_number","path":"amendment_number","type":"string","card":null,"preprocess":null},{"capture":"amendment_year","path":"amendment_year","type":"string","card":null,"preprocess":null},{"capture":"series_prefix","path":"series_prefix","type":"string","card":null,"preprocess":null},{"capture":"series_type","path":"series_type","type":"string","card":null,"preprocess":null},{"capture":"cec_part","path":"cec_part","type":"string","card":null,"preprocess":null},{"capture":"adoption_pub","path":"adoption_pub","type":"string","card":null,"preprocess":null},{"capture":"adoption_org","path":"adoption_org","type":"string","card":null,"preprocess":null},{"capture":"iso_type","path":"iso_type","type":"string","card":null,"preprocess":null},{"capture":"adoption_number","path":"adoption_number","type":"string","card":null,"preprocess":null},{"capture":"adoption_org_with_type","path":"adoption_org_with_type","type":"string","card":null,"preprocess":null},{"capture":"adoption_year_sep","path":"adoption_year_sep","type":"string","card":null,"preprocess":null},{"capture":"adoption_year","path":"adoption_year","type":"string","card":null,"preprocess":null},{"capture":"adoption_amendment","path":"adoption_amendment","type":"string","card":null,"preprocess":null},{"capture":"adoption_amendment_year","path":"adoption_amendment_year","type":"string","card":null,"preprocess":null},{"capture":"series","path":"series","type":"string","card":null,"preprocess":null},{"capture":"plus_separator","path":"plus_separator","type":"string","card":null,"preprocess":null},{"capture":"reaffirmation_4digit","path":"reaffirmation_4digit","type":"string","card":null,"preprocess":null},{"capture":"reaffirmation_2digit","path":"reaffirmation_2digit","type":"string","card":null,"preprocess":null},{"capture":"comma_separator","path":"comma_separator","type":"string","card":null,"preprocess":null},{"capture":"package_portion","path":"package_portion","type":"string","card":null,"preprocess":null},{"capture":"part_code","path":"csa_code_part[].part_code","type":"string","card":null,"preprocess":null},{"capture":"part_year","path":"csa_code_part[].part_year","type":"string","card":null,"preprocess":null},{"capture":"part_colon_format","path":"csa_code_part[].part_colon_format","type":"string","card":null,"preprocess":null},{"capture":"part_dash_format","path":"csa_code_part[].part_dash_format","type":"string","card":null,"preprocess":null},{"capture":"part_year_prefix","path":"csa_code_part[].part_year_prefix","type":"string","card":null,"preprocess":null},{"capture":"part_no_notation","path":"csa_code_part[].part_no_notation","type":"string","card":null,"preprocess":null},{"capture":"part_no_number","path":"csa_code_part[].part_no_number","type":"string","card":null,"preprocess":null},{"capture":"part_series","path":"part_series","type":"string","card":null,"preprocess":null},{"capture":"part_series_prefix","path":"part_series_prefix","type":"string","card":null,"preprocess":null},{"capture":"part_has_publisher","path":"csa_code_part[].part_has_publisher","type":"string","card":null,"preprocess":null}];

/** M2 — the wire keys (the declared paths), declaration order. */
export const WIRE_KEYS = ["has_publisher","code","no_notation","no_number","year_prefix","colon_format","year","dash_format","amendment_number","amendment_year","series_prefix","series_type","cec_part","adoption_pub","adoption_org","iso_type","adoption_number","adoption_org_with_type","adoption_year_sep","adoption_year","adoption_amendment","adoption_amendment_year","series","plus_separator","reaffirmation_4digit","reaffirmation_2digit","comma_separator","package_portion","csa_code_part[].part_code","csa_code_part[].part_year","csa_code_part[].part_colon_format","csa_code_part[].part_dash_format","csa_code_part[].part_year_prefix","csa_code_part[].part_no_notation","csa_code_part[].part_no_number","part_series","part_series_prefix","csa_code_part[].part_has_publisher"] as const;

/** M3 — the render-face order. No render spec is declared; this is the capture declaration order and the joins stay hand-side. */
export const RENDER_FACES = ["has_publisher","code","no_notation","no_number","year_prefix","colon_format","year","dash_format","amendment_number","amendment_year","series_prefix","series_type","cec_part","adoption_pub","adoption_org","iso_type","adoption_number","adoption_org_with_type","adoption_year_sep","adoption_year","adoption_amendment","adoption_amendment_year","series","plus_separator","reaffirmation_4digit","reaffirmation_2digit","comma_separator","package_portion","part_code","part_year","part_colon_format","part_dash_format","part_year_prefix","part_no_notation","part_no_number","part_series","part_series_prefix","part_has_publisher"] as const;
/** The declared render spec variants, executable via renderBound(). */
export const RENDER_FACES_DECLARED = [] as const;
/** M4 — the declared derive (URN) template, or null when the
 * flavor declares none (composition stays hand-side). */
export const URN_TEMPLATE: string | null = null;
/** The declared derive spec names, executable via deriveBound(). */
export const DERIVE_DECLARED = [] as const;

/** The artifact's ordered-choice advisories (lint), verbatim —
 * ordering is semantic in an ordered-choice grammar. */
export const ORDER_WARNINGS = ["rule code_c_tail: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule code_c_tail: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule code_c_tail: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule cec_part: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule cec_part: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule cec_part: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule cec_part: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule cec_part: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule cec_part: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule trailing_block: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule trailing_block: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule trailing_block: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule trailing_block_part: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule trailing_block_part: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule trailing_block_part: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 7 and 8 are order-dependent (shared first bytes; ordered choice is decisive)"] as const;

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
