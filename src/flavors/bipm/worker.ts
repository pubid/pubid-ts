//! The worker entry for the bipm flavor: the same implementation the
//! node entry runs — over the pure-TS worker engine
//! (grammar.worker.ts), registered as the substrate runtime (pubid/
//! pubid-grammar#164), so the node entry and this one share the delta
//! byte for byte. Synchronous, no `node:*` module, no wasm.
//!
//!     import { bipmWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/bipm/worker.js";
//!     const bipm = bipmWorkerGrammarImplementation();
//!     bipm.parse("CGPM 26th Meeting (2018)");

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { bipmWorkerRuntime } from "./grammar.worker.js";
import { makeBipmGrammarImplementation } from "./implementation.js";

// Register a fresh substrate runtime per implementation request — the
// worker entry must stay reentrant (no module-scope engine pin in the
// worker graph, where another flavor may register its own).
export function bipmWorkerGrammarImplementation(): FlavorImplementation {
  substrate.registerRuntime(bipmWorkerRuntime);
  return makeBipmGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
  );
}
