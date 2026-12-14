import { createBrowserProofService } from "../../src/security/browser-proof.mjs";
import { canonical } from "../../src/security/index.mjs";

function proofTestStore(){
 let rows=new Map(),audit=[];
 return {async transaction(fn){const next=new Map([...rows].map(([k,v])=>[k,JSON.parse(JSON.stringify(v))])),events=[...audit];const tx={context:{},async get(s,k){return next.get(s+"|"+k)??null},async insert(s,k,v){if(next.has(s+"|"+k))throw Error("duplicate");next.set(s+"|"+k,v)},async replace(s,k,v){if(!next.has(s+"|"+k))throw Error("missing");next.set(s+"|"+k,v)},async audit(v){events.push(v)}};const result=await fn(tx);rows=next;audit=events;return result},inspect:()=>[...rows.keys(),...rows.values(),...audit]};
}

async function runProofTests(){
 const ok=x=>{if(!x)throw Error("Assertion failed")};
 const eq=(a,b)=>ok(JSON.stringify(a)===JSON.stringify(b));
 const reject=async(fn)=>{let error;try{await fn()}catch(e){error=e}ok(error)};
 function fixture(){
  const store=proofTestStore(),state={now:1000,active:true,epoch:"1",confirmed:true};let i=0;
  const hashes=new Map(),crypto={randomToken:()=>("r"+(++i)).padEnd(43,"a"),sha256:v=>{if(!hashes.has(v))hashes.set(v,("h"+(++i)).padEnd(43,"b"));return hashes.get(v)},equal:(a,b)=>a===b};
  const host={readEmployee:async(_,id)=>id==="employee"?{employeeId:id,active:state.active,authEpoch:state.epoch}:null,verifyHumanIntent:async(_,ctx,purpose,digest)=>state.confirmed&&ctx.session==="valid"&&ctx.purpose===purpose&&ctx.digest===digest?{employeeId:"employee",authEpoch:state.epoch}:null};
  const service=createBrowserProofService({store,crypto,clock:{now:()=>state.now},host});
  const purpose="approval_decision",binding={id:"approval",decision:"approve"},digest=crypto.sha256(canonical(binding));
  const browser={session:"valid",purpose,digest};
  return {store,state,crypto,host,service,purpose,binding,digest,browser,issue:()=>service.issue(purpose,binding,browser),consume:proof=>store.transaction(tx=>service.consume(tx,proof,purpose,digest))};
 }
 const tests=[
 ["valid human proof single use and hash only",async()=>{const f=fixture(),p=await f.issue();eq(await f.consume(p.proof),{employeeId:"employee",authEpoch:"1"});eq(await f.consume(p.proof),null);ok(!JSON.stringify(f.store.inspect()).includes(p.proof))}],
 ["human confirmation and session required",async()=>{const f=fixture();f.state.confirmed=false;await reject(f.issue);f.state.confirmed=true;await reject(()=>f.service.issue(f.purpose,f.binding,{...f.browser,session:"fake"}))}],
 ["proof is bound to purpose and exact payload",async()=>{const f=fixture(),p=await f.issue();eq(await f.store.transaction(tx=>f.service.consume(tx,p.proof,"oauth_consent",f.digest)),null);eq(await f.store.transaction(tx=>f.service.consume(tx,p.proof,f.purpose,f.crypto.sha256("changed"))),null);ok(await f.consume(p.proof))}],
 ["proof expiry",async()=>{const f=fixture(),p=await f.issue();f.state.now=p.expiresAt;eq(await f.consume(p.proof),null)}],
 ["identity revocation or inactive account denies proof",async()=>{const f=fixture(),p=await f.issue();f.state.epoch="2";eq(await f.consume(p.proof),null);f.state.active=false;await reject(f.issue)}],
 ["proof consumption rolls back with failed action",async()=>{const f=fixture(),p=await f.issue();await reject(()=>f.store.transaction(async tx=>{ok(await f.service.consume(tx,p.proof,f.purpose,f.digest));throw Error("failed action")}));ok(await f.consume(p.proof))}],
 ["proof issuance cannot be repurposed or use excessive lifetime",async()=>{const f=fixture();await reject(()=>f.service.issue("unknown",f.binding,f.browser));await reject(()=>createBrowserProofService({store:f.store,crypto:f.crypto,clock:{now:()=>0},host:f.host,ttlMs:120001}))}]
 ];
 for(const [name,fn] of tests){try{await fn()}catch(e){throw Error(name+": "+e.message)}}return {passed:tests.length,names:tests.map(x=>x[0])};
}

export { runProofTests };
