import type { FlavorImplementation } from "../../conformance/implementation.js";
import artifact from "../../parg/artifacts/isbn.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeIsbnGrammarImplementation } from "./implementation.js";

export async function isbnWorkerGrammarImplementation(
  wasm?: WorkerWasmInput,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeIsbnGrammarImplementation((body) =>
    substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)),
  );
}
