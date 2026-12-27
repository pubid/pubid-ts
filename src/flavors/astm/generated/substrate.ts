//! GENERATED FILE — do not edit. Emitted by pubid-grammar
//! `scripts/codegen` (pubid/pubid-grammar#158) from
//! artifacts/astm.json (checksum
//! sha256:22e920d33343da6aaa61787aed82486398fdd7e4d7ac09c9c0bc0a92ce9837b2, source_hash a6173b31f03f4f0116217cf051699ef279174e8fefea4503a0c87b155aed5651,
//! compiler_version 1.5.1.0).
//!
//! The parse lane runs the baked artifact through the
//! registered parsanol runtime — no grammar is re-transcribed here
//! and the substrate carries no consumer import.
//! The mechanical/semantic split is docs/CODEGEN-SPEC.md; the
//! hand flavor module imports this substrate and carries only
//! the semantic delta (docs/CODEGEN-SPEC.md section 3).

export const FLAVOR = "astm";
export const GRAMMAR = "PubidAstm";
export const ENTRY = "identifier";
export const SHAPE = "parsanol-tree/v2";
export const EDITION = 2;
export const ARTIFACT_CHECKSUM = "sha256:22e920d33343da6aaa61787aed82486398fdd7e4d7ac09c9c0bc0a92ce9837b2";
export const SOURCE_HASH = "a6173b31f03f4f0116217cf051699ef279174e8fefea4503a0c87b155aed5651";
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
export const BINDINGS: readonly BindingRow[] = [{"capture":"publisher","path":"publisher","type":"string","card":null,"preprocess":null},{"capture":"letter","path":"letter","type":"string","card":null,"preprocess":null},{"capture":"year","path":"year","type":"string","card":null,"preprocess":null},{"capture":"reapproval","path":"reapproval","type":"string","card":null,"preprocess":null},{"capture":"edition_number","path":"edition_number","type":"string","card":null,"preprocess":null},{"capture":"edition_ordinal","path":"edition_ordinal","type":"string","card":null,"preprocess":null},{"capture":"sub_year","path":"sub_year","type":"string","card":null,"preprocess":null},{"capture":"format_suffix","path":"format_suffix","type":"string","card":null,"preprocess":null},{"capture":"supplement","path":"supplement","type":"string","card":null,"preprocess":null},{"capture":"type","path":"type","type":"string","card":null,"preprocess":null},{"capture":"committee","path":"committee","type":"string","card":null,"preprocess":null},{"capture":"number","path":"number","type":"string","card":null,"preprocess":null},{"capture":"tp_designation","path":"tp_designation","type":"string","card":null,"preprocess":null},{"capture":"suffix","path":"suffix","type":"string","card":null,"preprocess":null},{"capture":"subseries","path":"subseries","type":"string","card":null,"preprocess":null},{"capture":"hol_suffix","path":"hol_suffix","type":"string","card":null,"preprocess":null},{"capture":"designation","path":"designation","type":"string","card":null,"preprocess":null},{"capture":"ea_suffix","path":"ea_suffix","type":"string","card":null,"preprocess":null},{"capture":"dvd_suffix","path":"dvd_suffix","type":"string","card":null,"preprocess":null},{"capture":"dual_m","path":"dual_m","type":"string","card":null,"preprocess":null}];

/** M2 — the wire keys (the declared paths), declaration order. */
export const WIRE_KEYS = ["publisher","letter","year","reapproval","edition_number","edition_ordinal","sub_year","format_suffix","supplement","type","committee","number","tp_designation","suffix","subseries","hol_suffix","designation","ea_suffix","dvd_suffix","dual_m"] as const;

/** M3 — the render-face order. No render spec is declared; this is the capture declaration order and the joins stay hand-side. */
export const RENDER_FACES = ["publisher","letter","year","reapproval","edition_number","edition_ordinal","sub_year","format_suffix","supplement","type","committee","number","tp_designation","suffix","subseries","hol_suffix","designation","ea_suffix","dvd_suffix","dual_m"] as const;
/** The declared render spec variants, executable via renderBound(). */
export const RENDER_FACES_DECLARED = [] as const;
/** M4 — the declared derive (URN) template, or null when the
 * flavor declares none (composition stays hand-side). */
export const URN_TEMPLATE: string | null = null;
/** The declared derive spec names, executable via deriveBound(). */
export const DERIVE_DECLARED = [] as const;

/** The artifact's ordered-choice advisories (lint), verbatim —
 * ordering is semantic in an ordered-choice grammar. */
export const ORDER_WARNINGS = ["rule dash: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule dash: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule dash: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule non_hash: branches 1 and 2 are order-dependent (first set not statically known)","rule copublished_code: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 7 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 7 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 8 and 9 are order-dependent (shared first bytes; ordered choice is decisive)"] as const;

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
