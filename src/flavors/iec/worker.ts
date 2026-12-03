//! The worker entry for the iec flavor: the same implementation the
//! node entry runs - over the pure-TS worker engine
//! (grammar.worker.ts). Synchronous, no `node:*` module, no wasm.
//!
//!     import { iecWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/iec/worker.js";
//!     const iec = iecWorkerGrammarImplementation();
//!     iec.parse("IEC 60050");

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { iecWorkerRuntime } from "./grammar.worker.js";
import { makeIecGrammarImplementation } from "./implementation.js";
import { lazyRuntime, parseBoundWith } from "../../parg/bound.js";

export function iecWorkerGrammarImplementation(): FlavorImplementation {
  const runtime = lazyRuntime(iecWorkerRuntime);
  return makeIecGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
  );
}
