//! The worker-safe grammar registry for the shared-builder flavors
//! (pubid/pubid-ts#236): a `ForeignResolver` over the flavors whose
//! implementations carry no `node:*` module — the pure-TS parslet
//! ports plus the worker entries #232 shipped (oiml and iso ride
//! their worker entries; iec is parg-backed node-side and rides its
//! worker entry over the pure-TS engine). This is what the
//! central barrel (`flavors/index.js`) CANNOT be in a worker: it
//! statically imports the parg-backed flavors (nist, ieee, ansi,
//! arxiv, doi_pfs, …), whose implementations reach
//! `parg/runtime.js` — a module scope that walks to a package.json
//! through `node:fs`.
//!
//! The five shared builders (bsi, cen_cenelec, csa, gost, evs) take a
//! `ForeignResolver` parameter for exactly this: the node barrel wires
//! the full central registry, the per-flavor worker entries wire this
//! subset. The gost-style fallback walks then run over the
//! worker-available flavors only — the honest answer for a worker,
//! where the parg-backed flavors have no worker implementation yet
//! (a consumer can inject them via their `*/worker.js` entries with
//! `workerForeignResolverWith`).
//!
//! The wave-2 substrate flavors (pubid/pubid-grammar#158) — api,
//! ashrae, asme, astm, cie, csa, gost, iala, like evs before them —
//! register the pure-TS worker engine as their substrate runtime:
//! node-only modules never enter this graph. Waves 5 batch 1-3
//! (omg/w3c/tgpp, sae/jcgm/oasis/xsf, then easc/ecma/gb/iana/ietf/ogc)
//! and the wave 5 final batch (calconnect/iho/plateau) ride the same
//! wiring.
//!
//! No `node:*` module and nothing beyond relative imports appears in
//! this graph — pinned by `test/worker-graph.test.ts`.

