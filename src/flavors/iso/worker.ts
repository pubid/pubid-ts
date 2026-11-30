//! The worker entry for the iso flavor: the same implementation the
//! node entry runs — over the pure-TS worker engine
//! (grammar.worker.ts), registered as the substrate runtime (pubid/
//! pubid-grammar#164), so the node entry and this one share the delta
//! byte for byte. Synchronous, no `node:*` module, no wasm.
//!
//!     import { isoWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/iso/worker.js";
//!     const iso = isoWorkerGrammarImplementation();
//!     iso.parse("ISO 8601-1:2019");

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { isoWorkerRuntime } from "./grammar.worker.js";
import { makeIsoGrammarImplementation } from "./implementation.js";

// Register a fresh substrate runtime per implementation request - the
// worker entry must stay reentrant (no module-scope engine pin in the
// worker graph, where another flavor may register its own).
export function isoWorkerGrammarImplementation(): FlavorImplementation {
  substrate.registerRuntime(isoWorkerRuntime);
  return makeIsoGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
  );
}
