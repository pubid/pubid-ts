import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import artifact from "../../parg/artifacts/cen_cenelec.js";
import { parseBoundWith, workerArtifactRuntime, type WorkerWasmInput } from "../../parg/worker-engine.js";
import * as substrate from "./generated/substrate.js";
import { makeCenCenelecGrammarImplementation } from "./implementation.js";

/** The resolver is injected by the composer (`workerForeignResolver`):
 * an entry that imported the registry would bundle every flavor's
 * artifact (relaton-api-js#188 pins one artifact per entry). */
export async function cenCenelecWorkerGrammarImplementation(
  wasm: WorkerWasmInput,
  foreign: ForeignResolver,
): Promise<FlavorImplementation> {
  const runtime = await workerArtifactRuntime(artifact, wasm, substrate.ENTRY);
  return makeCenCenelecGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
    foreign,
  );
}
