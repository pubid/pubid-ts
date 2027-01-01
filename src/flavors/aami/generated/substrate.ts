//! GENERATED FILE — do not edit. Emitted by pubid-grammar
//! `scripts/codegen` (pubid/pubid-grammar#158) from
//! artifacts/aami.json (checksum
//! sha256:828db54d30202560c8cc9936854639dbd649eec49331e4c11cc35edec355a788, source_hash d3de036c3f603cbb3d010c915e68d0f180401ae2442d36255e1d76d568662e49,
//! compiler_version 1.5.1.0).
//!
//! The parse lane runs the baked artifact through the
//! registered parsanol runtime — no grammar is re-transcribed here
//! and the substrate carries no consumer import.
//! The mechanical/semantic split is docs/CODEGEN-SPEC.md; the
//! hand flavor module imports this substrate and carries only
//! the semantic delta (docs/CODEGEN-SPEC.md section 3).

export const FLAVOR = "aami";
export const GRAMMAR = "PubidAami";
export const ENTRY = "identifier";
export const SHAPE = "parsanol-tree/v2";
export const EDITION = 2;
export const ARTIFACT_CHECKSUM = "sha256:828db54d30202560c8cc9936854639dbd649eec49331e4c11cc35edec355a788";
export const SOURCE_HASH = "d3de036c3f603cbb3d010c915e68d0f180401ae2442d36255e1d76d568662e49";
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
export const BINDINGS: readonly BindingRow[] = [{"capture":"publisher","path":"publisher","type":"string","card":null,"preprocess":null},{"capture":"copublisher","path":"copublishers[].copublisher","type":"string","card":null,"preprocess":null},{"capture":"accreditor","path":"accreditors[].accreditor","type":"string","card":null,"preprocess":null},{"capture":"series","path":"series","type":"string","card":null,"preprocess":null},{"capture":"number","path":"number","type":"string","card":null,"preprocess":null},{"capture":"ps_marker","path":"ps_marker","type":"string","card":null,"preprocess":null},{"capture":"year","path":"year","type":"string","card":null,"preprocess":null},{"capture":"reaffirmation","path":"reaffirmation","type":"string","card":null,"preprocess":null},{"capture":"amendment_separator","path":"amendments[].amendment_separator","type":"string","card":null,"preprocess":null},{"capture":"amendment_kind","path":"amendments[].amendment_kind","type":"string","card":null,"preprocess":null},{"capture":"amendment_number","path":"amendments[].amendment_number","type":"string","card":null,"preprocess":null},{"capture":"amendment_year","path":"amendments[].amendment_year","type":"string","card":null,"preprocess":null},{"capture":"amendment_reaffirmation","path":"amendments[].amendment_reaffirmation","type":"string","card":null,"preprocess":null},{"capture":"variant","path":"variant","type":"string","card":null,"preprocess":null},{"capture":"adoption","path":"adoption","type":"string","card":null,"preprocess":null},{"capture":"corrigendum","path":"corrigendum","type":"string","card":null,"preprocess":null},{"capture":"amendments_note","path":"amendments_note","type":"string","card":null,"preprocess":null},{"capture":"historical","path":"historical","type":"string","card":null,"preprocess":null}];

/** M2 — the wire keys (the declared paths), declaration order. */
export const WIRE_KEYS = ["publisher","copublishers[].copublisher","accreditors[].accreditor","series","number","ps_marker","year","reaffirmation","amendments[].amendment_separator","amendments[].amendment_kind","amendments[].amendment_number","amendments[].amendment_year","amendments[].amendment_reaffirmation","variant","adoption","corrigendum","amendments_note","historical"] as const;

/** M3 — the render-face order. No render spec is declared; this is the capture declaration order and the joins stay hand-side. */
export const RENDER_FACES = ["publisher","copublisher","accreditor","series","number","ps_marker","year","reaffirmation","amendment_separator","amendment_kind","amendment_number","amendment_year","amendment_reaffirmation","variant","adoption","corrigendum","amendments_note","historical"] as const;
/** The declared render spec variants, executable via renderBound(). */
export const RENDER_FACES_DECLARED = [] as const;
/** M4 — the declared derive (URN) template, or null when the
 * flavor declares none (composition stays hand-side). */
export const URN_TEMPLATE: string | null = null;
/** The declared derive spec names, executable via deriveBound(). */
export const DERIVE_DECLARED = [] as const;

/** The artifact's ordered-choice advisories (lint), verbatim —
 * ordering is semantic in an ordered-choice grammar. */
export const ORDER_WARNINGS = ["rule reaffirmation: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 1 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 1 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 1 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 2 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 2 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 2 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 3 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 3 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 3 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 4 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 4 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 4 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 5 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 5 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule reaffirmation: branches 6 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule variant_word: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule variant_word: branches 4 and 5 are order-dependent (shared first bytes; ordered choice is decisive)"] as const;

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
