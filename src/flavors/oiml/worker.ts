//! The worker entry for the oiml flavor (pubid/pubid-ts#232): the same
//! implementation the node entry runs — over the pure-TS worker engine
//! (grammar.worker.ts). Synchronous, no `node:*` module, no wasm; its only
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
import { lazyRuntime, parseBoundWith } from "../../parg/bound.js";

export function oimlWorkerGrammarImplementation(): FlavorImplementation {
  const runtime = lazyRuntime(oimlWorkerRuntime);
  return makeOimlGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
    (flavor) => (flavor === "iso" ? isoWorkerGrammarImplementation() : undefined),
  );
}
