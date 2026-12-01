//! The worker entry for the iana flavor (relaton-api-js#188): the same
//! implementation and the same baked artifact the node entry runs, over
//! parsanol's browser engine instead of the node:fs loader. No node:*
//! module appears in this graph, and the entry bundles only the iana
//! artifact. The wasm engine loads lazily, once per isolate: the first
//! worker entry call pays the ~2.7 MB fetch/instantiate; the parse
//! calls stay synchronous after the await.
//!
//!     import { ianaWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/iana/worker.js";
//!     const iana = await ianaWorkerGrammarImplementation(wasmOrUrl);
//!     iana.parse("IANA _6lowpan-parameters");
//!
//! The wasm argument is whatever `parsanol/browser`'s `initialize()`
//! takes: an R2/CDN URL, a CompiledWasm module (wrangler
//! `rules = [{ type = "CompiledWasm", ... }]`), or raw bytes.

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import artifact from "../../parg/artifacts/iana.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeIanaGrammarImplementation } from "./implementation.js";

export async function ianaWorkerGrammarImplementation(
  wasm?: WorkerWasmInput,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeIanaGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
  );
}
