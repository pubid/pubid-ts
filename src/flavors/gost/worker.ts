//! The worker entry for the gost flavor (pubid/pubid-ts#236): the same
//! implementation the node entry runs — the GOST builder splits the
//! verbatim captures and routes the adoptions — with the foreign
//! resolution wired to the worker-safe registry instead of the node
//! barrel. No `node:*` module appears in this graph and no wasm loads
//! — the entry is synchronous (pubid/pubid-grammar#158).
//!
//!     import { gostWorkerGrammarImplementation } from "@pubid/pubid/dist/flavors/gost/worker.js";
//!     const gost = gostWorkerGrammarImplementation();
//!     gost.parse("GOST 31425.2-2025/ISO 9902-2:2001"); // adoption → worker iso
//!
//! The FOREIGN_FALLBACK_ORDER walk runs over the worker-available
//! flavors only — the honest answer in a worker, where the parg-backed
//! flavors have no worker implementation. Widen it by merging the parg
//! worker entries in: `workerForeignResolverWith({ ieee: await
//! ieeeWorkerGrammarImplementation(wasm) })` passed as the resolver.

import type { FlavorImplementation } from "../../conformance/implementation.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import { workerForeignResolver } from "../worker-registry.js";
import * as substrate from "./generated/substrate.js";
import { gostWorkerRuntime } from "./grammar.worker.js";
import { makeGostGrammarImplementation } from "./implementation.js";
import { lazyRuntime, parseBoundWith } from "../../parg/bound.js";

export function gostWorkerGrammarImplementation(
  foreign?: ForeignResolver,
): FlavorImplementation {
  const runtime = lazyRuntime(gostWorkerRuntime);
  return makeGostGrammarImplementation(
    (body) =>
      substrate.boundToWire(parseBoundWith(runtime, substrate.FLAVOR, body)) as TreeObject,
    foreign ?? workerForeignResolver(),
  );
}
