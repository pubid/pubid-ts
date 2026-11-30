//! The node entry for the ieee flavor: the parse lane is the GENERATED
//! substrate (pubid/pubid-grammar#164) — the checksum-pinned load and
//! the registered runtime drive every parse, the named entries
//! (aiee/ire/nesc beside the default identifier) load through the same
//! artifact. The hand grammar.ts re-transcription is gone from the
//! tree; the semantic delta lives in implementation.ts (the
//! preprocessor, the builder, the model) and the worker entry
//! (./worker.js) composes the same code over parsanol's browser engine
//! and the bundled artifact (pubid/pubid-ts#232).

import { PubidRuntime } from "../../parg/runtime.js";
import { grammarImplementation } from "../index.js";
import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import {
  ieeeParseImpl,
  makeIeeeGrammarImplementation,
  makeIeeeParseEngine,
  type IeeeParseEngine,
} from "./implementation.js";

// The generated substrate owns the load: registered once at module
// init, checksum-verified, cached by the substrate itself. Node-only
// (the runtime walks to the artifacts through node:fs); the worker
// entry registers the bundled-artifact runtime instead. The named
// entries (the hand parse fallbacks' roots) load through the same
// artifact, cached per entry.
substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

const namedEntryRuntimes = new Map<string, ReturnType<typeof PubidRuntime.load>>();

function namedEntryRuntime(entry: string): ReturnType<typeof PubidRuntime.load> {
  let runtime = namedEntryRuntimes.get(entry);
  if (runtime === undefined) {
    runtime = PubidRuntime.load(substrate.FLAVOR, entry);
    namedEntryRuntimes.set(entry, runtime);
  }
  return runtime;
}

function nodeEngine(): IeeeParseEngine {
  return makeIeeeParseEngine({
    parseAndBind(input: string): unknown {
      return substrate.parseBound(input);
    },
    parseEntry(entry: string, input: string): unknown {
      return namedEntryRuntime(entry).parseAndBind(input);
    },
    coPublished: (flavor) => grammarImplementation(flavor),
  });
}

export function ieeeParse(input: string): ReturnType<typeof ieeeParseImpl> {
  return ieeeParseImpl(nodeEngine(), input);
}

export function ieeeGrammarImplementation(): FlavorImplementation {
  return makeIeeeGrammarImplementation(nodeEngine());
}
