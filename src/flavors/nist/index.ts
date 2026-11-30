//! The nist node entry: the parse lane is the GENERATED substrate
//! (pubid/pubid-grammar#164) — the checksum-pinned load and the
//! registered runtime drive every parse; the baked nist.json is the
//! only parsing input. The dead hand grammar.ts re-transcription is
//! gone from the tree. The implementation (./implementation.js) is
//! environment-agnostic; the worker entry (./worker.js) composes the
//! same code over parsanol's browser engine and the bundled artifact
//! (pubid/pubid-ts#232).

import { PubidRuntime } from "../../parg/runtime.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { makeNistGrammarImplementation } from "./implementation.js";

// The generated substrate owns the load: registered once at module
// init, checksum-verified, cached by the substrate itself. Node-only
// (the runtime walks to the artifacts through node:fs); the worker
// entry registers the bundled-artifact runtime instead. The builder
// consumes the artifact's shape service off the same runtime handle —
// the artifact's parseShape tree is what the NIST builder walks, and
// its keys coincide with the declared bound map on every corpus row.
substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function nistGrammarImplementation(): FlavorImplementation {
  return makeNistGrammarImplementation({
    parseShape(input: string): unknown {
      return (substrate.runtime() as unknown as {
        parseShape(input: string): unknown;
      }).parseShape(input);
    },
  });
}
