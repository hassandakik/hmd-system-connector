import {test} from "node:test";
import assert from "node:assert/strict";
import {expectedSource,checkPair} from "../scripts/check-business-pair.mjs";
import reads from "../audit/business-reads.json" with {type:"json"};
import writes from "../audit/business-writes.json" with {type:"json"};
import pins from "../audit/business-source-review.json" with {type:"json"};

test("review decisions apply only to the exact action, schema and prior blob",()=>{
  const seen=new Set();
  for (const review of pins.reviews) for(const id of review.actions) {
    assert(!seen.has(id));
    seen.add(id);
    const b=reads.find(r=>r.pageId+":"+r.action===id);
    const {path,blobSha}=b.sourceFiles.find(s=>s.path===review.path);
    assert.equal(expectedSource(id,path,blobSha),review.current);
    assert.equal(expectedSource("other",path,blobSha),blobSha);
    assert.equal(expectedSource(id,path+"x",blobSha),blobSha);
    assert.equal(expectedSource(id,path,"unknown"),"unknown");
  }
  assert.equal(seen.size,6);
});
test("different ERP read, write and SQL contracts block verification",()=>{
  const pair=(r,w)=>checkPair(path=>path.endsWith("reads.json")?JSON.stringify(r):
    path.endsWith("writes.json")?JSON.stringify(w):"unreviewed SQL");
  assert.throws(()=>pair([],writes),/business-reads differs/);
  assert.throws(()=>pair(reads,[]),/business-writes differs/);
  assert.throws(()=>pair(reads,writes),/ERP query review required/);
});
