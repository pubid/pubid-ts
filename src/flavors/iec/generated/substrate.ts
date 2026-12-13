//! GENERATED FILE — do not edit. Emitted by pubid-grammar
//! `scripts/codegen` (pubid/pubid-grammar#158) from
//! artifacts/iec.json (checksum
//! sha256:280b4ddfb5820d670379de3c1fdc0f51495ec04039803c243a5b936db6ddecaa, source_hash 8ea7888bbe8fb98345e894b194b73f8e691dc260ec8a5648def696150698f6e8,
//! compiler_version 1.5.1.0).
//!
//! The parse lane runs the baked artifact through the
//! registered parsanol runtime — no grammar is re-transcribed here
//! and the substrate carries no consumer import.
//! The mechanical/semantic split is docs/CODEGEN-SPEC.md; the
//! hand flavor module imports this substrate and carries only
//! the semantic delta (docs/CODEGEN-SPEC.md section 3).

export const FLAVOR = "iec";
export const GRAMMAR = "PubidIec";
export const ENTRY = "identifier";
export const SHAPE = "parsanol-tree/v2";
export const EDITION = 2;
export const ARTIFACT_CHECKSUM = "sha256:280b4ddfb5820d670379de3c1fdc0f51495ec04039803c243a5b936db6ddecaa";
export const SOURCE_HASH = "8ea7888bbe8fb98345e894b194b73f8e691dc260ec8a5648def696150698f6e8";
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
export const BINDINGS: readonly BindingRow[] = [{"capture":"publisher","path":"publisher","type":"string","card":null,"preprocess":null},{"capture":"technical_committee","path":"technical_committee","type":"string","card":null,"preprocess":null},{"capture":"subcommittee","path":"subcommittee","type":"string","card":null,"preprocess":null},{"capture":"wd_number","path":"wd_number","type":"string","card":null,"preprocess":null},{"capture":"wd_language","path":"wd_language","type":"string","card":null,"preprocess":null},{"capture":"wd_stage","path":"wd_stage","type":"string","card":null,"preprocess":null},{"capture":"wp_stage","path":"wp_stage","type":"string","card":null,"preprocess":null},{"capture":"wp_type","path":"wp_type","type":"string","card":null,"preprocess":null},{"capture":"number_with_part","path":"number_with_part","type":"string","card":null,"preprocess":null},{"capture":"supp_number_with_part","path":"supp_number_with_part","type":"string","card":null,"preprocess":null},{"capture":"supp2_number_with_part","path":"supp2_number_with_part","type":"string","card":null,"preprocess":null},{"capture":"trf_org","path":"trf_org","type":"string","card":null,"preprocess":null},{"capture":"stage_iteration","path":"stage_iteration","type":"string","card":null,"preprocess":null},{"capture":"supp_stage_iteration","path":"supp_stage_iteration","type":"string","card":null,"preprocess":null},{"capture":"supp2_stage_iteration","path":"supp2_stage_iteration","type":"string","card":null,"preprocess":null},{"capture":"undated_marker","path":"undated_marker","type":"string","card":null,"preprocess":null},{"capture":"supp_undated_marker","path":"supp_undated_marker","type":"string","card":null,"preprocess":null},{"capture":"supp2_undated_marker","path":"supp2_undated_marker","type":"string","card":null,"preprocess":null},{"capture":"date","path":"date","type":"string","card":null,"preprocess":null},{"capture":"supp_date","path":"supp_date","type":"string","card":null,"preprocess":null},{"capture":"supp2_date","path":"supp2_date","type":"string","card":null,"preprocess":null},{"capture":"edition","path":"edition","type":"string","card":null,"preprocess":null},{"capture":"supp_edition","path":"supp_edition","type":"string","card":null,"preprocess":null},{"capture":"supp2_edition","path":"supp2_edition","type":"string","card":null,"preprocess":null},{"capture":"supplement_type","path":"consolidated_supplements[].supplement_type","type":"string","card":null,"preprocess":null},{"capture":"supplement_number","path":"consolidated_supplements[].supplement_number","type":"string","card":null,"preprocess":null},{"capture":"supplement_year","path":"consolidated_supplements[].supplement_year","type":"string","card":null,"preprocess":null},{"capture":"vap_suffix","path":"vap_suffix","type":"string","card":null,"preprocess":null},{"capture":"database","path":"database","type":"string","card":null,"preprocess":null},{"capture":"type_with_stage","path":"type_with_stage","type":"string","card":null,"preprocess":null},{"capture":"title","path":"title","type":"string","card":null,"preprocess":null},{"capture":"legacy_stage","path":"legacy_stage","type":"string","card":null,"preprocess":null},{"capture":"legacy_supplement_number","path":"legacy_supplement_number","type":"string","card":null,"preprocess":null},{"capture":"legacy_base_number_with_part","path":"legacy_base_number_with_part","type":"string","card":null,"preprocess":null},{"capture":"legacy_base_number","path":"legacy_base_number","type":"string","card":null,"preprocess":null},{"capture":"legacy_base_part","path":"legacy_base_part","type":"string","card":null,"preprocess":null},{"capture":"legacy_copublisher","path":"legacy_copublisher","type":"string","card":null,"preprocess":null},{"capture":"supp_type_with_stage","path":"supp_type_with_stage","type":"string","card":null,"preprocess":null},{"capture":"supp2_type_with_stage","path":"supp2_type_with_stage","type":"string","card":null,"preprocess":null},{"capture":"type_with_stage_fr","path":"type_with_stage_fr","type":"string","card":null,"preprocess":null},{"capture":"fragment_type","path":"fragment_type","type":"string","card":null,"preprocess":null},{"capture":"fragment_number","path":"fragment_number","type":"string","card":null,"preprocess":null},{"capture":"sheet_number","path":"sheet_number","type":"string","card":null,"preprocess":null},{"capture":"sheet_year","path":"sheet_year","type":"string","card":null,"preprocess":null},{"capture":"all_parts","path":"all_parts","type":"string","card":null,"preprocess":null},{"capture":"languages","path":"languages","type":"string","card":null,"preprocess":null},{"capture":"copublisher","path":"copublishers[].copublisher","type":"string","card":null,"preprocess":null}];

