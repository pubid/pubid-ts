//! The worker entry for the cen_cenelec flavor (pubid/pubid-ts#236):
//! the same implementation the node entry runs, with the adopted
//! ISO/IEC resolution wired to the worker-safe registry instead of the
//! node barrel. No `node:*` module appears in this graph and no wasm
//! loads — the pure-TS worker engine registers as the substrate runtime,
//! so the entry is synchronous (pubid/pubid-grammar#158).
//!
//!     import { cenCenelecWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/cen_cenelec/worker.js";
//!     const cen = cenCenelecWorkerGrammarImplementation();
//!     cen.parse("EN ISO 11140-3:2009"); // adopted routing → worker iso
//!
//! Pass a resolver to widen or narrow the foreign set.

import type { FlavorImplementation } from "../../conformance/implementation.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import { workerForeignResolver } from "../worker-registry.js";
import * as substrate from "./generated/substrate.js";
import { cenCenelecWorkerRuntime } from "./grammar.worker.js";
import { makeCenCenelecGrammarImplementation } from "./implementation.js";

// Register a fresh substrate runtime per implementation request — the
// worker entry must stay reentrant (no module-scope engine pin in the
// worker graph, where another flavor may register its own).
export function cenCenelecWorkerGrammarImplementation(
  foreign?: ForeignResolver,
): FlavorImplementation {
  substrate.registerRuntime(cenCenelecWorkerRuntime);
  return makeCenCenelecGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
    foreign ?? workerForeignResolver(),
  );
}
