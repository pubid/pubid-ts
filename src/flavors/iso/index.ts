//! The iso node entry: the parse lane is the GENERATED substrate
//! (pubid/pubid-grammar#164, the terminal wave) driving the wasm
//! artifact runtime — the baked iso.json is the only parsing input. The
//! hand grammar.ts re-transcription retires from this lane. The
//! semantic delta lives in implementation.ts (the peels, the flat-wire
//! adapter, the builder dispatch and the URN ingestion), shared byte
//! for byte with the worker entry.

import type { TreeObject } from "../../grammar/engine.js";
import { PubidRuntime } from "../../parg/runtime.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { makeIsoGrammarImplementation } from "./implementation.js";

// The generated substrate drives the wasm artifact runtime — registered
// once at module init. Node-only (the runtime walks to the artifacts
// through node:fs); the worker entry registers the pure-TS worker
// engine instead.
substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function isoGrammarImplementation(): FlavorImplementation {
  return makeIsoGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
  );
}
