import type { FlavorImplementation } from "../../conformance/implementation.js";
import artifact from "../../parg/artifacts/un.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeUnGrammarImplementation } from "./implementation.js";

export async function unWorkerGrammarImplementation(
  wasm?: WorkerWasmInput,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeUnGrammarImplementation((body) =>
    substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)),
  );
}
