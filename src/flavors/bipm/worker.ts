//! The worker entry for the bipm flavor: the same implementation the
//! node entry runs — over the pure-TS worker engine
//! (grammar.worker.ts). Synchronous, no `node:*` module, no wasm.
//!
//!     import { bipmWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/bipm/worker.js";
//!     const bipm = bipmWorkerGrammarImplementation();
//!     bipm.parse("CGPM 26th Meeting (2018)");

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { bipmWorkerRuntime } from "./grammar.worker.js";
import { makeBipmGrammarImplementation } from "./implementation.js";
import { lazyRuntime, parseBoundWith } from "../../parg/bound.js";

export function bipmWorkerGrammarImplementation(): FlavorImplementation {
  const runtime = lazyRuntime(bipmWorkerRuntime);
  return makeBipmGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
  );
}
