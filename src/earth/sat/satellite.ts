// satellite.js 7.x's package entry also re-exports its WebAssembly calculators, which pull a
// pthread worker build that Vite cannot bundle (top-level await in an iife worker). We only need
// pure-JS SGP4, so import those modules directly. Revisit if satellite.js adds a no-wasm entry.
export { json2satrec } from '../../../node_modules/satellite.js/dist/io.js'
export { propagate } from '../../../node_modules/satellite.js/dist/propagation/propagate.js'
export { gstime } from '../../../node_modules/satellite.js/dist/propagation/gstime.js'
export { eciToEcf, eciToGeodetic, degreesLat, degreesLong, ecfToLookAngles, geodeticToEcf, degreesToRadians } from '../../../node_modules/satellite.js/dist/transforms.js'
export type { SatRec } from '../../../node_modules/satellite.js/dist/propagation/SatRec.js'
export type { OMMJsonObject } from '../../../node_modules/satellite.js/dist/common-types.js'
