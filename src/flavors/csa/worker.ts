//! The worker entry for the csa flavor (pubid/pubid-ts#236): the same
//! implementation the node entry runs, with the adopted ISO/IEC
//! resolution wired to the worker-safe registry instead of the node
//! barrel. No `node:*` module appears in this graph and no wasm loads
//! — the pure-TS worker engine registers as the substrate runtime, so
//! the entry is synchronous (pubid/pubid-grammar#158).
//!
//!     import { csaWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/csa/worker.js";
//!     const csa = csaWorkerGrammarImplementation();
//!     csa.parse("CSA ISO/IEC 8824-1:22"); // adopted routing → worker iso/iec
//!
//! Pass a resolver to widen or narrow the foreign set.

import type { FlavorImplementation } from "../../conformance/implementation.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import { workerForeignResolver } from "../worker-registry.js";
import * as substrate from "./generated/substrate.js";
import { csaWorkerRuntime } from "./grammar.worker.js";
import { makeCsaGrammarImplementation } from "./implementation.js";

// Register a fresh substrate runtime per implementation request — the
// worker entry must stay reentrant (no module-scope engine pin in the
// worker graph, where another flavor may register its own).
export function csaWorkerGrammarImplementation(
  foreign?: ForeignResolver,
): FlavorImplementation {
  substrate.registerRuntime(csaWorkerRuntime);
  return makeCsaGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
    foreign ?? workerForeignResolver(),
  );
}
