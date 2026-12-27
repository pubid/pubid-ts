import type { FlavorImplementation } from "../../conformance/implementation.js";
import artifact from "../../parg/artifacts/aami.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeAamiGrammarImplementation } from "./implementation.js";

export async function aamiWorkerGrammarImplementation(
  wasm?: WorkerWasmInput,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeAamiGrammarImplementation((body) =>
    substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)),
  );
}
