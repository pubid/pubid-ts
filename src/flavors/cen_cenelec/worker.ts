//! The worker entry for the cen_cenelec flavor (pubid/pubid-ts#236):
//! the same implementation the node entry runs, with the adopted
//! ISO/IEC resolution wired to the worker-safe registry instead of the
//! node barrel. No `node:*` module appears in this graph and no wasm
//! loads — the entry is synchronous (pubid/pubid-grammar#158).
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
import { lazyRuntime, parseBoundWith } from "../../parg/bound.js";

export function cenCenelecWorkerGrammarImplementation(
  foreign?: ForeignResolver,
): FlavorImplementation {
  const runtime = lazyRuntime(cenCenelecWorkerRuntime);
  return makeCenCenelecGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
    foreign ?? workerForeignResolver(),
  );
}
