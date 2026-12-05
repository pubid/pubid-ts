//! GENERATED FILE — do not edit. Emitted by pubid-grammar
//! `scripts/codegen` (pubid/pubid-grammar#158) from
//! artifacts/evs.json (checksum
//! sha256:305ee85b22fd235e83b76651b8c0e5c713a09654b31354a3411e2ef08ccfd794, source_hash dba20570e3f7f0a7e0d145c2bebcb3344131575c7311afac8e754587c161a46b,
//! compiler_version 1.5.1.0).
//!
//! The parse lane runs the baked artifact through the
//! registered parsanol runtime — no grammar is re-transcribed here
//! and the substrate carries no consumer import.
//! The mechanical/semantic split is docs/CODEGEN-SPEC.md; the
//! hand flavor module imports this substrate and carries only
//! the semantic delta (docs/CODEGEN-SPEC.md section 3).

export const FLAVOR = "evs";
export const GRAMMAR = "PubidEvs";
export const ENTRY = "identifier";
export const SHAPE = "parsanol-tree/v2";
export const EDITION = 2;
export const ARTIFACT_CHECKSUM = "sha256:305ee85b22fd235e83b76651b8c0e5c713a09654b31354a3411e2ef08ccfd794";
export const SOURCE_HASH = "dba20570e3f7f0a7e0d145c2bebcb3344131575c7311afac8e754587c161a46b";
export const COMPILER_VERSION = "1.5.1.0";

/** The artifact's entries; ENTRY is the substrate's parse lane. */
export const ENTRY_NAMES = ["cen_cenelec.identifier","identifier"] as const;

/** One declared binding row (capture → wire path), artifact order. */
export interface BindingRow {
  capture: string;
  path: string;
  type: string;
  card: string | null;
  preprocess: string | null;
}

/** M2 — the declared binding table, in artifact declaration order. */
export const BINDINGS: readonly BindingRow[] = [{"capture":"draft_prefix","path":"draft_prefix","type":"string","card":null,"preprocess":null},{"capture":"evs_separator","path":"evs_separator","type":"string","card":null,"preprocess":null},{"capture":"adopted","path":"adopted","type":"raw","card":null,"preprocess":null},{"capture":"intl","path":"intl","type":"raw","card":null,"preprocess":null},{"capture":"plain","path":"plain","type":"raw","card":null,"preprocess":null},{"capture":"evs_amd","path":"evs_amd","type":"raw","card":null,"preprocess":null},{"capture":"evs_cor","path":"evs_cor","type":"raw","card":null,"preprocess":null},{"capture":"na","path":"na","type":"raw","card":null,"preprocess":null}];

/** M2 — the wire keys (the declared paths), declaration order. */
export const WIRE_KEYS = ["draft_prefix","evs_separator","adopted","intl","plain","evs_amd","evs_cor","na"] as const;

/** M3 — the render-face order. No render spec is declared; this is the capture declaration order and the joins stay hand-side. */
export const RENDER_FACES = ["draft_prefix","evs_separator","adopted","intl","plain","evs_amd","evs_cor","na"] as const;
/** The declared render spec variants, executable via renderBound(). */
export const RENDER_FACES_DECLARED = [] as const;
/** M4 — the declared derive (URN) template, or null when the
 * flavor declares none (composition stays hand-side). */
export const URN_TEMPLATE: string | null = null;
/** The declared derive spec names, executable via deriveBound(). */
export const DERIVE_DECLARED = [] as const;

/** The artifact's ordered-choice advisories (lint), verbatim —
 * ordering is semantic in an ordered-choice grammar. */
export const ORDER_WARNINGS = ["rule cen_cenelec.publisher: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule cen_cenelec.publisher: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule cen_cenelec.publisher: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule cen_cenelec.date: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule cen_cenelec.fragment_identifier: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule cen_cenelec.identifier: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)"] as const;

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
