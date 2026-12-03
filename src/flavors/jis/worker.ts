//! The worker entry for the jis flavor: the same implementation the
//! node entry runs - over the pure-TS worker engine
//! (grammar.worker.ts). Synchronous, no `node:*` module, no wasm.
//!
//!     import { jisWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/jis/worker.js";
//!     const jis = jisWorkerGrammarImplementation();
//!     jis.parse("JIS X 0208:1997");

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { jisWorkerRuntime } from "./grammar.worker.js";
import { makeJisGrammarImplementation } from "./implementation.js";
import { lazyRuntime, parseBoundWith } from "../../parg/bound.js";

export function jisWorkerGrammarImplementation(): FlavorImplementation {
  const runtime = lazyRuntime(jisWorkerRuntime);
  return makeJisGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
  );
}
