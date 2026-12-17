//! The worker entry for the ieee flavor (pubid/pubid-ts#232): the same
//! implementation the node entry runs, over the bundled artifact and
//! parsanol's browser engine. The named entries (the hand parse
//! fallbacks' roots: aiee beside the default identifier) load through
//! the same bundled payload, constructed eagerly so the parse calls
//! stay synchronous after the await. No node:* module appears in this
//! graph. The wasm engine loads lazily — the first
//! `ieeeWorkerGrammarImplementation()` call pays the ~2.7 MB
//! fetch/instantiate.
//!
//! Co-published routing: the iec side goes through the iec worker
//! entry and the ansi side through the ansi worker entry, as the node
//! router uses the iec and ansi node entries. Thus an ANSI adoption
//! ("IEEE Std 144-1971 (ANSI C37.24-1971)") gives the node model and
//! the node lane keys (relaton-api-js#188). A consumer can inject other
//! sides via `coPublished`.
//!
//! The default identifier binds through the substrate's reject contract
//! (`parseBoundWith`), as the node entry's `substrate.parseBound` does,
//! so a rejected input gives the node entry's message.
//!
//!     import { ieeeWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/ieee/worker.js";
//!     const ieee = await ieeeWorkerGrammarImplementation(wasmOrUrl);
//!     ieee.parse("IEEE Std 802.3-2022");

import { workerPargRuntime, type WorkerWasmInput } from "../../parg/worker.js";
import { parseBoundWith } from "../../parg/bound.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import { ansiWorkerGrammarImplementation } from "../ansi/worker.js";
import { iecWorkerGrammarImplementation } from "../iec/worker.js";
import * as substrate from "./generated/substrate.js";
import {
  makeIeeeGrammarImplementation,
  makeIeeeParseEngine,
} from "./implementation.js";

/** The named entries the hand parse fallbacks read, beside the default
 * identifier entry (the substrate's ENTRY_NAMES minus it). */
const NAMED_ENTRIES = substrate.ENTRY_NAMES.filter((entry) => entry !== substrate.ENTRY);

/** The co-published sides the node router resolves for an ieee id. The
 * worker entries are async (the artifact runtime), so they are built
 * here, once, and read at parse time. */
async function defaultCoPublished(
  wasm?: WorkerWasmInput,
): Promise<(flavor: string) => FlavorImplementation | undefined> {
  const sides = new Map<string, FlavorImplementation>([
    ["iec", await iecWorkerGrammarImplementation(wasm)],
    ["ansi", await ansiWorkerGrammarImplementation(wasm)],
  ]);
  return (flavor) => sides.get(flavor);
}

export async function ieeeWorkerGrammarImplementation(options?: {
  wasm?: WorkerWasmInput;
  /** Override the co-published side resolver (default: iec and ansi). */
  coPublished?: (flavor: string) => FlavorImplementation | undefined;
}): Promise<FlavorImplementation> {
  const runtime = await workerPargRuntime("ieee", options?.wasm);
  // The named-entry runtimes construct eagerly (the same wasm init, the
  // same bundled payload) so parseEntry stays synchronous afterwards.
  const namedRuntimes = new Map<string, Awaited<ReturnType<typeof workerPargRuntime>>>();
  for (const entry of NAMED_ENTRIES) {
    namedRuntimes.set(entry, await workerPargRuntime("ieee", options?.wasm, entry));
  }
  const coPublished = options?.coPublished ?? (await defaultCoPublished(options?.wasm));
  return makeIeeeGrammarImplementation(
    makeIeeeParseEngine({
      parseAndBind(input: string): unknown {
        return parseBoundWith(runtime, substrate.FLAVOR, input);
      },
      parseEntry(entry: string, input: string): unknown {
        const named = namedRuntimes.get(entry);
        if (named === undefined) throw new Error(`ieee: no named entry ${entry}`);
        return named.parseAndBind(input);
      },
      coPublished,
    }),
  );
}
