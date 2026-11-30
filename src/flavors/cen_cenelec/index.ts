//! The cen_cenelec node entry: the parse lane is the GENERATED substrate
//! (pubid/pubid-grammar#162, wave 3) driving the wasm artifact runtime —
//! the baked cen_cenelec.json is the only parsing input. The hand
//! grammar.ts re-transcription retired from this lane. The semantic
//! delta lives in implementation.ts, shared byte for byte with the
//! worker entry.

import type { TreeObject } from "../../grammar/engine.js";
import { PubidRuntime } from "../../parg/runtime.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { makeCenCenelecGrammarImplementation } from "./implementation.js";

// The generated substrate drives the wasm artifact runtime — registered
// once at module init. Node-only (the runtime walks to the artifacts
// through node:fs); the worker entry registers the pure-TS worker
// engine instead.
substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function cenCenelecGrammarImplementation(
  resolveForeign: ForeignResolver,
): FlavorImplementation {
  return makeCenCenelecGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
    resolveForeign,
  );
}

export { buildCenIdentifier } from "./implementation.js";
