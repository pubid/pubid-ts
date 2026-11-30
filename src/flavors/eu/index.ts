//! The eu node entry: the parse lane is the GENERATED substrate
//! (pubid/pubid-grammar#158) driving the wasm artifact runtime — the
//! baked eu.json is the only parsing input. The hand entry's direct
//! `PubidRuntime.load("eu")` retired from this lane; the substrate's
//! runtime registration is the same node-only import graph the lane
//! always had (eu stays outside the worker registry, as before). The
//! semantic delta lives in implementation.ts.

import type { TreeObject } from "../../grammar/engine.js";
import { PubidRuntime } from "../../parg/runtime.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { makeEuGrammarImplementation } from "./implementation.js";

export * from "./model.js";

// The generated substrate drives the wasm artifact runtime — registered
// once at module init. Node-only (the runtime walks to the artifacts
// through node:fs).
substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function euGrammarImplementation(): FlavorImplementation {
  return makeEuGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
  );
}
