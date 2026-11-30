//! The worker entry for the itu flavor: the same implementation the
//! node entry runs — over the pure-TS worker engine
//! (grammar.worker.ts), registered as the substrate runtime (pubid/
//! pubid-grammar#164), so the node entry and this one share the delta
//! byte for byte. Synchronous, no `node:*` module, no wasm.
//!
//!     import { ituWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/itu/worker.js";
//!     const itu = ituWorkerGrammarImplementation();
//!     itu.parse("ITU-T OB.101 (2016)");

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { ituWorkerRuntime } from "./grammar.worker.js";
import { makeItuGrammarImplementation } from "./implementation.js";

// Register a fresh substrate runtime per implementation request — the
// worker entry must stay reentrant (no module-scope engine pin in the
// worker graph, where another flavor may register its own).
export function ituWorkerGrammarImplementation(): FlavorImplementation {
  substrate.registerRuntime(ituWorkerRuntime);
  return makeItuGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
  );
}
