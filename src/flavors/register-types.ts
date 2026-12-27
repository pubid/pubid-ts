/**
 * The identifier-type registration manifest (pubid/pubid-ts#169): the
 * parg-free subset of the flavor graph, as side-effect imports only.
 *
 * Every flavor registers its model classes into the global type
 * registry ({@linkcode import("../model/identifier.js").registerType},
 * the *_TYPE_MAP role) from exactly one of its modules: the model
 * module when the flavor has one, the implementation entry otherwise.
 * The grammar barrel (`./index.js`) reaches the same modules
 * transitively — but it also statically imports the nist, ieee and
 * doi_pfs implementations, which pull `../parg/runtime.js`, whose
 * module scope walks up to a package.json through node:fs. That is
 * impossible in a worker bundle, so a worker cannot import the barrel
 * to populate the registry.
 *
 * This manifest imports the registration modules DIRECTLY, bypassing
 * every parg-tainted path:
 *
 * - model-registrant flavors: `<flavor>/model.js` — pure model
 *   declarations, no grammar wiring. (cen_cenelec, csa, gost, bsi and
 *   oiml entry modules import the barrel for co-publisher routing, so
 *   their model module is the only clean registration path.)
 * - index-registrant flavors: `<flavor>/index.js` — the class lives on
 *   the implementation entry; none of these statically reaches the
 *   parg runtime (the conformance gate is
 *   test/register-types.test.ts's import-graph walk).
 *
 * doi_pfs registers nothing by design ("one scheme, one `_type`, one
 * global resolution" — its canonical tag routes to the coded doi
 * class), so it has no entry here.
 *
 * The worker entry is dist/register-types.js (src/register-types.ts):
 * one import registers every flavor and exposes the pubid-scheme URN
 * codec with no node-only module in the graph.
 */

// Model-registrant flavors: registration lives in <flavor>/model.js.
import "./amca/model.js";
import "./ansi/model.js";
import "./api/model.js";
import "./arxiv/model.js";
import "./ashrae/model.js";
import "./asme/model.js";
import "./astm/model.js";
import "./bsi/model.js";
import "./cen_cenelec/model.js";
import "./cie/model.js";
import "./csa/model.js";
import "./eu/model.js";
import "./evs/model.js";
import "./gost/model.js";
import "./idf/model.js";
import "./iec/model.js";
import "./ieee/model.js";
import "./iala/model.js";
import "./iso/model.js";
import "./nema/model.js";
import "./aami/model.js";
import "./ul/model.js";
import "./asd_stan/model.js";
import "./aia/model.js";
import "./itu/model.js";
import "./nist/model.js";
import "./oiml/model.js";
import "./wmo/model.js";

// Index-registrant flavors: registration lives in <flavor>/index.js.
// bipm (pubid/pubid-grammar#164): the same move — the classes live on
// bipm/model.js now that the index carries the substrate's node-only
// runtime registration.
import "./bipm/model.js";
// ccsds (pubid-ts#178): the registration classes live on ccsds/model.js
// (parg-free); the index re-exports them beside the artifact-backed
// parse entry — but the index itself reaches parg/runtime.js, so the
// manifest imports the MODEL module like the model-registrant flavors.
// iala (pubid/pubid-grammar#158): the same move — the classes live on
// iala/model.js now that the index carries the substrate's node-only
// runtime registration.
// etsi (pubid/pubid-grammar#162): the same move — the classes live on
// etsi/model.js now that the index carries the substrate's node-only
// runtime registration.
import "./ccsds/model.js";
import "./calconnect/model.js";
// doi / isbn (the PARG SSOT wave's substrate trios): the registration
// rides <flavor>/implementation.js (parg-free); the index carries the
// substrate's node-only runtime registration.
import "./doi/implementation.js";
// easc / ecma / gb / iana / ietf / ogc (pubid/pubid-grammar#158, wave 5
// batch 3) and iho / plateau (wave 5 final): the same move — the
// classes live on <flavor>/model.js now that the index carries the
// substrate's node-only runtime registration.
import "./easc/model.js";
import "./ecma/model.js";
import "./etsi/model.js";
import "./gb/model.js";
import "./iana/model.js";
import "./ietf/model.js";
import "./iho/model.js";
import "./isbn/implementation.js";
// eu / jcgm / oasis / sae / xsf (pubid/pubid-grammar#158, wave 5
// batch 2): the same move — the classes live on <flavor>/model.js now
// that the index carries the substrate's node-only runtime
// registration (eu was already a model-registrant; its entry joins the
// move with the other four).
import "./jcgm/model.js";
// jis (pubid/pubid-grammar#164): the same move — the classes live on
// jis/model.js now that the index carries the substrate's node-only
// runtime registration.
import "./jis/model.js";
import "./oasis/model.js";
// omg / tgpp / w3c (pubid/pubid-grammar#158, wave 5 batch 1): the same
// move — the classes live on <flavor>/model.js now that the index
// carries the substrate's node-only runtime registration.
import "./omg/model.js";
import "./ogc/model.js";
import "./plateau/model.js";
import "./sae/model.js";
import "./tgpp/model.js";
// un (the PARG SSOT wave, pubid/pubid-ts's substrate trios): the
// registration rides un/implementation.js (parg-free); the index
// carries the substrate's node-only runtime registration.
import "./un/implementation.js";
import "./w3c/model.js";
import "./xsf/model.js";
