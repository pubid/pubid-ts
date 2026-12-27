//! The worker-safe grammar registry (pubid/pubid-ts#236): every member
//! parses through its bundled PARG artifact (the worker entry's
//! `parg/artifacts/<flavor>.js` payload over the browser engine) — no
//! hand-written grammar remains anywhere on this graph. This is what the
//! central barrel (`flavors/index.js`) CANNOT be in a worker: it
//! statically reaches `parg/runtime.js`, a module scope that walks to a
//! package.json through `node:fs`; the worker entries carry their own
//! artifact strings instead.
//!
//! The five shared builders (bsi, cen_cenelec, csa, evs, gost) and oiml's
//! co-publisher router take a `ForeignResolver` so their foreign lookups
//! run over this same set — the resolver closes over the map, so
//! resolution happens at parse time, after every member is constructed.
//! The gost-style fallback walks then run over the worker-available
//! flavors only.
//!
//! No `node:*` module and nothing beyond relative imports appears in
//! this graph — pinned by `test/worker-graph.test.ts`.
import type { FlavorImplementation } from "../conformance/implementation.js";
import type { ForeignResolver } from "./foreign-resolver.js";
import type { WorkerWasmInput } from "../parg/worker-engine.js";
import { amcaWorkerGrammarImplementation } from "./amca/worker.js";
import { ansiWorkerGrammarImplementation } from "./ansi/worker.js";
import { apiWorkerGrammarImplementation } from "./api/worker.js";
import { ashraeWorkerGrammarImplementation } from "./ashrae/worker.js";
import { asmeWorkerGrammarImplementation } from "./asme/worker.js";
import { astmWorkerGrammarImplementation } from "./astm/worker.js";
import { bipmWorkerGrammarImplementation } from "./bipm/worker.js";
import { bsiWorkerGrammarImplementation } from "./bsi/worker.js";
import { calconnectWorkerGrammarImplementation } from "./calconnect/worker.js";
import { cenCenelecWorkerGrammarImplementation } from "./cen_cenelec/worker.js";
import { cieWorkerGrammarImplementation } from "./cie/worker.js";
import { csaWorkerGrammarImplementation } from "./csa/worker.js";
import { doiWorkerGrammarImplementation } from "./doi/worker.js";
import { eascWorkerGrammarImplementation } from "./easc/worker.js";
import { ecmaWorkerGrammarImplementation } from "./ecma/worker.js";
import { etsiWorkerGrammarImplementation } from "./etsi/worker.js";
import { evsWorkerGrammarImplementation } from "./evs/worker.js";
import { gbWorkerGrammarImplementation } from "./gb/worker.js";
import { gostWorkerGrammarImplementation } from "./gost/worker.js";
import { ialaWorkerGrammarImplementation } from "./iala/worker.js";
import { ianaWorkerGrammarImplementation } from "./iana/worker.js";
import { idfWorkerGrammarImplementation } from "./idf/worker.js";
import { iecWorkerGrammarImplementation } from "./iec/worker.js";
import { ietfWorkerGrammarImplementation } from "./ietf/worker.js";
import { ihoWorkerGrammarImplementation } from "./iho/worker.js";
import { isbnWorkerGrammarImplementation } from "./isbn/worker.js";
import { isoWorkerGrammarImplementation } from "./iso/worker.js";
import { ituWorkerGrammarImplementation } from "./itu/worker.js";
import { jcgmWorkerGrammarImplementation } from "./jcgm/worker.js";
import { jisWorkerGrammarImplementation } from "./jis/worker.js";
import { nemaWorkerGrammarImplementation } from "./nema/worker.js";
import { aamiWorkerGrammarImplementation } from "./aami/worker.js";
import { ulWorkerGrammarImplementation } from "./ul/worker.js";
import { asdStanWorkerGrammarImplementation } from "./asd_stan/worker.js";
import { aiaWorkerGrammarImplementation } from "./aia/worker.js";
import { oasisWorkerGrammarImplementation } from "./oasis/worker.js";
import { ogcWorkerGrammarImplementation } from "./ogc/worker.js";
import { oimlWorkerGrammarImplementation } from "./oiml/worker.js";
import { omgWorkerGrammarImplementation } from "./omg/worker.js";
import { plateauWorkerGrammarImplementation } from "./plateau/worker.js";
import { saeWorkerGrammarImplementation } from "./sae/worker.js";
import { tgppWorkerGrammarImplementation } from "./tgpp/worker.js";
import { unWorkerGrammarImplementation } from "./un/worker.js";
import { w3cWorkerGrammarImplementation } from "./w3c/worker.js";
import { xsfWorkerGrammarImplementation } from "./xsf/worker.js";