/** M2 — the wire keys (the declared paths), declaration order. */
export const WIRE_KEYS = ["publisher","technical_committee","subcommittee","wd_number","wd_language","wd_stage","wp_stage","wp_type","number_with_part","supp_number_with_part","supp2_number_with_part","trf_org","stage_iteration","supp_stage_iteration","supp2_stage_iteration","undated_marker","supp_undated_marker","supp2_undated_marker","date","supp_date","supp2_date","edition","supp_edition","supp2_edition","consolidated_supplements[].supplement_type","consolidated_supplements[].supplement_number","consolidated_supplements[].supplement_year","vap_suffix","database","type_with_stage","title","legacy_stage","legacy_supplement_number","legacy_base_number_with_part","legacy_base_number","legacy_base_part","legacy_copublisher","supp_type_with_stage","supp2_type_with_stage","type_with_stage_fr","fragment_type","fragment_number","sheet_number","sheet_year","all_parts","languages","copublishers[].copublisher"] as const;

/** M3 — the render-face order. No render spec is declared; this is the capture declaration order and the joins stay hand-side. */
export const RENDER_FACES = ["publisher","technical_committee","subcommittee","wd_number","wd_language","wd_stage","wp_stage","wp_type","number_with_part","supp_number_with_part","supp2_number_with_part","trf_org","stage_iteration","supp_stage_iteration","supp2_stage_iteration","undated_marker","supp_undated_marker","supp2_undated_marker","date","supp_date","supp2_date","edition","supp_edition","supp2_edition","supplement_type","supplement_number","supplement_year","vap_suffix","database","type_with_stage","title","legacy_stage","legacy_supplement_number","legacy_base_number_with_part","legacy_base_number","legacy_base_part","legacy_copublisher","supp_type_with_stage","supp2_type_with_stage","type_with_stage_fr","fragment_type","fragment_number","sheet_number","sheet_year","all_parts","languages","copublisher"] as const;
/** The declared render spec variants, executable via renderBound(). */
export const RENDER_FACES_DECLARED = [] as const;
/** M4 — the declared derive (URN) template, or null when the
 * flavor declares none (composition stays hand-side). */
export const URN_TEMPLATE: string | null = null;
/** The declared derive spec names, executable via deriveBound(). */
export const DERIVE_DECLARED = [] as const;

/** The artifact's ordered-choice advisories (lint), verbatim —
 * ordering is semantic in an ordered-choice grammar. */
export const ORDER_WARNINGS = ["rule dash: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule organization: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule organization: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule organization: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule organization: branches 4 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule organization: branches 4 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule organization: branches 6 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule organization: branches 7 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule tc_type: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule technical_group: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule wp_number: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule number: branches 1 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule number: branches 2 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule number: branches 3 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule number: branches 4 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule vap_code: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule vap_code: branches 6 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule edition_str: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule edition_str: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule edition_str: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule edition_str: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule edition_str: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule edition_str: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule supp_edition_str: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule supp_edition_str: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule supp_edition_str: branches 1 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule supp_edition_str: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule supp_edition_str: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule supp_edition_str: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule guide_prefix: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule legacy_dam_token: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 2 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 1 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 3 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 2 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 4 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 3 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 5 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 4 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 6 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 5 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 7 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 6 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 7 and 8 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 7 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 7 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 7 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 7 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 7 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 7 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 8 and 9 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 8 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 8 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 8 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 8 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 8 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 9 and 10 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 9 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 9 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 9 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 9 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 10 and 11 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 10 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 10 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 10 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 11 and 12 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 11 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 11 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 12 and 13 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 12 and 14 are order-dependent (shared first bytes; ordered choice is decisive)","rule identifier: branches 13 and 14 are order-dependent (shared first bytes; ordered choice is decisive)"] as const;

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
