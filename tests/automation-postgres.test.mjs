import test from "node:test";
import assert from "node:assert/strict";
import {createPostgresAutomationStore} from "../src/automation/postgres-store.mjs";
import {automationSchemaSql} from "../src/automation/postgres-schema.mjs";

const token="t".repeat(43);
function fixture(){
 const calls=[],client={async query(sql,params=[]){calls.push([sql,params]);if(sql.startsWith("SELECT job_id"))return {rows:[{job_id:"job-1"}],rowCount:1};if(sql.startsWith("SELECT schedule"))return {rows:[{schedule:{kind:"interval",expression:"PT1H",timeZone:"UTC"},next_ms:"1767225600000"}],rowCount:1};if(sql.startsWith("UPDATE"))return {rows:[{jobId:"job-1",claimToken:token,companyId:7,ownerEmployeeId:"employee-1",operationId:"report-1",mode:"read",schedule:{kind:"interval",expression:"PT1H",timeZone:"UTC"},enabled:true,maxAttempts:3,nextRunAt:"2026-01-01T00:00:00.000Z"}],rowCount:1};return {rows:[],rowCount:null}},release(){calls.push(["RELEASE",[]])}};
 const pool={connect:async()=>client,query:(...args)=>client.query(...args)};
 return {calls,store:createPostgresAutomationStore(pool,{randomToken:()=>token})};
}
test("durable store schema is closed to allowed modes and fenced running claims",()=>{assert.match(automationSchemaSql,/prepare_sensitive/);assert.match(automationSchemaSql,/claim_token/);assert.match(automationSchemaSql,/CHECK \(\(state='running'\)/)});
test("claims in one transaction with skip locked and a durable lease",async()=>{const f=fixture(),jobs=await f.store.claimDue(Date.parse("2026-01-01T00:00:00Z"),20);assert.equal(jobs[0].claimToken,token);assert.match(f.calls[1][0],/FOR UPDATE SKIP LOCKED/);assert.match(f.calls[2][0],/lease_expires_at/);assert.equal(f.calls.at(-2)[0],"COMMIT");assert.equal(f.calls.at(-1)[0],"RELEASE")});
test("completion, failure and disable are fenced by the exact claim",async()=>{const f=fixture();await f.store.complete("job-1",token,{ok:true});await f.store.fail("job-1",token,"synthetic");await f.store.disable("job-1",token);for(const call of f.calls.filter(x=>x[1].length>=2))assert.deepEqual(call[1].slice(0,2),["job-1",token])});
test("lost claims fail closed",async()=>{const pool={connect:async()=>({query:async()=>({rows:[],rowCount:0}),release(){}}),query:async()=>({rows:[],rowCount:0})};const store=createPostgresAutomationStore(pool,{randomToken:()=>token});await assert.rejects(()=>store.complete("job-1",token,{}),/automation_claim_lost/)});
