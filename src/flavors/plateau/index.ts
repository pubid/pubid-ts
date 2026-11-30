//! The plateau node entry: the parse lane is the GENERATED substrate
//! (pubid/pubid-grammar#158) driving the wasm artifact runtime — the
//! baked plateau.json is the only parsing input, and it now carries the
//! volume face (本編 / 本編＋付録) the hand grammar pre-parsed until the
//! grammar gap was authored (the pubid gem's hand-off
//! pubid__pubid-grammar__plateau-handbook-volume, taken at the fleet
//! pin). The hand entry's combinator re-transcription retired from this
//! lane (the pure-TS port rides the worker entry, grammar.worker.ts).
//! The semantic delta lives in implementation.ts.

import type { TreeObject } from "../../grammar/engine.js";
import { PubidRuntime } from "../../parg/runtime.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { makePlateauGrammarImplementation } from "./implementation.js";

export * from "./model.js";

// The generated substrate drives the wasm artifact runtime — registered
// once at module init. Node-only (the runtime walks to the artifacts
// through node:fs).
substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function plateauGrammarImplementation(): FlavorImplementation {
  return makePlateauGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
  );
}
