//! The sae node entry: the parse lane is the GENERATED substrate
//! (pubid/pubid-grammar#158) driving the wasm artifact runtime — the
//! baked sae.json is the only parsing input. This retires the flavor's
//! corpus-mode lookup tier (parse-surface.ts named adobe and sae as the
//! flavors not ported yet; sae now parses open-endedly through its
//! grammar). The semantic delta lives in implementation.ts, shared byte
//! for byte with the worker entry.

import type { TreeObject } from "../../grammar/engine.js";
import { PubidRuntime } from "../../parg/runtime.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { makeSaeGrammarImplementation } from "./implementation.js";

export * from "./model.js";

// The generated substrate drives the wasm artifact runtime — registered
// once at module init. Node-only (the runtime walks to the artifacts
// through node:fs); the worker entry registers the pure-TS worker
// engine instead.
substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function saeGrammarImplementation(): FlavorImplementation {
  return makeSaeGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
  );
}
