import { createPostgresSecurityStore } from "../../src/security/postgres-store.mjs";
import { createErpSecurityPorts } from "../../src/security/erp-ports.mjs";

function createFakePool(options={}){
 const calls=[],client={released:false,discard:null,async query(sql,params=[]){
  calls.push([sql,params]);
  if(options.failCommit&&sql==="COMMIT")throw Error("commit response unavailable");
  if(options.failRollback&&sql==="ROLLBACK")throw Error("rollback failed");
  if(options.failBegin&&sql.startsWith("BEGIN"))throw Error("begin failed");
  if(sql.startsWith("SELECT"))return {rows:options.rows??[{payload:{test:1}}],rowCount:1};
  return {rows:[],rowCount:options.zeroWrite&&sql.startsWith("UPDATE")?0:1};
 },release(error){this.released=true;this.discard=error??null}};
 return {pool:{async connect(){return client}},calls,client};
}

function erpFixture(){
 const state={context:{employeeId:"worker",companyId:7,active:true,role:"Owner"},action:true,record:true,fields:true,guards:true,preview:true};
 const services={readEmployee:async()=>null,connectorEnabled:async()=>true,verifyBrowserProof:async()=>null,allowConnectorAdmin:async()=>true,resolveCompanyContext:async()=>state.context,allowResourceAction:async()=>state.action,allowRecordScope:async()=>state.record,allowInputFields:async()=>state.fields,allowOperationalGuards:async()=>state.guards,allowSensitiveApproval:async()=>true,allowApprovalPreviewFields:async()=>state.preview,projectAuthorizedRead:async(_,access,intent,result)=>({qty:result.qty})};
 return {state,services,actor:{employeeId:"worker"},intent:{companyId:7}};
}

async function runAdapterTests(){
 const yes=v=>{if(!v)throw Error("assertion failed")};
 const eq=(a,b)=>yes(JSON.stringify(a)===JSON.stringify(b));
 const reject=async fn=>{let failed=false;try{await fn()}catch{failed=true}yes(failed)};
 const cases=[
 ["Postgres adapter one transaction with parameterized row lock, record and audit",async()=>{
  const f=createFakePool();const s=createPostgresSecurityStore(f.pool);const result=await s.transaction(async tx=>{
   yes(tx.context===f.client);eq(await tx.get("access","_".repeat(43)),{test:1});
   await tx.insert("access","-".repeat(43),{expiresAt:123});await tx.replace("access","_".repeat(43),{expiresAt:456});await tx.audit({event:"test"});return "receipt";
  });
  eq(result,"receipt");yes(f.calls[0][0]==="BEGIN ISOLATION LEVEL READ COMMITTED");yes(f.calls[1][0].includes("FOR UPDATE"));eq(f.calls[1][1],["access","_".repeat(43)]);eq(f.calls[2][1],["access","-".repeat(43),'{"expiresAt":123}']);yes(f.calls.at(-1)[0]==="COMMIT");yes(f.client.released&&!f.client.discard);
 }],
 ["Postgres rollback on failed work",async()=>{const f=createFakePool();await reject(()=>createPostgresSecurityStore(f.pool).transaction(async tx=>{await tx.insert("family","f".repeat(43),{test:1});throw Error("business fail")}));eq(f.calls.at(-1)[0],"ROLLBACK");yes(f.client.released);yes(!f.calls.some(x=>x[0]==="COMMIT"))}],
 ["Postgres rejects malformed namespace and failed row update",async()=>{let f=createFakePool();await reject(()=>createPostgresSecurityStore(f.pool).transaction(tx=>tx.get("bad","x")));yes(!f.calls.some(x=>x[0].startsWith("SELECT")));f=createFakePool({zeroWrite:true});await reject(()=>createPostgresSecurityStore(f.pool).transaction(tx=>tx.replace("family","f".repeat(43),{})));eq(f.calls.at(-1)[0],"ROLLBACK")}],
 ["Postgres ambiguous commit response not retried; rollback failure discards connection",async()=>{const f=createFakePool({failCommit:true,failRollback:true});let work=0;await reject(()=>createPostgresSecurityStore(f.pool).transaction(async()=>{work++;return "receipt"}));eq(work,1);yes(f.client.discard instanceof Error&&f.client.released)}],
 ["Postgres startup failure releases broken connection",async()=>{const f=createFakePool({failBegin:true});await reject(()=>createPostgresSecurityStore(f.pool).transaction(async()=>true));yes(f.client.discard instanceof Error&&f.client.released)}],
 ["Canonical ERP ports deny missing or wrong company context",async()=>{
  const s=erpFixture();const {policy}=createErpSecurityPorts(s.services);yes(await policy.allowOperation(null,s.actor,s.intent));s.state.context={...s.state.context,companyId:9};yes(!await policy.allowOperation(null,s.actor,s.intent));s.state.context=null;yes(!await policy.allowOperation(null,s.actor,s.intent));
 }],
 ["ERP permission checks all required and exact boolean",async()=>{const s=erpFixture();const p=createErpSecurityPorts(s.services).policy;for(const k of ["action","record","fields","guards"]){s.state[k]=false;yes(!await p.allowOperation(null,s.actor,s.intent));s.state[k]=true} s.state.action="true";yes(!await p.allowOperation(null,s.actor,s.intent));}],
 ["ERP approval and read projection require current company and field policy",async()=>{const s=erpFixture();const p=createErpSecurityPorts(s.services).policy;yes(await p.allowApproval(null,"worker",s.actor,s.intent));s.state.preview=false;yes(!await p.allowApproval(null,"worker",s.actor,s.intent));eq(await p.projectRead(null,s.actor,s.intent,{qty:3,cost:50}),{qty:3});s.state.record=false;await reject(()=>p.projectRead(null,s.actor,s.intent,{qty:3,cost:50}));}],
 ["ERP port construction refuses incomplete canonical services",async()=>{const s=erpFixture();delete s.services.allowOperationalGuards;await reject(()=>createErpSecurityPorts(s.services))}]
 ];
 let passed=0;for(const [name,fn] of cases){try{await fn();passed++}catch(e){throw Error(name+": "+e.message)}}return {passed,names:cases.map(x=>x[0])};
}

export { runAdapterTests };
