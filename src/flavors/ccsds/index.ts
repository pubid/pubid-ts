//! The ccsds node entry: the parse lane is the GENERATED substrate
//! (pubid/pubid-grammar#158) driving the wasm artifact runtime — the
//! baked ccsds.json is the only parsing input (pubid-ts#178 loaded the
//! same artifact through the runtime directly; the substrate replaces
//! that lane). ccsds stays outside the worker registry, as before. The
//! semantic delta lives in implementation.ts.

import type { TreeObject } from "../../grammar/engine.js";
import { PubidRuntime } from "../../parg/runtime.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { makeCcsdsGrammarImplementation } from "./implementation.js";

export * from "./model.js";

// The generated substrate drives the wasm artifact runtime — registered
// once at module init. Node-only (the runtime walks to the artifacts
// through node:fs).
substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function ccsdsGrammarImplementation(): FlavorImplementation {
  return makeCcsdsGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
  );
}
