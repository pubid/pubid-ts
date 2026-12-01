//! The worker-side PARG engine (pubid/pubid-ts#232): the baked
//! artifacts ship as bundled module strings (src/parg/artifacts/,
//! generated from vendor/parg by `npm run artifact:emit`) and the
//! engine is parsanol's browser build — no node:fs anywhere in this
//! graph. The wasm is loaded lazily on the first runtime request: a
//! flavor that never parses in a worker never pays the ~2.4 MB engine
//! cost. `initialize()` fetches the wasm per parsanol/browser's
//! bundler contract (the glue resolves `parsanol_bg.wasm` beside
//! itself); Workers bundles pass a CompiledWasm module or a URL
//! instead via the `wasm` argument.

import type { PargRuntime } from "parsanol/browser";
import nistArtifact from "./artifacts/nist.js";
import ieeeArtifact from "./artifacts/ieee.js";
import { workerArtifactRuntime, type WorkerWasmInput } from "./worker-engine.js";

export { initWorkerEngine, type WorkerWasmInput } from "./worker-engine.js";

const bundledArtifacts: Record<string, string> = {
  nist: nistArtifact,
  ieee: ieeeArtifact,
};

export type WorkerPargGrammar = keyof typeof bundledArtifacts;

/** The artifact-backed runtime for one grammar over the browser engine;
 *  a named entry (the artifact's non-default roots) loads through the
 *  same bundled payload. */
export async function workerPargRuntime(
  grammar: WorkerPargGrammar,
  wasm?: WorkerWasmInput,
  entry?: string,
): Promise<PargRuntime> {
  const artifact = bundledArtifacts[grammar];
  if (artifact === undefined) {
    throw new Error(`no bundled PARG artifact for "${grammar}" (worker graph, pubid-ts#232)`);
  }
  return workerArtifactRuntime(artifact, wasm, entry);
}
