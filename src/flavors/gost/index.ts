//! The gost node entry: the parse lane is the GENERATED substrate
//! (pubid/pubid-grammar#158) driving the wasm artifact runtime — the
//! baked gost.json is the only parsing input. The hand grammar.ts
//! re-transcription retired from this lane. The semantic delta lives in
//! implementation.ts, shared byte for byte with the worker entry.

import type { TreeObject } from "../../grammar/engine.js";
import { PubidRuntime } from "../../parg/runtime.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import * as substrate from "./generated/substrate.js";
import { makeGostGrammarImplementation } from "./implementation.js";

// The generated substrate drives the wasm artifact runtime — registered
// once at module init. Node-only (the runtime walks to the artifacts
// through node:fs); the worker entry registers the pure-TS worker
// engine instead.
substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function gostGrammarImplementation(
  resolveForeign: ForeignResolver,
): FlavorImplementation {
  return makeGostGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
    resolveForeign,
  );
}
