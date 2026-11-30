//! The iec node entry: the parse lane is the GENERATED substrate
//! (pubid/pubid-grammar#164) driving the wasm artifact runtime - the
//! baked iec.json is the only parsing input. The hand grammar.ts
//! re-transcription retired from this lane. The semantic delta lives in
//! implementation.ts (the flat-hash builder, the URN machine, the
//! parse-shape rejects), shared byte for byte with the worker entry.

import type { TreeObject } from "../../grammar/engine.js";
import { PubidRuntime } from "../../parg/runtime.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { makeIecGrammarImplementation } from "./implementation.js";

// The generated substrate drives the wasm artifact runtime - registered
// once at module init. Node-only (the runtime walks to the artifacts
// through node:fs); the worker entry registers the pure-TS worker
// engine instead.
substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function iecGrammarImplementation(): FlavorImplementation {
  return makeIecGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
  );
}

export {
  preprocessIec,
  iecToUrn,
  rejectStandaloneDottedSupplement,
  rejectUnrenderableConsolidatedEdition,
} from "./implementation.js";
