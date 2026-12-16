import test from "node:test";
import assert from "node:assert/strict";
import { createPhase11Reporting } from "../src/reports/index.mjs";

const pin="e82a2aa88b69db311f8878f76053e9295c320be7";
const mediaType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const digest="a".repeat(64);
const actor={employeeId:"staff"};
const intent=(operation)=>({operationId:operation.id,version:operation.version,resource:"accounting.period_report",action:"export",risk:"read",companyId:7,input:{limit:10,offset:0,format:"xlsx",filters:{scope:"ledger_account_period",accountId:41,from:"2026-02-01",asOf:"2026-02-28",currency:"USD"}}});

function binding(patch={}){
 return {
  name:"hmd_report_account_period",description:"Canonical USD account period report",resource:"accounting.period_report",reviewId:"review-financial-1",formats:["xlsx"],
  querySchema:{type:"object",additionalProperties:false,properties:{scope:{type:"string",minLength:21,maxLength:21,enum:["ledger_account_period"]},accountId:{type:"integer",minimum:1,maximum:2147483647},from:{type:"string",minLength:10,maxLength:10},asOf:{type:"string",minLength:10,maxLength:10},currency:{type:"string",minLength:3,maxLength:3,enum:["USD"]}},required:["scope","accountId","from","asOf","currency"]},
  rowSchema:{type:"object",additionalProperties:false,properties:{accountId:{type:"integer",minimum:1,maximum:2147483647},currency:{type:"string",minLength:3,maxLength:3,enum:["USD"]},opening:{type:"string",minLength:1,maxLength:40},periodDebit:{type:"string",minLength:1,maxLength:40},periodCredit:{type:"string",minLength:1,maxLength:40},closing:{type:"string",minLength:1,maxLength:40}},required:["accountId","currency","opening","periodDebit","periodCredit","closing"]},
  run:async(_context,_actor,request)=>({companyId:request.companyId,rows:[{recordId:"ledger:41",data:{accountId:41,currency:"USD",opening:"100.25",periodDebit:"40.10",periodCredit:"15.05",closing:"125.30"}}],hasMore:false,sourceRevision:pin,generatedAt:"2026-03-01T00:00:00Z",provenance:[{service:"report-builder-account-period",version:pin}],artifact:{runId:"11111111-1111-4111-8111-111111111111",sha256:digest,filename:"account-period-2026-02-28.xlsx",sizeBytes:4}}),
  authorizeRow:async()=>true,
  download:async()=>({bytes:new Uint8Array([80,75,3,4]),sha256:digest,filename:"account-period-2026-02-28.xlsx",mediaType,cacheControl:"private, no-store"}),
  ...patch
 };
}

function layer(b=binding(),puts=[]){
 return createPhase11Reporting({environment:"isolated",productionEnabled:false,erpCommit:pin,bindings:[b],vault:{environment:"isolated",async put(subject,companyId,file){puts.push({subject,companyId,file});return {fileId:"f".repeat(43),name:file.name,mediaType:file.mediaType,size:file.bytes.byteLength,sha256:"s".repeat(43),expiresAt:999999}}}});
}

test("canonical financial XLSX is copied into the actor-scoped private vault",async()=>{
 const puts=[],operation=layer(binding(),puts).tools[0].operation;
 const out=await operation.execute({},actor,intent(operation));
 assert.equal(out.rows[0].data.closing,"125.30");
 assert.equal(out.artifact.sha256,digest);
 assert.equal(out.artifact.file.fileId,"f".repeat(43));
 assert.equal(puts.length,1);
 assert.equal(puts[0].companyId,7);
 assert.equal(puts[0].subject.employeeId,"staff");
 assert.deepEqual([...puts[0].file.bytes],[80,75,3,4]);
});

test("XLSX binding requires a private vault and exact immutable download metadata",async()=>{
 assert.throws(()=>createPhase11Reporting({environment:"isolated",productionEnabled:false,erpCommit:pin,bindings:[binding()],vault:null}));
 for(const download of [
  async()=>({bytes:new Uint8Array([80,75,3,4]),sha256:"b".repeat(64),filename:"account-period-2026-02-28.xlsx",mediaType,cacheControl:"private, no-store"}),
  async()=>({bytes:new Uint8Array([80,75,3,4]),sha256:digest,filename:"other.xlsx",mediaType,cacheControl:"private, no-store"}),
  async()=>({bytes:new Uint8Array([80,75,3,4]),sha256:digest,filename:"account-period-2026-02-28.xlsx",mediaType,cacheControl:"public, max-age=60"})
 ]){
  const puts=[],operation=layer(binding({download}),puts).tools[0].operation;
  await assert.rejects(()=>operation.execute({},actor,intent(operation)));
  assert.equal(puts.length,0);
 }
});
