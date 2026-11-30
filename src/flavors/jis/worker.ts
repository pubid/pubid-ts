//! The worker entry for the jis flavor: the same implementation the
//! node entry runs - over the pure-TS worker engine
//! (grammar.worker.ts), registered as the substrate runtime (pubid/
//! pubid-grammar#164), so the node entry and this one share the delta
//! byte for byte. Synchronous, no `node:*` module, no wasm.
//!
//!     import { jisWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/jis/worker.js";
//!     const jis = jisWorkerGrammarImplementation();
//!     jis.parse("JIS X 0208:1997");

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { jisWorkerRuntime } from "./grammar.worker.js";
import { makeJisGrammarImplementation } from "./implementation.js";

// Register a fresh substrate runtime per implementation request - the
// worker entry must stay reentrant (no module-scope engine pin in the
// worker graph, where another flavor may register its own).
export function jisWorkerGrammarImplementation(): FlavorImplementation {
  substrate.registerRuntime(jisWorkerRuntime);
  return makeJisGrammarImplementation(
    (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
  );
}
