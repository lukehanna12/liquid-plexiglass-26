import test from "node:test";
import assert from "node:assert/strict";
import {selectQualifiedTag as select} from "../scripts/qualified-registry-tag.mjs";
const v=n=>"0.1.0-rc.6.q."+n+".g333e1d9aef21.r2";
test("missing qualified tag is recoverable even if candidate exists",()=>{
 assert.equal(select({"qualified-candidate":v(343)},v(343),343),v(343));
 assert.equal(select({},v(343),343),v(343));
});
test("advance or repair the tag, never roll back a newer qualified run",()=>{
 assert.equal(select({"latest-qualified":v(333)},v(343),343),v(343));
 assert.equal(select({"latest-qualified":v(343)},v(343),343),v(343));
 assert.equal(select({"latest-qualified":v(344)},v(343),343),v(344));
});
test("malformed registry responses and mismatched source runs fail closed",()=>{
 for(const tags of [null,[],{error:{code:"E404"}},{"latest-qualified":"unknown"},{"latest-qualified":null}]){
  assert.throws(()=>select(tags,v(343),343));
 }
 assert.throws(()=>select({},v(343),342));
});
