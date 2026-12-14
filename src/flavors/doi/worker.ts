import type { FlavorImplementation } from "../../conformance/implementation.js";
import artifact from "../../parg/artifacts/doi.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeDoiGrammarImplementation } from "./implementation.js";

export async function doiWorkerGrammarImplementation(
  wasm?: WorkerWasmInput,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeDoiGrammarImplementation((body) =>
    substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)),
  );
}
