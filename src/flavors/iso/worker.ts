//! The worker entry for the iso flavor: the same implementation the
//! node entry runs — over the pure-TS worker engine
//! (grammar.worker.ts). Synchronous, no `node:*` module, no wasm.
//!
//!     import { isoWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/iso/worker.js";
//!     const iso = isoWorkerGrammarImplementation();
//!     iso.parse("ISO 8601-1:2019");

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { isoWorkerRuntime } from "./grammar.worker.js";
import { makeIsoGrammarImplementation } from "./implementation.js";
import { lazyRuntime, parseBoundWith } from "../../parg/bound.js";

export function isoWorkerGrammarImplementation(): FlavorImplementation {
  const runtime = lazyRuntime(isoWorkerRuntime);
  return makeIsoGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
  );
}
