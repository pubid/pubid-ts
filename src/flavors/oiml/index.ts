//! The oiml node entry: the parse lane is the GENERATED substrate
//! (pubid/pubid-grammar#164) driving the wasm artifact runtime — the
//! baked oiml.json is the only parsing input. The hand grammar.ts
//! re-transcription retired from this lane. The semantic delta lives in
//! implementation.ts, shared byte for byte with the worker entry; the
//! co-published side routes through the grammar barrel, exactly as the
//! barrel's oiml entry always has.

import type { TreeObject } from "../../grammar/engine.js";
import { PubidRuntime } from "../../parg/runtime.js";
import { grammarImplementation } from "../index.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { makeOimlGrammarImplementation } from "./implementation.js";

// The generated substrate drives the wasm artifact runtime — registered
// once at module init. Node-only (the runtime walks to the artifacts
// through node:fs); the worker entry registers the pure-TS worker
// engine instead.
substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function oimlGrammarImplementation(): FlavorImplementation {
  return makeOimlGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
    (flavor) => grammarImplementation(flavor),
  );
}
