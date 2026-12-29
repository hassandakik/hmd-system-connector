import { canonical, SecurityFault } from "../security/index.mjs";
import { mcpId, mcpText, mcpOpaque } from "../mcp/common.mjs";
import { compileClosedSchema, closedObject } from "../mcp/schema.mjs";

const require=(ok,code="invalid_request")=>{if(!ok)throw new SecurityFault(code)};
const text=(max,min=1)=>({type:"string",minLength:min,maxLength:max});
const integer=(minimum,maximum)=>({type:"integer",minimum,maximum});
const id=integer(1,Number.MAX_SAFE_INTEGER),count=integer(0,1000000000),pos=integer(1,1000000),revision=text(128),day=text(10,10),weight=text(24),amount=text(24),reason=text(240);
const choice=(...values)=>({type:"string",maxLength:Math.max(...values.map(x=>x.length)),enum:values});
const array=(items,maxItems,minItems=0)=>({type:"array",items,maxItems,minItems});
const boolean={type:"boolean"},usd=choice("USD"),attendanceStatus=choice("Present","Absent","Late","Half Day","Leave");
const scoped={companyId:id,revision};
const bale=closedObject({baleId:id,reference:text(100),productId:id,weightKg:weight});
const baleDetail=closedObject({...scoped,baleId:id,reference:text(100),productId:id,weightKg:weight,status:choice("PENDING_PRESSING","IN_STOCK","RESERVED_FOR_DISPATCH","SOLD"),pressingBatchId:id});
const session=closedObject({...scoped,date:day,status:choice("open","ended"),baleCount:count,totalWeightKg:weight});
const pressing=closedObject({...scoped,pressingBatchId:id,status:choice("PENDING","PARTIALLY_FINALIZED","FINALIZED"),pendingBales:array(bale,100),finalizedCount:count});
const ride=closedObject({rideId:id,status:choice("DRAFT","LOADING","DISPATCHED","CANCELLED"),baleIds:array(id,100)});
const dispatch=closedObject({...scoped,batchId:id,status:choice("DRAFT","LOADING","DISPATCHED","INVOICED","CANCELLED"),customerId:id,rides:array(ride,30)});
const invoiceLine=closedObject({baleId:id,productId:id,weightKg:weight,amount,cost:amount});
const invoice=closedObject({...scoped,batchId:id,customerId:id,currency:usd,lines:array(invoiceLine,100,1),total:amount,totalCost:amount});
const sacks=closedObject({...scoped,itemId:id,pieces:count,packs:count,pcsPerPack:pos,unitPrice:amount},["companyId","revision","itemId","pieces","unitPrice"]);
const attendance=closedObject({...scoped,workerId:id,date:day,status:attendanceStatus,active:boolean});
const bonus=closedObject({...scoped,workerId:id,date:day,reviewId:id,status:choice("approved","pending","paid","rejected"),currency:usd,amount});
const journal=closedObject({voucherKey:revision,accountId:id,side:choice("debit","credit"),amount});
const commonEffect={...scoped,sourceKey:revision};
const journalList=array(journal,200);
const newLine=closedObject({articleCode:text(50),quantity:pos,pricePerBale:amount});
const proformaLine=closedObject({articleCode:text(50),quantity:count,pricePerBale:amount,pricingMode:text(30),pricePerKg:amount});
const specs=Object.freeze({
 proforma_read:{resource:"factory.customer_orders",action:"view",kind:"read",request:closedObject({proformaId:id}),output:closedObject({...scoped,proformaId:id,customerId:id,name:text(160),destination:text(120,0),active:boolean,lines:array(proformaLine,100)}),description:"Read customer proforma quantities and agreed prices."},
 proforma_create:{resource:"factory.customer_orders",action:"create",kind:"sensitive",request:closedObject({customerId:id,name:text(160),destination:text(120),lines:array(newLine,100,1),clientReference:text(64),reason}),financial:true,effect:closedObject({...commonEffect,customerId:id,name:text(160),destination:text(120),lines:array(newLine,100,1),active:boolean,total:amount}),description:"Create an inactive USD per-bale customer proforma with approved quantities and prices."},
 trip_invoice:{resource:"factory.customer_orders",action:"finalize",kind:"sensitive",request:closedObject({orderId:id,date:day,reason}),financial:true,effect:closedObject({...commonEffect,orderId:id,date:day,customerId:id,postingIds:array(text(32),100,1),trips:array(closedObject({dispatchId:text(32),customerTotal:amount,postedBales:count}),100,1),goods:amount,charges:amount,discounts:amount,originalCharges:amount,total:amount,cost:amount,postCOGS:boolean}),description:"Finalize a reconciled combined USD invoice for all posted trips of the selected order."},

 production_read:{resource:"factory.production",action:"view",kind:"read",request:closedObject({date:day}),output:session,description:"Read one authorized Factory production session and its recorded totals."},
 bale_read:{resource:"factory.bales",action:"view",kind:"read",request:closedObject({reference:text(100)}),output:baleDetail,description:"Resolve one exact company-owned bale reference, never an ambiguous article code."},
 pressing_read:{resource:"factory.production",action:"view",kind:"read",request:closedObject({pressingBatchId:id}),output:pressing,description:"Read an authorized pressing batch and its pending bales."},
 dispatch_read:{resource:"factory.customer_orders",action:"view",kind:"read",request:closedObject({batchId:id}),output:dispatch,description:"Read an authorized dispatch batch and its rides and scanned bale identities."},
 invoice_preview_read:{resource:"factory.customer_orders",action:"view",kind:"read",request:closedObject({batchId:id}),output:invoice,description:"Read canonical ordinary USD dispatch invoice preview amounts."},
 sacks_read:{resource:"factory.raw_stock",action:"view",kind:"read",request:closedObject({itemId:id}),output:sacks,description:"Read one authorized sheets-and-sacks stock item."},
 attendance_read:{resource:"factory.employees",action:"view",kind:"read",request:closedObject({workerId:id,date:day}),output:attendance,description:"Read one authorized worker's attendance record."},
 bonus_read:{resource:"factory.payroll",action:"view",kind:"read",request:closedObject({workerId:id,date:day}),output:bonus,description:"Read one authorized worker/day Production Targets bonus entitlement."},
 production_end:{resource:"factory.production",action:"finalize",kind:"sensitive",financial:false,request:closedObject({date:day,expectedRevision:text(64),reason}),effect:closedObject({...commonEffect,date:day,before:choice("open"),after:choice("ended"),baleCount:pos,totalWeightKg:weight}),description:"End an existing production session, without messaging or automatic inventory changes."},
 bale_batch_create:{resource:"factory.bales",action:"create",kind:"sensitive",financial:false,bulk:true,request:closedObject({productId:id,quantity:integer(1,100),weightPerBaleKg:weight,clientReference:text(64),reason}),effect:closedObject({...commonEffect,productId:id,quantity:integer(1,100),weightPerBaleKg:weight,totalWeightKg:weight,status:choice("PENDING_PRESSING"),sequenceStart:id,sequenceEnd:id,referenceNumbers:array(text(100),100,1)}),description:"Create a bounded batch of pending bale labels; no stock finalization."},
 pressing_confirm:{resource:"factory.production",action:"create",kind:"write",request:closedObject({reference:text(100),assignmentId:id,machineId:id,expectedRevision:text(64),scanEvidenceId:text(43,43)}),effect:closedObject({...commonEffect,reference:text(100),baleId:id,assignmentId:id,machineId:id,operatorId:revision,scanEvidenceId:text(43,43),status:choice("PRESSING_COMPLETED"),inventoryFinalized:boolean}),description:"Record one physically verified operator scan; requires trusted host evidence, not AI-generated scans."},
 pressing_finalize:{resource:"factory.production",action:"finalize",kind:"sensitive",financial:true,request:closedObject({pressingBatchId:id,mixBatchId:id,locationId:id,baleIds:array(id,100,1),date:day,expectedRevision:text(64),reason}),effect:closedObject({...commonEffect,pressingBatchId:id,mixBatchId:id,locationId:id,date:day,bales:array(bale,100,1),mixBeforeKg:weight,mixAfterKg:weight,totalWeightKg:weight,remainingPending:count,batchAfter:choice("FINALIZED","PARTIALLY_FINALIZED"),currency:usd,wipRelieved:amount,finishedGoodsAdded:amount,journals:journalList}),description:"Finalize exact pending bales against mix capacity and finished-goods valuation."},
 dispatch_ride:{resource:"factory.customer_orders",action:"finalize",kind:"sensitive",financial:false,request:closedObject({batchId:id,rideId:id,expectedRevision:text(64),reason}),effect:closedObject({...commonEffect,batchId:id,rideId:id,before:choice("LOADING"),after:choice("DISPATCHED"),baleIds:array(id,100,1)}),description:"Close a loaded truck ride with an exact nonempty scan set; no invoicing."},
 invoice_generate:{resource:"factory.customer_orders",action:"finalize",kind:"sensitive",financial:true,request:closedObject({batchId:id,date:day,expectedRevision:text(64),reason}),effect:closedObject({...commonEffect,batchId:id,date:day,customerId:id,currency:usd,rides:array(ride,30,1),lines:array(invoiceLine,100,1),total:amount,totalCost:amount,customerDebit:amount,batchAfter:choice("INVOICED"),balesAfter:choice("SOLD"),journals:journalList}),description:"Generate one ordinary local USD invoice from all dispatched rides after approval."},
 sacks_move:{resource:"factory.raw_stock",action:"edit",kind:"sensitive",financial:true,request:closedObject({itemId:id,direction:choice("IN","OUT"),pieces:pos,packs:pos,expectedRevision:text(64),reason},["itemId","direction","pieces","expectedRevision","reason"]),effect:closedObject({...commonEffect,itemId:id,direction:choice("IN","OUT"),beforePieces:count,afterPieces:count,beforePacks:count,afterPacks:count,pcsPerPack:pos,unitPrice:amount,logPieces:pos,logPacks:pos},["companyId","revision","sourceKey","itemId","direction","beforePieces","afterPieces","unitPrice","logPieces"]),description:"Move sheets/sacks stock with exact quantities and matching movement log; no shortage clamping."},
 attendance_set:{resource:"factory.employees",action:"edit",kind:"write",request:closedObject({workerId:id,date:day,status:attendanceStatus,expectedRevision:text(64),notes:text(200,0),deviceEvidenceId:text(43,43)},["workerId","date","status","expectedRevision","notes"]),effect:closedObject({...commonEffect,workerId:id,date:day,before:choice("Present","Absent","Late","Half Day","Leave","missing"),after:attendanceStatus,active:boolean,notes:text(200,0)}),description:"Set one same-day authorized attendance record. Historical and future edits are not supported."},
 bonus_pay:{resource:"factory.payroll",action:"approve",kind:"sensitive",financial:true,request:closedObject({workerId:id,productionDate:day,paymentDate:day,reviewId:id,expectedRevision:text(64),expectedAmount:amount,cashAccountId:id,currency:usd,reason}),effect:closedObject({...commonEffect,workerId:id,productionDate:day,paymentDate:day,reviewId:id,cashAccountId:id,expenseAccountId:id,currency:usd,amount,before:choice("approved"),after:choice("paid"),payrollConflict:boolean,journals:journalList}),description:"Pay one immutable approved USD Production Targets bonus; no payroll collision or duplicate payout."}
});
const inputs=new Map(Object.entries(specs).map(([k,s])=>[k,compileClosedSchema(s.request)]));
const outputs=new Map(Object.entries(specs).filter(([,s])=>s.kind==="read").map(([k,s])=>[k,compileClosedSchema(s.output)]));
const effects=new Map(Object.entries(specs).filter(([,s])=>s.kind!=="read").map(([k,s])=>[k,compileClosedSchema(s.effect)]));
const blockedParser=compileClosedSchema(closedObject({status:choice("blocked"),code:choice("invalid_state","invalid_worker","invalid_product","invalid_account","insufficient_stock","insufficient_mix","stale_revision","duplicate_source","missing_scan_evidence","closed_period","unsupported_workflow","dependent_records","unverified_cost","payroll_conflict","already_paid","ambiguous_reference","historical_attendance","too_many_rows")}));
function scaled(v,scale){require(typeof v==="string"&&/^(?:0|[1-9][0-9]{0,11})(?:\.[0-9]+)?$/.test(v));const [a,b=""]=v.split(".");require(b.length<=scale);return BigInt(a)*10n**BigInt(scale)+BigInt(b.padEnd(scale,"0")||"0")}
const kg=v=>scaled(v,3),money=v=>scaled(v,2);
function date(v){require(/^\d{4}-\d{2}-\d{2}$/.test(v));const d=new Date(v+"T00:00:00Z");require(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v&&v>="2000-01-01"&&v<="2100-12-31")}
function clean(v,empty=false){require((empty&&v==="")||(mcpText(v,240)&&v.trim()===v))}
function reference(v){require(/^[A-Z0-9][A-Z0-9._/-]{0,99}$/.test(v))}
function unique(rows,key=x=>x){const values=rows.map(key);require(new Set(values).size===values.length,"approval_conflict")}
function sameSet(a,b){return a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x))}
function checkedBales(rows){unique(rows,x=>x.baleId);unique(rows,x=>x.reference);let weight=0n;for(const b of rows){reference(b.reference);const n=kg(b.weightKg);require(n>0n);weight+=n}return weight}
function checkedRides(rows){unique(rows,x=>x.rideId);const all=rows.flatMap(x=>x.baleIds);unique(all);return all}
function checkedInvoice(p){unique(p.lines,x=>x.baleId);let total=0n,cost=0n;for(const l of p.lines){require(kg(l.weightKg)>0n);total+=money(l.amount);cost+=money(l.cost)}require(total===money(p.total)&&total>0n&&cost===money(p.totalCost),"approval_conflict")}
function checkJournals(rows){const balances=new Map();for(const l of rows){require(mcpId(l.voucherKey)&&money(l.amount)>0n);const v=balances.get(l.voucherKey)??[0n,0n];v[l.side==="debit"?0:1]+=money(l.amount);balances.set(l.voucherKey,v)}require([...balances.values()].every(([a,b])=>a===b&&a>0n),"approval_conflict");return rows.reduce((n,l)=>n+(l.side==="debit"?money(l.amount):0n),0n)}
function requestFor(k,v){
 const p=inputs.get(k).parse(v);
 for(const key of ["date","productionDate","paymentDate"])if(p[key])date(p[key]);
 if(k==="proforma_create"){clean(p.name);clean(p.destination);unique(p.lines,x=>x.articleCode.trim().toUpperCase());for(const x of p.lines){clean(x.articleCode);require(money(x.pricePerBale)>0n)}}
 if(p.reference)reference(p.reference);
 if(p.expectedRevision)require(mcpId(p.expectedRevision));
 if(p.clientReference)require(mcpId(p.clientReference));
 if(p.reason)clean(p.reason);
 if(Object.hasOwn(p,"notes"))clean(p.notes,true);
 if(p.deviceEvidenceId)require(mcpOpaque(p.deviceEvidenceId)&&p.status==="Present");
 if(p.scanEvidenceId)require(mcpOpaque(p.scanEvidenceId));
 if(p.baleIds)unique(p.baleIds);
 if(p.weightPerBaleKg)require(kg(p.weightPerBaleKg)>0n);
 if(p.expectedAmount)require(money(p.expectedAmount)>0n&&p.productionDate<=p.paymentDate);
 return p;
}
function readResult(k,v,companyId,r){
 const p=outputs.get(k).parse(v);require(p.companyId===companyId&&mcpId(p.revision),"access_denied");
 for(const key of ["proformaId","date","reference","pressingBatchId","batchId","itemId","workerId"])if(Object.hasOwn(r,key))require(p[key]===r[key],"access_denied");
 if(k==="proforma_read")for(const line of p.lines){money(line.pricePerBale);scaled(line.pricePerKg,6)}
 if(k==="production_read"){const w=kg(p.totalWeightKg);require((p.baleCount===0)===(w===0n))}
 if(k==="bale_read"){reference(p.reference);require(kg(p.weightKg)>0n)}
 if(k==="pressing_read"){checkedBales(p.pendingBales);require(p.status!=="FINALIZED"||p.pendingBales.length===0)}
 if(k==="dispatch_read")checkedRides(p.rides);
 if(k==="invoice_preview_read")checkedInvoice(p);
 if(k==="sacks_read"){money(p.unitPrice);require(Object.hasOwn(p,"packs")===Object.hasOwn(p,"pcsPerPack"));if(p.pcsPerPack)require(p.packs*p.pcsPerPack<=p.pieces)}
 if(k==="attendance_read")require(p.active||p.status==="Absent");
 if(k==="bonus_read")money(p.amount);
 return p;
}
function verifyEffect(k,v,companyId,r,actor){
 const p=effects.get(k).parse(v);require(p.companyId===companyId&&mcpId(p.revision)&&mcpId(p.sourceKey),"approval_conflict");
 if(r.expectedRevision)require(p.revision===r.expectedRevision,"approval_conflict");
 for(const key of ["date","reference","productId","assignmentId","machineId","scanEvidenceId","pressingBatchId","mixBatchId","locationId","batchId","rideId","itemId","direction","workerId","productionDate","paymentDate","reviewId","cashAccountId"])if(Object.hasOwn(r,key))require(p[key]===r[key],"approval_conflict");
 if(k==="proforma_create"){
 require(!p.active&&p.sourceKey==="proforma:"+companyId+":"+r.clientReference&&p.customerId===r.customerId&&p.name===r.name&&p.destination===r.destination&&canonical(p.lines)===canonical(r.lines)&&money(p.total)===r.lines.reduce((a,l)=>a+BigInt(l.quantity)*money(l.pricePerBale),0n),"approval_conflict");
 }
 if(k==="trip_invoice"){
 unique(p.postingIds);unique(p.trips,x=>x.dispatchId);
 const sum=p.trips.reduce((n,x)=>n+money(x.customerTotal),0n);
 require(p.orderId===r.orderId&&p.sourceKey==="combined-invoice:"+companyId+":"+r.orderId&&p.postingIds.length===p.trips.length&&p.trips.every(x=>x.postedBales>0)&&sum===money(p.goods)+money(p.charges)-money(p.discounts)&&sum+money(p.originalCharges)===money(p.total)&&money(p.cost)>=0n,"approval_conflict");
 }
 if(k==="production_end"){require(p.sourceKey==="production-end:"+companyId+":"+r.date&&kg(p.totalWeightKg)>0n,"approval_conflict")}
 if(k==="bale_batch_create"){
  require(p.sourceKey==="bale-batch:"+companyId+":"+r.clientReference&&p.quantity===r.quantity&&kg(p.weightPerBaleKg)===kg(r.weightPerBaleKg)&&kg(p.totalWeightKg)===kg(r.weightPerBaleKg)*BigInt(r.quantity)&&p.sequenceEnd-p.sequenceStart+1===r.quantity&&p.referenceNumbers.length===r.quantity,"approval_conflict");
  unique(p.referenceNumbers);for(const ref of p.referenceNumbers)reference(ref);
 }
 if(k==="pressing_confirm")require(actor&&p.operatorId===actor.employeeId&&p.inventoryFinalized===false&&p.sourceKey==="pressing-scan:"+companyId+":"+r.scanEvidenceId,"approval_conflict");
 if(k==="pressing_finalize"){
  require(p.sourceKey==="pressing-finalize:"+companyId+":"+r.pressingBatchId+":"+r.expectedRevision&&sameSet(p.bales.map(x=>x.baleId),r.baleIds),"approval_conflict");
  const total=checkedBales(p.bales);require(total===kg(p.totalWeightKg)&&kg(p.mixBeforeKg)-kg(p.mixAfterKg)===total&&money(p.wipRelieved)===money(p.finishedGoodsAdded)&&money(p.wipRelieved)>0n&&checkJournals(p.journals)===money(p.wipRelieved)&&((p.remainingPending===0)===(p.batchAfter==="FINALIZED")),"approval_conflict");
 }
 if(k==="dispatch_ride"){require(p.sourceKey==="dispatch-ride:"+companyId+":"+r.rideId+":"+r.expectedRevision,"approval_conflict");unique(p.baleIds)}
 if(k==="invoice_generate"){
  require(p.sourceKey==="dispatch-invoice:"+companyId+":"+r.batchId&&p.rides.every(x=>x.status==="DISPATCHED"&&x.baleIds.length>0)&&sameSet(checkedRides(p.rides),p.lines.map(x=>x.baleId)),"approval_conflict");
  checkedInvoice(p);require(money(p.customerDebit)===money(p.total)&&checkJournals(p.journals)===money(p.total)+money(p.totalCost),"approval_conflict");
 }
 if(k==="sacks_move"){
  require(p.sourceKey==="sacks-move:"+companyId+":"+r.itemId+":"+r.expectedRevision&&p.logPieces===r.pieces&&p.afterPieces-p.beforePieces===(r.direction==="IN"?r.pieces:-r.pieces),"approval_conflict");money(p.unitPrice);
  const fields=["beforePacks","afterPacks","pcsPerPack"];const packed=fields.every(x=>Object.hasOwn(p,x));require(packed||fields.every(x=>!Object.hasOwn(p,x)),"approval_conflict");
  if(packed){require(p.beforePacks*p.pcsPerPack<=p.beforePieces&&p.afterPacks*p.pcsPerPack<=p.afterPieces,"approval_conflict");if(r.packs)require(p.logPacks===r.packs&&p.afterPacks-p.beforePacks===(r.direction==="IN"?r.packs:-r.packs)&&r.packs*p.pcsPerPack===r.pieces,"approval_conflict");else require(!Object.hasOwn(p,"logPacks")&&p.beforePacks===p.afterPacks,"approval_conflict")}
  else require(!r.packs&&!Object.hasOwn(p,"logPacks"),"approval_conflict");
 }
 if(k==="attendance_set")require(p.sourceKey==="attendance:"+companyId+":"+r.workerId+":"+r.date+":"+r.expectedRevision&&p.after===r.status&&p.notes===r.notes&&(p.active||p.after==="Absent"),"approval_conflict");
 if(k==="bonus_pay"){
  require(p.sourceKey==="factory-target-bonus-review:"+companyId+":"+r.reviewId+":paid"&&!p.payrollConflict&&p.cashAccountId!==p.expenseAccountId&&money(p.amount)===money(r.expectedAmount)&&p.journals.length===2&&checkJournals(p.journals)===money(p.amount),"approval_conflict");
  require(p.journals.some(x=>x.accountId===p.expenseAccountId&&x.side==="debit")&&p.journals.some(x=>x.accountId===p.cashAccountId&&x.side==="credit"),"approval_conflict");
 }
 return p;
}
function planParserFor(k){return compileClosedSchema(closedObject({previewId:text(43,43),plan:closedObject({companyId:id,operation:choice(k),request:specs[k].request,effect:specs[k].effect})}))}
export { specs, require, requestFor, readResult, verifyEffect, planParserFor, blockedParser };
