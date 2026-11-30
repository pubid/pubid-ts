//! The worker entry for the evs flavor (pubid/pubid-ts#236): the same
//! implementation the node entry runs — the EVS builder composes the
//! CEN/CENELEC one for the national adoptions — with the foreign
//! resolution wired to the worker-safe registry instead of the node
//! barrel. No `node:*` module appears in this graph and no wasm loads
//! — the pure-TS worker engine registers as the substrate runtime, so
//! the entry is synchronous (pubid/pubid-grammar#158).
//!
//!     import { evsWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/evs/worker.js";
//!     const evs = evsWorkerGrammarImplementation();
//!     evs.parse("EVS-EN ISO 14001:2026"); // adoption → worker cen → worker iso
//!
//! Pass a resolver to widen or narrow the foreign set.

import type { FlavorImplementation } from "../../conformance/implementation.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import { workerForeignResolver } from "../worker-registry.js";
import * as substrate from "./generated/substrate.js";
import { evsWorkerRuntime } from "./grammar.worker.js";
import { makeEvsGrammarImplementation } from "./implementation.js";

// Register a fresh substrate runtime per implementation request — the
// worker entry must stay reentrant (no module-scope engine pin in the
// worker graph, where another flavor may register its own).
export function evsWorkerGrammarImplementation(
  foreign?: ForeignResolver,
): FlavorImplementation {
  substrate.registerRuntime(evsWorkerRuntime);
  return makeEvsGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
    foreign ?? workerForeignResolver(),
  );
}
