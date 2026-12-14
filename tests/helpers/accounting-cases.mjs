import { createPhase8Accounting, ERP_COMMIT } from "../../src/accounting/index.mjs";
import { requestFor, readResult, verifyEffect } from "../../src/accounting/contracts.mjs";
import { buildMcpRegistry } from "../../src/mcp/registry.mjs";
import { createOperationService } from "../../src/security/operations.mjs";
import { createMemoryStore } from "./security-memory-store.mjs";
import { createErpSecurityPorts } from "../../src/security/erp-ports.mjs";

function accountingCases(){
 const yes=(v,m="assertion failed")=>{if(!v)throw Error(m)};
 const reject=async fn=>{let denied=false;try{await fn()}catch{denied=true}yes(denied,"expected denial")};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const actor={employeeId:"staff",authEpoch:"a1",enrollmentEpoch:"e1",clientId:"client",familyId:"family",resource:"https://test.invalid/mcp"};
 const approver={...actor,employeeId:"owner"};
 const date="2026-12-14",reason="Synthetic evidence";
 const ln=(targetKind,targetId,side,amount,narration="")=>({targetKind,targetId,side,amount,narration});
 const journalLines=[ln("ledger",11,"debit","10.10"),ln("ledger",12,"credit","10.10")];
 const common={businessDate:date,currency:"USD",clientReference:"ref-1",reason};
 const cash={...common,cashAccountKind:"bank",cashAccountId:3,counterpartKind:"customer",counterpartId:5,amount:"21.25"};
 const requests={
  statement:{targetKind:"ledger",targetId:11,from:"2026-12-01",to:date,offset:0,limit:10},
  trial_balance:{asOf:date},voucher_read:{voucherId:20},fx_rate_read:{fromCurrency:"USD",toCurrency:"ZMW",asOf:date},reconciliation_read:{statementLineId:31},
  journal_post:{...common,lines:journalLines},receipt_post:cash,payment_post:cash,
  voucher_reverse:{voucherId:20,expectedRevision:"rev-1",businessDate:date,reason},
  reconciliation_match:{statementLineId:31,voucherEntryId:41,expectedRevision:"rev-1",reason},
  reconciliation_void:{statementLineId:31,matchId:51,expectedRevision:"rev-1",reason}
 };
 const original=()=>({companyId:7,voucherId:20,revision:"rev-1",voucherType:"Journal",businessDate:"2026-12-10",effectiveDate:"2026-12-10",currency:"USD",status:"posted",isReversal:false,sourceModule:"ERP",total:"10.10",lines:clone(journalLines)});
 const trial=(unbalanced=false)=>{
  const rows=[{targetKind:"ledger",targetId:11,openingDebit:"5",openingCredit:"0",periodDebit:"10.10",periodCredit:"0",closingDebit:"15.10",closingCredit:"0"},{targetKind:"ledger",targetId:12,openingDebit:"0",openingCredit:unbalanced?"4":"5",periodDebit:"0",periodCredit:"10.10",closingDebit:"0",closingCredit:unbalanced?"14.10":"15.10"}];
  return {companyId:7,asOf:date,revision:"rev-1",currency:"USD",complete:true,rows,totals:{openingDebit:"5",openingCredit:unbalanced?"4":"5",periodDebit:"10.10",periodCredit:"10.10",closingDebit:"15.10",closingCredit:unbalanced?"14.10":"15.10"},balanced:!unbalanced,difference:unbalanced?"1":"0"};
 };
 const reconciliation=()=>({companyId:7,statementId:30,statementLineId:31,accountKind:"bank",accountId:3,currency:"USD",statementAmount:"-21.25",revision:"rev-1",status:"matched",matchId:51,voucherEntryId:41,voucherId:20,entryAmount:"-21.25",entryCurrency:"USD",entryLive:true});
 const result=k=>{
  if(k==="statement")return {companyId:7,targetKind:"ledger",targetId:11,from:"2026-12-01",to:date,offset:0,revision:"rev-1",currency:"USD",pageOpening:"5",pageClosing:"12.10",hasMore:false,rows:[{entryId:1,voucherId:20,bookedOn:"2026-12-10",debit:"10.10",credit:"0",runningBalance:"15.10"},{entryId:2,voucherId:21,bookedOn:date,debit:"0",credit:"3",runningBalance:"12.10"}]};
  if(k==="trial_balance")return trial(true);
  if(k==="voucher_read")return original();
  if(k==="fx_rate_read")return {companyId:7,fromCurrency:"USD",toCurrency:"ZMW",asOf:date,effectiveDate:"2026-12-01",rate:"28.123456",revision:"rev-1"};
  if(k==="reconciliation_read")return reconciliation();
 };
 const effect=(k,r=requests[k])=>{
  if(k.startsWith("reconciliation_")){
   const q=reconciliation();delete q.status;delete q.matchId;
   return {...q,periodRevision:"period-1",before:k==="reconciliation_match"?"unmatched":"matched",after:k==="reconciliation_match"?"matched":"voided",...(k==="reconciliation_void"?{matchId:51}:{}),ledgerDigest:"ledger-unchanged-1"};
  }
  const e={companyId:7,revision:"rev-1",periodRevision:"period-1",businessDate:r.businessDate,effectiveDate:r.businessDate,currency:"USD",sourceModule:"ERP",sourceKey:"phase8:7:"+k+":"+r.clientReference,voucherType:"Journal",total:"10.10",lines:clone(journalLines)};
  if(k==="voucher_reverse")return {...e,sourceKey:"voucher-reversal:7:20",original:original(),lines:journalLines.map(l=>({...l,side:l.side==="debit"?"credit":"debit"}))};
  if(k==="receipt_post"||k==="payment_post"){const receipt=k==="receipt_post";return {...e,voucherType:receipt?"Receipt":"Payment",total:r.amount,lines:[ln(r.cashAccountKind,r.cashAccountId,receipt?"debit":"credit",r.amount),ln(r.counterpartKind,r.counterpartId,receipt?"credit":"debit",r.amount)]}}
  if(k==="journal_post")return {...e,lines:clone(r.lines)};
 };
 function fixture(selected=Object.keys(requests)){
  const state={now:1000,member:true,field:true,action:true,guard:true,allowed:true,approver:true,subject:actor,blocked:false,period:"period-1",mutate:null,mutateRead:null,postMismatch:false,fail:false,postCalls:0,project:"same"};
  const hashes=new Map();let seq=0;const crypto={randomToken:()=>("r"+(++seq)).padEnd(43,"x"),sha256:v=>{if(!hashes.has(v))hashes.set(v,("h"+(++seq)).padEnd(43,"x"));return hashes.get(v)},equal:(a,b)=>a===b};
  const clock={now:()=>state.now},store=createMemoryStore();
  const sensitive=key=>Object.hasOwn(requests,key)&&["journal_post","receipt_post","payment_post","voucher_reverse","reconciliation_match","reconciliation_void"].includes(key);
  const bindings=selected.map(key=>{
   const b={key,reviewId:"review-1",authorize:async(ctx,a,c,r)=>state.allowed&&a.employeeId==="staff"&&c===7};
   if(!sensitive(key))return {...b,read:async()=>{const v=result(key);if(state.mutateRead)state.mutateRead(v);return v}};
   return {...b,plan:async(ctx,a,c,r)=>{
    if(state.blocked)return {status:"blocked",code:"closed_period"};
    const e=effect(key,r);e.periodRevision=state.period;if(state.mutate)state.mutate(e);return {status:"ready",effect:e};
   },applyTx:async(ctx,a,c,p,idem)=>{
    yes(c===7&&p.companyId===7&&p.operation===key);state.postCalls++;
    if(ctx[key])throw Error("synthetic duplicate natural identity");ctx[key]=true;ctx.writes++;
    if(state.fail)throw Error("synthetic failure");
    const e=clone(p.effect);
    if(state.postMismatch){if(key.startsWith("reconciliation_"))e.ledgerDigest="changed";else e.lines[0].targetId=99}
    return {receiptId:key+"-receipt",effect:e};
   }};
  });
  const config={environment:"isolated",productionEnabled:false,erpCommit:ERP_COMMIT,bindings,clock,crypto};
  function mount(){
   const layer=createPhase8Accounting(config),registry=buildMcpRegistry(layer.tools,"0.8.0");
   const canonical={
    readEmployee:async(_,id)=>({employeeId:id,active:true,authEpoch:"a1"}),connectorEnabled:async()=>true,verifyBrowserProof:async()=>null,allowConnectorAdmin:async()=>false,
    resolveCompanyContext:async(_,id,c)=>state.member&&c===7?{employeeId:id,companyId:c,active:true,role:"Staff"}:null,
    allowResourceAction:async()=>state.action,allowRecordScope:async()=>true,allowInputFields:async()=>state.field,allowOperationalGuards:async()=>state.guard,
    allowSensitiveApproval:async()=>state.approver,allowApprovalPreviewFields:async()=>state.field,
    projectAuthorizedRead:async(_,a,i,v)=>state.project==="same"?v:state.project==="omit"?{status:v.status??"redacted"}:{...v,unexpected:"not permitted"}
   };
   const ports=createErpSecurityPorts(canonical);
   const policy={...ports.policy,async allowOperation(ctx,a,i){return layer.checkApprovalIntent(a,i)&&await ports.policy.allowOperation(ctx,a,i)},async projectRead(ctx,a,i,v){return layer.checkProjection(i,v,await ports.policy.projectRead(ctx,a,i,v))}};
   const op=createOperationService({clock,crypto,registry:new Map(registry.operations.map(x=>[x.id,x])),policy,
    identityService:{assertEnabled:async()=>{},verifyBrowser:async()=>approver,active:async()=>approver},oauth:{authenticate:async(_,token)=>{if(token!=="token")throw Error("denied");return state.subject},validateActor:async(_,a)=>a},run:(_,fn)=>store.transaction(fn),ttl:{approvalMs:900000},allowSelfApproval:false});
   const call=(name,args)=>registry.call(op,"token","hmd_accounting_"+name,args);
   const read=(k,r=requests[k],c=7)=>call(k,{companyId:c,input:r});
   const preview=(k,r=requests[k],c=7)=>call(k+"_preview",{companyId:c,input:r});
   const prepare=(k,v,key=k+"-1")=>call(k+"_prepare",{companyId:7,input:{previewId:v.previewId,plan:v.plan},idempotencyKey:key});
   const execute=(k,v,a,key=k+"-1")=>call(k+"_execute",{companyId:7,input:{previewId:v.previewId,plan:v.plan},idempotencyKey:key,approvalId:a.approvalId});
   const approve=async a=>{const view=await op.reviewApproval(a.approvalId,"proof");yes(view.fingerprint===a.fingerprint);await op.decideApproval({approvalId:a.approvalId,fingerprint:a.fingerprint,decision:"approve"},"proof")};
   return {layer,registry,read,preview,prepare,execute,approve,store};
  }
  return {state,config,mount};
 }
 const sensitive=["journal_post","receipt_post","payment_post","voucher_reverse","reconciliation_match","reconciliation_void"];
 return [
 ["default empty; full isolated catalog has 23 tools and six sensitive operations",()=>{yes(fixture([]).mount().registry.toolCount===0);const m=fixture().mount();yes(m.registry.toolCount===23);yes(m.registry.operations.filter(x=>x.risk==="sensitive"&&x.financial===true).length===6);yes(m.registry.operations.every(x=>x.risk!=="write"))}],
 ["reject production, wrong pin, unknown and duplicate binding",async()=>{for(const patch of [{productionEnabled:true},{erpCommit:"wrong"},{bindings:[{key:"unknown"}]}]){const f=fixture();await reject(()=>createPhase8Accounting({...f.config,...patch}))}const f=fixture();await reject(()=>createPhase8Accounting({...f.config,bindings:[f.config.bindings[0],f.config.bindings[0]]}))}],
 ["all five read contracts return validated data and never write",async()=>{const f=fixture(),m=f.mount();for(const k of ["statement","trial_balance","voucher_read","fx_rate_read","reconciliation_read"])yes((await m.read(k)).data.companyId===7);yes(m.store.inspect().business.writes===0)}],
 ["company, record, permissions and altered projection fail closed",async()=>{const f=fixture(),m=f.mount();await reject(()=>m.read("statement",requests.statement,8));await reject(()=>m.read("voucher_read",{voucherId:21}));f.state.member=false;await reject(()=>m.read("statement"));f.state.member=true;f.state.project="omit";await reject(()=>m.read("trial_balance"));f.state.project="extra";await reject(()=>m.read("voucher_read"));f.state.project="same";f.state.allowed=false;await reject(()=>m.read("fx_rate_read"))}],
 ["statement running balance, range, limit, duplication and chronology",async()=>{for(const mutate of [v=>v.pageClosing="12",v=>v.rows[0].runningBalance="15",v=>v.rows[0].bookedOn="2026-11-30",v=>v.rows[1].entryId=1,v=>v.hasMore=true,v=>v.rows.reverse()]){const v=result("statement");mutate(v);await reject(()=>readResult("statement",v,7,requests.statement))}await reject(()=>requestFor("statement",{...requests.statement,from:"2026-12-15"}))}],
 ["trial balance exposes actual imbalance and validates arithmetic; no balancing plug",async()=>{const v=readResult("trial_balance",trial(true),7,requests.trial_balance);yes(!v.balanced&&v.difference==="1");yes(readResult("trial_balance",trial(false),7,requests.trial_balance).balanced);for(const mutate of [x=>x.balanced=true,x=>x.difference="0",x=>x.complete=false,x=>x.rows[0].closingDebit="14.10",x=>x.totals.periodDebit="0"]){const x=trial(true);mutate(x);await reject(()=>readResult("trial_balance",x,7,requests.trial_balance))}}],
 ["FX exact pair, positive recorded rate and no future effective date",async()=>{for(const mutate of [v=>v.toCurrency="EUR",v=>v.rate="0",v=>v.effectiveDate="2026-12-15",v=>v.rate="1e3",v=>v.rate="-1"]){const v=result("fx_rate_read");mutate(v);await reject(()=>readResult("fx_rate_read",v,7,requests.fx_rate_read))}await reject(()=>requestFor("fx_rate_read",{...requests.fx_rate_read,toCurrency:"USD"}))}],
 ["journal exact cents, positive amounts, closed schema and balance",async()=>{for(const amount of ["10.11","0","-10.10","10.101","1e2"]){const r=clone(requests.journal_post);r.lines[1].amount=amount;await reject(()=>requestFor("journal_post",r))}await reject(()=>requestFor("journal_post",{...requests.journal_post,closedPeriodOverride:true}));await reject(()=>requestFor("journal_post",{...requests.journal_post,businessDate:"2026-02-30"}))}],
 ["journal canonical effect cannot change targets, amounts, date or source identity",async()=>{for(const mutate of [e=>e.lines[0].targetId=99,e=>e.lines[0].amount="11",e=>e.effectiveDate="2026-12-13",e=>e.sourceKey="different",e=>e.total="10.11"]){const e=effect("journal_post");mutate(e);await reject(()=>verifyEffect("journal_post",e,7,requests.journal_post))}}],
 ["receipt and payment cash direction and counterpart exactness",async()=>{for(const k of ["receipt_post","payment_post"]){const r=requests[k],e=effect(k);yes(verifyEffect(k,e,7,r).total===r.amount);for(const mutate of [v=>v.lines[0].side=v.lines[1].side,v=>v.lines[1].targetId=99,v=>v.total="21.24",v=>v.voucherType="Journal"]){const x=effect(k);mutate(x);await reject(()=>verifyEffect(k,x,7,r))}}await reject(()=>requestFor("receipt_post",{...cash,counterpartKind:"bank",counterpartId:3}))}],
 ["exact append reversal swaps original entries, rejects chain, draft, target, revision and wrong source",async()=>{const r=requests.voucher_reverse;yes(verifyEffect("voucher_reverse",effect("voucher_reverse"),7,r).lines[0].side==="credit");for(const mutate of [e=>e.original.status="draft",e=>e.original.isReversal=true,e=>e.original.revision="new",e=>e.lines[0].targetId=99,e=>e.lines[0].side="debit",e=>e.sourceKey="wrong",e=>e.original.effectiveDate="2026-12-15",e=>e.original.companyId=8]){const e=effect("voucher_reverse");mutate(e);await reject(()=>verifyEffect("voucher_reverse",e,7,r))}}],
 ["reconciliation requires exact signed native amount, currency, live entry and revision",async()=>{const r=requests.reconciliation_match;yes(verifyEffect("reconciliation_match",effect("reconciliation_match"),7,r).after==="matched");for(const mutate of [e=>e.entryAmount="21.25",e=>e.entryAmount="-21.24",e=>e.entryCurrency="EUR",e=>e.entryLive=false,e=>e.voucherEntryId=42,e=>e.revision="stale"]){const e=effect("reconciliation_match");mutate(e);await reject(()=>verifyEffect("reconciliation_match",e,7,r))}const v=effect("reconciliation_void");v.matchId=52;await reject(()=>verifyEffect("reconciliation_void",v,7,requests.reconciliation_void))}],
 ["closed period and other blocked plan cannot create approval reference",async()=>{const f=fixture(),m=f.mount();f.state.blocked=true;const v=(await m.preview("journal_post")).data;yes(v.status==="blocked"&&v.code==="closed_period"&&!Object.hasOwn(v,"previewId"));yes(m.store.inspect().business.writes===0)}],
 ["all six sensitive operations preview, require approval, post once",async()=>{const f=fixture(),m=f.mount();for(const k of sensitive){const v=(await m.preview(k)).data;yes(v.status==="ready");await reject(()=>m.execute(k,v,{approvalId:"q".repeat(43)}));const a=await m.prepare(k,v);await m.approve(a);const r=await m.execute(k,v,a);yes(r.status==="committed"&&!r.replayed)}yes(m.store.inspect().business.writes===6)}],
 ["forged preview, modified plan and cross-operation substitution denied",async()=>{const f=fixture(),m=f.mount(),v=(await m.preview("journal_post")).data;await reject(()=>m.prepare("journal_post",{...v,previewId:"q".repeat(43)}));const x=clone(v);x.plan.effect.periodRevision="changed";await reject(()=>m.prepare("journal_post",x));await reject(()=>m.prepare("payment_post",v));yes(f.state.postCalls===0)}],
 ["changed period, employee family, action, guard or field permissions deny posting",async()=>{const f=fixture(),m=f.mount(),k="journal_post",v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);f.state.period="period-2";await reject(()=>m.execute(k,v,a));f.state.period="period-1";for(const x of ["field","guard","action","allowed","approver"]){f.state[x]=false;await reject(()=>m.execute(k,v,a));f.state[x]=true}f.state.subject={...actor,familyId:"other"};await reject(()=>m.execute(k,v,a));f.state.subject=actor;f.state.now=v.expiresAt;await reject(()=>m.execute(k,v,a));yes(f.state.postCalls===0)}],
 ["post read-back mismatch aborts voucher and reconciliation transaction",async()=>{for(const k of ["journal_post","reconciliation_match"]){const f=fixture(),m=f.mount(),v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);f.state.postMismatch=true;await reject(()=>m.execute(k,v,a));yes(m.store.inspect().business.writes===0);f.state.postMismatch=false;yes((await m.execute(k,v,a)).status==="committed");yes(m.store.inspect().business.writes===1)} }],
 ["failed transaction, idempotent replay, duplicate natural identity",async()=>{const f=fixture(),m=f.mount(),k="receipt_post",v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);f.state.fail=true;await reject(()=>m.execute(k,v,a));yes(m.store.inspect().business.writes===0);f.state.fail=false;yes((await m.execute(k,v,a)).status==="committed");yes((await m.execute(k,v,a)).replayed);const a2=await m.prepare(k,v,"other");await m.approve(a2);await reject(()=>m.execute(k,v,a2,"other"));yes(m.store.inspect().business.writes===1)}],
 ["preview projection must authorize complete financial plan",async()=>{const f=fixture(),m=f.mount();f.state.project="omit";await reject(()=>m.preview("payment_post"));f.state.project="extra";await reject(()=>m.preview("reconciliation_match"));yes(f.state.postCalls===0)}]
 ];
}
export { accountingCases };
