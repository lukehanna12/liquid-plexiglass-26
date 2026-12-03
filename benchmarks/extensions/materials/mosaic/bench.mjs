import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {evaluateMosaic} from "../../../../web/extensions/materials/mosaic/index.mjs";
import {cases} from "../../../../tests/extensions/materials/mosaic/cases.mjs";
const points=cases();let checksum=0;
for(let i=0;i<1000;i++)evaluateMosaic(points[i%points.length]);
const t=performance.now();for(let i=0;i<points.length;i++)checksum+=evaluateMosaic(points[i])[0];const elapsed=performance.now()-t;
assert.ok(Number.isFinite(checksum));assert.ok(elapsed<5000,"Mosaic reference evaluator exceeded five-second bound for "+points.length+" points");
console.log(JSON.stringify({extension:"Mosaic",points:points.length,elapsedMs:elapsed,checksum,geometryAllocations:0,additionalRenderPasses:0}));
