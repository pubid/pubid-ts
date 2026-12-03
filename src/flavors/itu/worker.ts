//! The worker entry for the itu flavor (relaton-api-js#188): the same
//! implementation and the same baked artifact the node entry runs, over
//! parsanol's browser engine instead of the node:fs loader. No node:*
//! module appears in this graph, and the entry bundles only the itu
//! artifact. The wasm engine loads lazily, once per isolate: the first
//! worker entry call pays the ~2.7 MB fetch/instantiate; the parse
//! calls stay synchronous after the await.
//!
//!     import { ituWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/itu/worker.js";
//!     const itu = await ituWorkerGrammarImplementation(wasmOrUrl);
//!     itu.parse("ITU-T X.509 (2019)");
//!
//! The wasm argument is whatever `parsanol/browser`'s `initialize()`
//! takes: an R2/CDN URL, a CompiledWasm module (wrangler
//! `rules = [{ type = "CompiledWasm", ... }]`), or raw bytes.

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import artifact from "../../parg/artifacts/itu.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeItuGrammarImplementation } from "./implementation.js";

export async function ituWorkerGrammarImplementation(
  wasm?: WorkerWasmInput,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeItuGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
  );
}
