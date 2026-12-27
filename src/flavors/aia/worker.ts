import type { FlavorImplementation } from "../../conformance/implementation.js";
import artifact from "../../parg/artifacts/aia.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeAiaGrammarImplementation } from "./implementation.js";

export async function aiaWorkerGrammarImplementation(
  wasm?: WorkerWasmInput,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeAiaGrammarImplementation((body) =>
    substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)),
  );
}
