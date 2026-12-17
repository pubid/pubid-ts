//! The worker entry for the ansi flavor (relaton-api-js#188): the same
//! implementation and the same baked artifact the node entry runs, over
//! parsanol's browser engine. No node:* module appears in this graph,
//! and the entry bundles only the ansi artifact. The ieee worker entry
//! uses it for the ANSI side of an adoption ("IEEE Std 144-1971 (ANSI
//! C37.24-1971)"), as the node router uses the ansi node entry.
//!
//!     import { ansiWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/ansi/worker.js";
//!     const ansi = await ansiWorkerGrammarImplementation(wasmOrUrl);
//!     ansi.parse("ANSI C37.24-1971");

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import artifact from "../../parg/artifacts/ansi.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeAnsiGrammarImplementation } from "./implementation.js";

export async function ansiWorkerGrammarImplementation(
  wasm?: WorkerWasmInput,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeAnsiGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
  );
}
