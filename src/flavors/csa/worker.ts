//! The worker entry for the csa flavor (pubid/pubid-ts#236): the same
//! implementation the node entry runs, with the adopted ISO/IEC
//! resolution wired to the worker-safe registry instead of the node
//! barrel. No `node:*` module appears in this graph and no wasm loads
//! — the entry is synchronous (pubid/pubid-grammar#158).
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
import { lazyRuntime, parseBoundWith } from "../../parg/bound.js";

export function csaWorkerGrammarImplementation(
  foreign?: ForeignResolver,
): FlavorImplementation {
  const runtime = lazyRuntime(csaWorkerRuntime);
  return makeCsaGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
    foreign ?? workerForeignResolver(),
  );
}
