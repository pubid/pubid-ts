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
//! Co-published routing: the iec side goes through the worker-safe iec
//! worker entry (the iec node entry is parg-backed now). The ansi side
//! has no worker implementation yet — adopted-standard ids carrying an
//! ANSI part reject with the same "ANSI implementation unavailable" the
//! node router produces for an unknown flavor. A consumer that ships an
//! ansi implementation can inject it via `coPublished`.
//!
//!     import { ieeeWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/ieee/worker.js";
//!     const ieee = await ieeeWorkerGrammarImplementation(wasmOrUrl);
//!     ieee.parse("IEEE Std 802.3-2022");

import { workerPargRuntime, type WorkerWasmInput } from "../../parg/worker.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import { iecWorkerGrammarImplementation } from "../iec/worker.js";
import * as substrate from "./generated/substrate.js";
import {
  makeIeeeGrammarImplementation,
  makeIeeeParseEngine,
} from "./implementation.js";

/** The named entries the hand parse fallbacks read, beside the default
 * identifier entry (the substrate's ENTRY_NAMES minus it). */
const NAMED_ENTRIES = substrate.ENTRY_NAMES.filter((entry) => entry !== substrate.ENTRY);

export async function ieeeWorkerGrammarImplementation(options?: {
  wasm?: WorkerWasmInput;
  /** Override the co-published side resolver (default: iec only). */
  coPublished?: (flavor: string) => FlavorImplementation | undefined;
}): Promise<FlavorImplementation> {
  const runtime = await workerPargRuntime("ieee", options?.wasm);
  // The named-entry runtimes construct eagerly (the same wasm init, the
  // same bundled payload) so parseEntry stays synchronous afterwards.
  const namedRuntimes = new Map<string, Awaited<ReturnType<typeof workerPargRuntime>>>();
  for (const entry of NAMED_ENTRIES) {
    namedRuntimes.set(entry, await workerPargRuntime("ieee", options?.wasm, entry));
  }
  // The default co-published side is iec; its entry is async (the artifact
  // runtime), so it is constructed here, once, and read at parse time.
  const iecSide =
    options?.coPublished === undefined
      ? await iecWorkerGrammarImplementation(options?.wasm)
      : undefined;
  const coPublished =
    options?.coPublished ?? ((flavor: string) => (flavor === "iec" ? iecSide : undefined));
  return makeIeeeGrammarImplementation(
    makeIeeeParseEngine({
      parseAndBind(input: string): unknown {
        return runtime.parseAndBind(input);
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
