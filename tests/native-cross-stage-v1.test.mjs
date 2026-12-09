import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import * as api from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {replayTemporalFrames} from "../scripts/temporal-frame-fixtures.mjs";
import {replayCrossStage} from "../scripts/cross-stage-fixtures.mjs";
test("public color through resolved time, live recapture, optics, and fixed drawable",async()=>{
 const fixture=JSON.parse(gunzipSync(readFileSync(new URL("../evidence/qualification/native-cross-stage-v1/fixture.json.gz",import.meta.url))));
 const r=await replayCrossStage(fixture,{...api,binary16Bits},"cpu",replayTemporalFrames);
 assert.equal(r.colorWords,1536);assert.equal(r.stats.frames,56);assert.equal(r.stats.words,229376);
 assert.equal(r.outputWords,57344);assert.deepEqual(r.residuals,[]);
});
