import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import artifact from "../../parg/artifacts/ccsds.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeCcsdsGrammarImplementation } from "./implementation.js";

/**
 * The worker entry for the ccsds flavor: the node entry's implementation
 * and baked artifact over parsanol's browser engine, with no node:*
 * module in the import graph. The wasm engine loads once per isolate, on
 * the first call; the parse calls are synchronous after the await.
 *
 *     import { ccsdsWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/ccsds/worker.js";
 *     const ccsds = await ccsdsWorkerGrammarImplementation(wasmOrUrl);
 *     ccsds.parse("CCSDS 350.9-G-2");
 *
 * @param wasm what `parsanol/browser`'s `initialize()` takes: a URL, a
 *   CompiledWasm module or the raw bytes.
 */
export async function ccsdsWorkerGrammarImplementation(
  wasm?: WorkerWasmInput,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeCcsdsGrammarImplementation(
    (body) => substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
  );
}
