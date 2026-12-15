import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import artifact from "../../parg/artifacts/iso.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeIsoGrammarImplementation } from "./implementation.js";

export async function isoWorkerGrammarImplementation(
  wasm?: WorkerWasmInput,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeIsoGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
  );
}
