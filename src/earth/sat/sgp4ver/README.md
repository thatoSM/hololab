# SGP4 verification values

`SGP4-VER.TLE` and `tcppver.out` are the published test cases from Vallado, Crawford, Hujsak and Kelso,
"Revisiting Spacetrack Report #3", AIAA 2006-6753
(https://celestrak.org/publications/AIAA/2006-6753/). The CelesTrak FAQ for the paper says the code has no
licence and may be used for any purpose, with citation requested.

These copies are taken unchanged from the `sgp4` 2.27 source package on PyPI (Brandon Rhodes, MIT, see LICENSE).

`verify.ts` compares satellite.js against them (WGS-72 constants). Satellite 33334 is a deliberate error case:
the reference file has one row of left-over values, and satellite.js returns no position for it.
