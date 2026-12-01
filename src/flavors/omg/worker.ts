//! The worker entry for the omg flavor (relaton-api-js#188): the same
//! implementation and the same baked artifact the node entry runs, over
//! parsanol's browser engine instead of the node:fs loader. No node:*
//! module appears in this graph, and the entry bundles only the omg
//! artifact. The wasm engine loads lazily, once per isolate: the first
//! worker entry call pays the ~2.7 MB fetch/instantiate; the parse
//! calls stay synchronous after the await.
//!
//!     import { omgWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/omg/worker.js";
//!     const omg = await omgWorkerGrammarImplementation(wasmOrUrl);
//!     omg.parse("OMG AMI4CCM 1.0");
//!
//! The wasm argument is whatever `parsanol/browser`'s `initialize()`
//! takes: an R2/CDN URL, a CompiledWasm module (wrangler
//! `rules = [{ type = "CompiledWasm", ... }]`), or raw bytes.

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import artifact from "../../parg/artifacts/omg.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeOmgGrammarImplementation } from "./implementation.js";

export async function omgWorkerGrammarImplementation(
  wasm?: WorkerWasmInput,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeOmgGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
  );
}
