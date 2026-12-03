//! The artifact-free half of the worker-side PARG engine: parsanol's
//! browser build, initialized once per isolate, and the runtime over
//! one bundled artifact string. It imports no artifact, so each worker
//! entry bundles only its own (relaton-api-js#188). The wasm loads
//! lazily on the first runtime request.

import { initialize, PargRuntime } from "parsanol/browser";

export { parseBoundWith, type BindingRuntime } from "./bound.js";

// parsanol/browser does not re-export the glue's InitInput union; the
// parameter type rides on the initialize signature itself.
export type WorkerWasmInput = Parameters<typeof initialize>[0];

let enginePromise: Promise<void> | undefined;

/** Initialize the browser engine once per isolate (the lazy ~2.7 MB wasm).
 *  A failed init is not kept, so a later call can retry with other wasm. */
export function initWorkerEngine(wasm?: WorkerWasmInput): Promise<void> {
  enginePromise ??= initialize(wasm).catch((error: unknown) => {
    enginePromise = undefined;
    throw error;
  });
  return enginePromise;
}

/** The runtime over one bundled artifact on the browser engine. */
export async function workerArtifactRuntime(
  artifact: string,
  wasm?: WorkerWasmInput,
  entry?: string,
): Promise<PargRuntime> {
  await initWorkerEngine(wasm);
  return new PargRuntime(artifact, entry);
}