/** The worker-available flavor implementations, wired to each other:
 * every member's foreign lookups run over this same set (so bsi's
 * adopted ISO routing, cen_cenelec's implicit IEC adoption and gost's
 * fallback walk all resolve within the subset). Construction order
 * does not matter: the shared builders only READ the map at parse time. */
export async function workerForeignResolver(
  wasm?: WorkerWasmInput,
): Promise<ForeignResolver> {
  const map: Record<string, FlavorImplementation> = {};
  const resolve: ForeignResolver = (flavor) => map[flavor];
  const members: Array<[string, () => Promise<FlavorImplementation>]> = [
    ["amca", () => amcaWorkerGrammarImplementation(wasm)],
    ["ansi", () => ansiWorkerGrammarImplementation(wasm)],
    ["api", () => apiWorkerGrammarImplementation(wasm)],
    ["ashrae", () => ashraeWorkerGrammarImplementation(wasm)],
    ["asme", () => asmeWorkerGrammarImplementation(wasm)],
    ["astm", () => astmWorkerGrammarImplementation(wasm)],
    ["bipm", () => bipmWorkerGrammarImplementation(wasm)],
    ["bsi", () => bsiWorkerGrammarImplementation(wasm, resolve)],
    ["calconnect", () => calconnectWorkerGrammarImplementation(wasm)],
    ["cen_cenelec", () => cenCenelecWorkerGrammarImplementation(wasm, resolve)],
    ["cie", () => cieWorkerGrammarImplementation(wasm)],
    ["csa", () => csaWorkerGrammarImplementation(wasm, resolve)],
    ["doi", () => doiWorkerGrammarImplementation(wasm)],
    ["easc", () => eascWorkerGrammarImplementation(wasm)],
    ["ecma", () => ecmaWorkerGrammarImplementation(wasm)],
    ["etsi", () => etsiWorkerGrammarImplementation(wasm)],
    ["evs", () => evsWorkerGrammarImplementation(wasm, resolve)],
    ["gb", () => gbWorkerGrammarImplementation(wasm)],
    ["gost", () => gostWorkerGrammarImplementation(wasm, resolve)],
    ["iala", () => ialaWorkerGrammarImplementation(wasm)],
    ["iana", () => ianaWorkerGrammarImplementation(wasm)],
    ["idf", () => idfWorkerGrammarImplementation(wasm)],
    ["iec", () => iecWorkerGrammarImplementation(wasm)],
    ["ietf", () => ietfWorkerGrammarImplementation(wasm)],
    ["iho", () => ihoWorkerGrammarImplementation(wasm)],
    ["isbn", () => isbnWorkerGrammarImplementation(wasm)],
    ["iso", () => isoWorkerGrammarImplementation(wasm)],
    ["itu", () => ituWorkerGrammarImplementation(wasm)],
    ["jcgm", () => jcgmWorkerGrammarImplementation(wasm)],
    ["jis", () => jisWorkerGrammarImplementation(wasm)],
    ["nema", () => nemaWorkerGrammarImplementation(wasm)],
    ["aami", () => aamiWorkerGrammarImplementation(wasm)],
    ["ul", () => ulWorkerGrammarImplementation(wasm)],
    ["asd_stan", () => asdStanWorkerGrammarImplementation(wasm)],
    ["aia", () => aiaWorkerGrammarImplementation(wasm)],
    ["oasis", () => oasisWorkerGrammarImplementation(wasm)],
    ["ogc", () => ogcWorkerGrammarImplementation(wasm)],
    ["oiml", () => oimlWorkerGrammarImplementation(wasm, resolve)],
    ["omg", () => omgWorkerGrammarImplementation(wasm)],
    ["plateau", () => plateauWorkerGrammarImplementation(wasm)],
    ["sae", () => saeWorkerGrammarImplementation(wasm)],
    ["tgpp", () => tgppWorkerGrammarImplementation(wasm)],
    ["un", () => unWorkerGrammarImplementation(wasm)],
    ["w3c", () => w3cWorkerGrammarImplementation(wasm)],
    ["xsf", () => xsfWorkerGrammarImplementation(wasm)],
  ];
  for (const [flavor, build] of members) {
    map[flavor] = await build();
  }
  return resolve;
}
