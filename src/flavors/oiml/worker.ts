//! The worker entry for the oiml flavor (pubid/pubid-ts#232): the same
//! implementation the node entry runs — over the pure-TS worker engine
//! (grammar.worker.ts), registered as the substrate runtime (pubid/
//! pubid-grammar#164), so the node entry and this one share the delta
//! byte for byte. Synchronous, no `node:*` module, no wasm; its only
//! dependency is the parg-free iso implementation for the co-published
//! side.
//!
//!     import { oimlWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/oiml/worker.js";
//!     const oiml = oimlWorkerGrammarImplementation();
//!     oiml.parse("OIML R 49-1:2024");

import { isoWorkerGrammarImplementation } from "../iso/worker.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { oimlWorkerRuntime } from "./grammar.worker.js";
import { makeOimlGrammarImplementation } from "./implementation.js";

// Register a fresh substrate runtime per implementation request — the
// worker entry must stay reentrant (no module-scope engine pin in the
// worker graph, where another flavor may register its own).
export function oimlWorkerGrammarImplementation(): FlavorImplementation {
  substrate.registerRuntime(oimlWorkerRuntime);
  return makeOimlGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
    (flavor) => (flavor === "iso" ? isoWorkerGrammarImplementation() : undefined),
  );
}
