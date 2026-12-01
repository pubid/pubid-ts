//! The artifact-free half of the worker-side PARG engine: parsanol's
//! browser build, initialized once per isolate, and the runtime over
//! one bundled artifact string. It imports no artifact, so each worker
//! entry bundles only its own (relaton-api-js#188). The wasm loads
//! lazily on the first runtime request.

import { initialize, PargRuntime } from "parsanol/browser";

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

/** Parse and bind through the given runtime, with the generated
 * substrate's reject contract. The worker entries call this instead of
 * the substrate's `parseBound`, whose runtime is cached on first use:
 * a runtime registered before this entry would otherwise answer for it. */
export function parseBoundWith(
  runtime: PargRuntime,
  flavor: string,
  input: string,
): Record<string, unknown> {
  const bound = runtime.parseAndBind(input);
  if (bound === null || bound === undefined) {
    throw new Error(`${flavor}: cannot parse ${JSON.stringify(input)}`);
  }
  return bound;
}