import type { TreeObject } from "../grammar/engine.js";
import type { FlavorImplementation } from "../conformance/implementation.js";
import type { ForeignResolver } from "./foreign-resolver.js";
import { oimlWorkerGrammarImplementation } from "./oiml/worker.js";
import * as xsfSubstrate from "./xsf/generated/substrate.js";
import { xsfWorkerRuntime } from "./xsf/grammar.worker.js";
import { makeXsfGrammarImplementation } from "./xsf/implementation.js";
import { doiGrammarImplementation } from "./doi/index.js";
import { unGrammarImplementation } from "./un/index.js";
import { isbnGrammarImplementation } from "./isbn/index.js";
import * as eascSubstrate from "./easc/generated/substrate.js";
import { eascWorkerRuntime } from "./easc/grammar.worker.js";
import { makeEascGrammarImplementation } from "./easc/implementation.js";
import * as calconnectSubstrate from "./calconnect/generated/substrate.js";
import { calconnectWorkerRuntime } from "./calconnect/grammar.worker.js";
import { makeCalconnectGrammarImplementation } from "./calconnect/implementation.js";
import * as plateauSubstrate from "./plateau/generated/substrate.js";
import { plateauWorkerRuntime } from "./plateau/grammar.worker.js";
import { makePlateauGrammarImplementation } from "./plateau/implementation.js";
import * as ihoSubstrate from "./iho/generated/substrate.js";
import { ihoWorkerRuntime } from "./iho/grammar.worker.js";
import { makeIhoGrammarImplementation } from "./iho/implementation.js";
import * as ecmaSubstrate from "./ecma/generated/substrate.js";
import { ecmaWorkerRuntime } from "./ecma/grammar.worker.js";
import { makeEcmaGrammarImplementation } from "./ecma/implementation.js";
import * as ianaSubstrate from "./iana/generated/substrate.js";
import { ianaWorkerRuntime } from "./iana/grammar.worker.js";
import { makeIanaGrammarImplementation } from "./iana/implementation.js";
import * as ietfSubstrate from "./ietf/generated/substrate.js";
import { ietfWorkerRuntime } from "./ietf/grammar.worker.js";
import { makeIetfGrammarImplementation } from "./ietf/implementation.js";
import * as ogcSubstrate from "./ogc/generated/substrate.js";
import { ogcWorkerRuntime } from "./ogc/grammar.worker.js";
import { makeOgcGrammarImplementation } from "./ogc/implementation.js";
import * as oasisSubstrate from "./oasis/generated/substrate.js";
import { oasisWorkerRuntime } from "./oasis/grammar.worker.js";
import { makeOasisGrammarImplementation } from "./oasis/implementation.js";
import * as gbSubstrate from "./gb/generated/substrate.js";
import { gbWorkerRuntime } from "./gb/grammar.worker.js";
import { makeGbGrammarImplementation } from "./gb/implementation.js";
import * as jcgmSubstrate from "./jcgm/generated/substrate.js";
import { jcgmWorkerRuntime } from "./jcgm/grammar.worker.js";
import { makeJcgmGrammarImplementation } from "./jcgm/implementation.js";
import * as saeSubstrate from "./sae/generated/substrate.js";
import { saeWorkerRuntime } from "./sae/grammar.worker.js";
import { makeSaeGrammarImplementation } from "./sae/implementation.js";
import * as etsiSubstrate from "./etsi/generated/substrate.js";
import { etsiWorkerRuntime } from "./etsi/grammar.worker.js";
import { makeEtsiGrammarImplementation } from "./etsi/implementation.js";
import * as jisSubstrate from "./jis/generated/substrate.js";
import { jisWorkerRuntime } from "./jis/grammar.worker.js";
import { makeJisGrammarImplementation } from "./jis/implementation.js";
import * as iecSubstrate from "./iec/generated/substrate.js";
import { iecWorkerRuntime } from "./iec/grammar.worker.js";
import { makeIecGrammarImplementation } from "./iec/implementation.js";
import * as cieSubstrate from "./cie/generated/substrate.js";
import { cieWorkerRuntime } from "./cie/grammar.worker.js";
import { makeCieGrammarImplementation } from "./cie/implementation.js";
import * as bipmSubstrate from "./bipm/generated/substrate.js";
import { bipmWorkerRuntime } from "./bipm/grammar.worker.js";
import { makeBipmGrammarImplementation } from "./bipm/implementation.js";
import { isoWorkerGrammarImplementation } from "./iso/worker.js";
import * as cenSubstrate from "./cen_cenelec/generated/substrate.js";
import { cenCenelecWorkerRuntime } from "./cen_cenelec/grammar.worker.js";
import { makeCenCenelecGrammarImplementation } from "./cen_cenelec/implementation.js";
import * as idfSubstrate from "./idf/generated/substrate.js";
import { idfWorkerRuntime } from "./idf/grammar.worker.js";
import { makeIdfGrammarImplementation } from "./idf/implementation.js";
import * as astmSubstrate from "./astm/generated/substrate.js";
import { astmWorkerRuntime } from "./astm/grammar.worker.js";
import { makeAstmGrammarImplementation } from "./astm/implementation.js";
import * as gostSubstrate from "./gost/generated/substrate.js";
import { gostWorkerRuntime } from "./gost/grammar.worker.js";
import { makeGostGrammarImplementation } from "./gost/implementation.js";
import * as evsSubstrate from "./evs/generated/substrate.js";
import { evsWorkerRuntime } from "./evs/grammar.worker.js";
import { makeEvsGrammarImplementation } from "./evs/implementation.js";
import * as ashraeSubstrate from "./ashrae/generated/substrate.js";
import { ashraeWorkerRuntime } from "./ashrae/grammar.worker.js";
import { makeAshraeGrammarImplementation } from "./ashrae/implementation.js";
import * as bsiSubstrate from "./bsi/generated/substrate.js";
import { bsiWorkerRuntime } from "./bsi/grammar.worker.js";
import { makeBsiGrammarImplementation } from "./bsi/implementation.js";
import * as csaSubstrate from "./csa/generated/substrate.js";
import { csaWorkerRuntime } from "./csa/grammar.worker.js";
import { makeCsaGrammarImplementation } from "./csa/implementation.js";
import * as asmeSubstrate from "./asme/generated/substrate.js";
import { asmeWorkerRuntime } from "./asme/grammar.worker.js";
import { makeAsmeGrammarImplementation } from "./asme/implementation.js";
import { amcaGrammarImplementation } from "./amca/index.js";
import * as apiSubstrate from "./api/generated/substrate.js";
import { apiWorkerRuntime } from "./api/grammar.worker.js";
import { makeApiGrammarImplementation } from "./api/implementation.js";
import * as ituSubstrate from "./itu/generated/substrate.js";
import { ituWorkerRuntime } from "./itu/grammar.worker.js";
import { makeItuGrammarImplementation } from "./itu/implementation.js";
import { ietfGrammarImplementation } from "./ietf/index.js";
import * as ialaSubstrate from "./iala/generated/substrate.js";
import { ialaWorkerRuntime } from "./iala/grammar.worker.js";
import { makeIalaGrammarImplementation } from "./iala/implementation.js";
import * as omgSubstrate from "./omg/generated/substrate.js";
import { omgWorkerRuntime } from "./omg/grammar.worker.js";
import { makeOmgGrammarImplementation } from "./omg/implementation.js";
import * as w3cSubstrate from "./w3c/generated/substrate.js";
import { w3cWorkerRuntime } from "./w3c/grammar.worker.js";
import { makeW3cGrammarImplementation } from "./w3c/implementation.js";
import * as tgppSubstrate from "./tgpp/generated/substrate.js";
import { tgppWorkerRuntime } from "./tgpp/grammar.worker.js";
import { makeTgppGrammarImplementation } from "./tgpp/implementation.js";

/** The worker-available flavor implementations, wired to each other:
 * every member's foreign lookups run over this same set (so bsi's
 * adopted ISO routing, cen_cenelec's implicit IEC adoption and gost's
 * fallback walk all resolve within the subset). */
export function workerForeignResolver(): ForeignResolver {
  // The self-referencing wire: the resolver closes over the map, the
  // shared builders receive the resolver, resolution happens at parse
  // time.
  const resolve: ForeignResolver = (flavor) => map[flavor];
  const map: Record<string, FlavorImplementation> = {
    oiml: oimlWorkerGrammarImplementation(),
    xsf: (() => {
      xsfSubstrate.registerRuntime(xsfWorkerRuntime);
      return makeXsfGrammarImplementation(
        (body) => xsfSubstrate.boundToWire(xsfSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    doi: doiGrammarImplementation(),
    iana: (() => {
      ianaSubstrate.registerRuntime(ianaWorkerRuntime);
      return makeIanaGrammarImplementation(
        (body) => ianaSubstrate.boundToWire(ianaSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    un: unGrammarImplementation(),
    plateau: (() => {
      plateauSubstrate.registerRuntime(plateauWorkerRuntime);
      return makePlateauGrammarImplementation(
        (body) => plateauSubstrate.boundToWire(plateauSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    w3c: (() => {
      w3cSubstrate.registerRuntime(w3cWorkerRuntime);
      return makeW3cGrammarImplementation(
        (body) => w3cSubstrate.boundToWire(w3cSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    omg: (() => {
      omgSubstrate.registerRuntime(omgWorkerRuntime);
      return makeOmgGrammarImplementation(
        (body) => omgSubstrate.boundToWire(omgSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    ogc: (() => {
      ogcSubstrate.registerRuntime(ogcWorkerRuntime);
      return makeOgcGrammarImplementation(
        (body) => ogcSubstrate.boundToWire(ogcSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    isbn: isbnGrammarImplementation(),
    easc: (() => {
      eascSubstrate.registerRuntime(eascWorkerRuntime);
      return makeEascGrammarImplementation(
        (body) => eascSubstrate.boundToWire(eascSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    ecma: (() => {
      ecmaSubstrate.registerRuntime(ecmaWorkerRuntime);
      return makeEcmaGrammarImplementation(
        (body) => ecmaSubstrate.boundToWire(ecmaSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    tgpp: (() => {
      tgppSubstrate.registerRuntime(tgppWorkerRuntime);
      return makeTgppGrammarImplementation(
        (body) => tgppSubstrate.boundToWire(tgppSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    oasis: (() => {
      oasisSubstrate.registerRuntime(oasisWorkerRuntime);
      return makeOasisGrammarImplementation(
        (body) => oasisSubstrate.boundToWire(oasisSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    iho: (() => {
      ihoSubstrate.registerRuntime(ihoWorkerRuntime);
      return makeIhoGrammarImplementation(
        (body) => ihoSubstrate.boundToWire(ihoSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    calconnect: (() => {
      calconnectSubstrate.registerRuntime(calconnectWorkerRuntime);
      return makeCalconnectGrammarImplementation(
        (body) => calconnectSubstrate.boundToWire(calconnectSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    gb: (() => {
      gbSubstrate.registerRuntime(gbWorkerRuntime);
      return makeGbGrammarImplementation(
        (body) => gbSubstrate.boundToWire(gbSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    jcgm: (() => {
      jcgmSubstrate.registerRuntime(jcgmWorkerRuntime);
      return makeJcgmGrammarImplementation(
        (body) => jcgmSubstrate.boundToWire(jcgmSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    sae: (() => {
      saeSubstrate.registerRuntime(saeWorkerRuntime);
      return makeSaeGrammarImplementation(
        (body) => saeSubstrate.boundToWire(saeSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    etsi: (() => {
      etsiSubstrate.registerRuntime(etsiWorkerRuntime);
      return makeEtsiGrammarImplementation(
        (body) => etsiSubstrate.boundToWire(etsiSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    jis: (() => {
      jisSubstrate.registerRuntime(jisWorkerRuntime);
      return makeJisGrammarImplementation(
        (body) => jisSubstrate.boundToWire(jisSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    iec: (() => {
      iecSubstrate.registerRuntime(iecWorkerRuntime);
      return makeIecGrammarImplementation(
        (body) => iecSubstrate.boundToWire(iecSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    cie: (() => {
      cieSubstrate.registerRuntime(cieWorkerRuntime);
      return makeCieGrammarImplementation(
        (body) => cieSubstrate.boundToWire(cieSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    bipm: (() => {
      bipmSubstrate.registerRuntime(bipmWorkerRuntime);
      return makeBipmGrammarImplementation(
        (body) => bipmSubstrate.boundToWire(bipmSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    iso: isoWorkerGrammarImplementation(),
    cen_cenelec: (() => {
      cenSubstrate.registerRuntime(cenCenelecWorkerRuntime);
      return makeCenCenelecGrammarImplementation(
        (body) => cenSubstrate.boundToWire(cenSubstrate.parseBound(body)) as TreeObject,
        resolve,
      );
    })(),
    astm: (() => {
      astmSubstrate.registerRuntime(astmWorkerRuntime);
      return makeAstmGrammarImplementation(
        (body) => astmSubstrate.boundToWire(astmSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    idf: (() => {
      idfSubstrate.registerRuntime(idfWorkerRuntime);
      return makeIdfGrammarImplementation(
        (body) => idfSubstrate.boundToWire(idfSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    gost: (() => {
      gostSubstrate.registerRuntime(gostWorkerRuntime);
      return makeGostGrammarImplementation(
        (body) => gostSubstrate.boundToWire(gostSubstrate.parseBound(body)) as TreeObject,
        resolve,
      );
    })(),
    evs: (() => {
      // The substrate with the pure-TS worker engine (node-only modules
      // never enter this graph); the delta is the shared implementation.
      evsSubstrate.registerRuntime(evsWorkerRuntime);
      return makeEvsGrammarImplementation(
        (body) =>
          evsSubstrate.boundToWire(evsSubstrate.parseBound(body)) as TreeObject,
        resolve,
      );
    })(),
    ashrae: (() => {
      ashraeSubstrate.registerRuntime(ashraeWorkerRuntime);
      return makeAshraeGrammarImplementation(
        (body) => ashraeSubstrate.boundToWire(ashraeSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    bsi: (() => {
      bsiSubstrate.registerRuntime(bsiWorkerRuntime);
      return makeBsiGrammarImplementation(
        (body) => bsiSubstrate.boundToWire(bsiSubstrate.parseBound(body)) as TreeObject,
        resolve,
      );
    })(),
    csa: (() => {
      csaSubstrate.registerRuntime(csaWorkerRuntime);
      return makeCsaGrammarImplementation(
        (body) => csaSubstrate.boundToWire(csaSubstrate.parseBound(body)) as TreeObject,
        resolve,
      );
    })(),
    asme: (() => {
      asmeSubstrate.registerRuntime(asmeWorkerRuntime);
      return makeAsmeGrammarImplementation(
        (body) => asmeSubstrate.boundToWire(asmeSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    amca: amcaGrammarImplementation(),
    api: (() => {
      apiSubstrate.registerRuntime(apiWorkerRuntime);
      return makeApiGrammarImplementation(
        (body) => apiSubstrate.boundToWire(apiSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    itu: (() => {
      ituSubstrate.registerRuntime(ituWorkerRuntime);
      return makeItuGrammarImplementation(
        (body) => ituSubstrate.boundToWire(ituSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    ietf: (() => {
      ietfSubstrate.registerRuntime(ietfWorkerRuntime);
      return makeIetfGrammarImplementation(
        (body) => ietfSubstrate.boundToWire(ietfSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
    iala: (() => {
      ialaSubstrate.registerRuntime(ialaWorkerRuntime);
      return makeIalaGrammarImplementation(
        (body) => ialaSubstrate.boundToWire(ialaSubstrate.parseBound(body)) as TreeObject,
      );
    })(),
  };
  return resolve;
}

/** A resolver over an extended flavor set: the worker subset with the
 * caller's additions merged over it (e.g. the parg-backed flavors via
 * the worker entries #232 shipped — `nistWorkerGrammarImplementation` /
 * `ieeeWorkerGrammarImplementation` — once the caller has awaited
 * them). */
export function workerForeignResolverWith(
  extra: Record<string, FlavorImplementation>,
): ForeignResolver {
  const base = workerForeignResolver();
  return (flavor) => extra[flavor] ?? base(flavor);
}
