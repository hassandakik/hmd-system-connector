import { SecurityFault, canonical } from "../security/index.mjs";
import { mcpId, mcpText, mcpOpaque } from "../mcp/common.mjs";
import { compileClosedSchema, closedObject } from "../mcp/schema.mjs";

const require=(ok,code="invalid_request")=>{if(!ok)throw new SecurityFault(code)};
const text=(max,min=1)=>({type:"string",minLength:min,maxLength:max});
const integer=(minimum,maximum)=>({type:"integer",minimum,maximum});
const id=integer(1,Number.MAX_SAFE_INTEGER),revision=text(64),source=text(128),day=text(10,10),quantity=text(24),amount=text(24),reason=text(240),notes=text(240,0),bool={type:"boolean"};
const choice=(...values)=>({type:"string",maxLength:Math.max(...values.map(x=>x.length)),enum:values});
const array=(items,maxItems,minItems=0)=>({type:"array",items,maxItems,minItems});
const usd=choice("USD"),accountKind=choice("ledger","bank"),paymentKind=choice("cash","bank"),module=choice("properties"),permission=choice("administration.repair","security.permissions.manage","security.anomalies.read","factory.documents.download","factory.raw-stock.repair","files.download","inventory.cost.view","reports.builder.use");
const scoped={companyId:id,revision};
const effectBase={...scoped,sourceKey:source};
const itemReq=closedObject({variantId:id,quantity});
const erpItemReq=closedObject({stockItemId:id,quantity});
const saleLine=closedObject({variantId:id,quantity,unitPrice:amount,gross:amount,discount:amount,net:amount,cost:amount,beforeQuantity:quantity,afterQuantity:quantity});
const erpSaleLine=closedObject({stockItemId:id,quantity,unitPrice:amount,gross:amount,discount:amount,net:amount,cost:amount,beforeQuantity:quantity,afterQuantity:quantity});
const historicalLine=closedObject({saleItemId:id,variantId:id,soldQuantity:quantity,returnedQuantity:quantity,paidAmount:amount,refundedAmount:amount,cost:amount,returnedCost:amount});
const refundLine=closedObject({saleItemId:id,variantId:id,quantity,soldQuantity:quantity,previouslyReturned:quantity,originalPaid:amount,previouslyRefunded:amount,originalCost:amount,previouslyReturnedCost:amount,refundAmount:amount,restoredCost:amount,beforeQuantity:quantity,afterQuantity:quantity});
const journal=closedObject({voucherKey:source,accountKind,accountId:id,side:choice("debit","credit"),amount});
const journals=array(journal,300);
const tender=closedObject({accountKind,accountId:id,paymentKind,amount});
const draftLine=closedObject({stockItemId:id,quantity,rate:amount,amount});
const draftFields={locationId:id,items:array(draftLine,100,1),notes,total:amount};
const draft=closedObject({...scoped,draftId:id,ownerId:source,...draftFields,status:choice("draft")});
const countLine=closedObject({lineId:id,variantId:id,expectedQuantity:quantity,countedQuantity:quantity});
const stockCount=closedObject({...scoped,sessionId:id,locationId:id,status:choice("draft","counting","review","finalized","canceled"),lines:array(countLine,100)});
const countEffectLine=closedObject({lineId:id,variantId:id,expectedQuantity:quantity,countedQuantity:quantity,liveBefore:quantity,afterQuantity:quantity,beforeValue:amount,afterValue:amount,movementDelta:quantity});
const unit=closedObject({...scoped,module,unitId:id,contractId:id,asOf:day,currency:usd,status:choice("ACTIVE"),expected:amount,postedPaid:amount,scheduled:amount,outstanding:amount,notes},["companyId","revision","module","unitId","asOf","currency"]);
const payment=closedObject({...scoped,module,paymentId:id,contractId:id,unitId:id,ledgerRowId:id,accountId:id,paymentDate:day,currency:usd,amount,status:choice("POSTED","SCHEDULED","HISTORICAL"),voucherId:id},["companyId","revision","module","paymentId","contractId","unitId","ledgerRowId","paymentDate","currency","amount","status"]);
const employee=closedObject({...scoped,employeeId:id,code:text(80),department:text(100,0),active:bool,employeeType:choice("Employee","Worker")});
const party=closedObject({...scoped,partyId:id,code:text(80),name:text(160),active:bool,owned:bool});
const userPermissions=closedObject({...scoped,userId:source,role:text(80),active:bool,permissions:array(permission,8)});
const company=closedObject({...scoped,name:text(160),companyType:text(80),active:bool});
const retailSaleRead=closedObject({...scoped,saleId:id,locationId:id,shiftId:id,currency:usd,status:choice("completed","canceled"),total:amount,refunded:amount,lines:array(historicalLine,100,1)});
const saleReq={locationId:id,shiftId:id,clientReference:text(64),currency:usd,paymentAccountKind:accountKind,paymentAccountId:id,reason};
const saleEffect={...effectBase,locationId:id,shiftId:id,operatorId:source,currency:usd,subtotal:amount,discount:amount,tax:amount,total:amount,totalCost:amount,tender,shiftOpen:bool,stockOverride:bool,costVerified:bool,ordinaryStock:bool,revenueAccountId:id,cogsAccountId:id,inventoryAccountId:id,journals,periodRevision:revision};
const refundReq={saleId:id,locationId:id,shiftId:id,expectedRevision:revision,clientReference:text(64),currency:usd,items:array(closedObject({saleItemId:id,quantity}),100,1),reason};
const retireEffect=closedObject({...effectBase,partyId:id,owned:bool,before:choice("active"),after:choice("retired"),balance:amount,dependentRecords:integer(0,1000000),ledgerDigest:source});
const retailExtras={tenders:array(tender,8,1),taxAccountId:id};
const retailRequest={...saleReq,items:array(itemReq,100,1)};
const retailResult={...saleEffect,lines:array(saleLine,100,1)};
const returnResult={...effectBase,saleId:id,locationId:id,shiftId:id,operatorId:source,currency:usd,lines:array(refundLine,100,1),totalRefund:amount,totalRestoredCost:amount,taxRefund:amount,tender,originalTender:tender,previousTenderRefunded:amount,shiftOpen:bool,costVerified:bool,ordinaryStock:bool,revenueAccountId:id,cogsAccountId:id,inventoryAccountId:id,periodRevision:revision,journals};
const adjustment=closedObject({variantId:id,unitPrice:amount});
const retailPricing=closedObject({variantId:id,listPrice:amount,discount:amount,tax:amount,taxInclusive:bool,promotionId:id,override:amount},["variantId","listPrice","discount","tax"]);
const payLine=closedObject({employeeId:id,salary:amount,deduction:amount,payrollDeduction:amount,net:amount});
const erpRequest={...saleReq,items:array(erpItemReq,100,1)},erpResult={...saleEffect,lines:array(erpSaleLine,100,1)};
const mirror=closedObject({destinationCompanyId:id,sourceIntercoId:id,destinationIntercoId:id,destinationCashId:id,amount,sourceJournals:journals,destinationJournals:journals});
const rentRequest={contractId:id,unitId:id,ledgerRowId:id,accountId:id,paymentDate:day,expectedRevision:revision,clientReference:text(64),currency:usd,amount,reason},rentEffect={...effectBase,module,contractId:id,unitId:id,ledgerRowId:id,accountId:id,paymentDate:day,currency:usd,amount,beforePaid:amount,afterPaid:amount,expected:amount,periodRevision:revision,companyBusinessDate:day,incomeAccountId:id,after:choice("POSTED"),linkedTransfer:bool,journals};
const months=array(closedObject({year:integer(1900,9999),month:integer(1,12),amount}),120,1);
const specs=Object.freeze({
 rental_position:{resource:"properties.payments",action:"view",kind:"read",request:closedObject({contractId:id}),output:closedObject({...scoped,contractId:id,unitId:id,currency:usd,guarantee:amount,postedGuarantee:amount,linked:bool,prepaid:amount,advance:amount,allocations:array(closedObject({paymentId:id,date:day,amount,status:text(16),guarantee:bool,transferred:bool}),100)}),description:"Inspect the local contract guarantee, prepaid and advance ledger amounts and linked payment status."},
 guarantee_receive:{resource:"properties.payments",action:"create",kind:"sensitive",request:closedObject({contractId:id,unitId:id,expectedRevision:revision,paymentDate:day,accountId:id,amount,currency:usd,clientReference:text(64),reason}),financial:true,effect:closedObject({...effectBase,contractId:id,unitId:id,paymentDate:day,accountId:id,depositAccountId:id,amount,currency:usd,periodRevision:revision,journals}),description:"Receive one unpaid local guarantee to cash and Tenant Deposits. Rent stays unchanged."},
 payroll_run:{resource:"erp.payroll",action:"view",kind:"read",request:closedObject({runId:id}),output:closedObject({...scoped,runId:id,date:day,status:choice("DRAFT","PAID"),items:array(payLine,100,1),total:amount}),description:"Inspect a scoped payroll run and reconcile deductions and net pay."},
 payroll_draft:{resource:"erp.payroll",action:"create",kind:"sensitive",request:closedObject({date:day,employeeIds:array(id,100,1),deductions:array(closedObject({employeeId:id,deduction:amount,payrollDeduction:amount}),100,1),clientReference:text(64),reason},["date","employeeIds","clientReference","reason"]),financial:true,effect:closedObject({...effectBase,date:day,items:array(payLine,100,1),total:amount,status:choice("DRAFT")}),description:"Prepare a USD payroll draft with optional per-employee deductions for selected employees without issuing payments."},
 page_permissions:{resource:"system.settings",action:"view",kind:"read",request:closedObject({userId:source,pageId:text(120)}),output:closedObject({...scoped,userId:source,pageId:text(120),resource:text(120),actions:array(closedObject({action:text(60),allowed:bool}),60,1)}),description:"Inspect effective resource decisions for one reviewed page and member. Does not grant access."},

 retail_item:{resource:"retail.stock_items",action:"view",kind:"read",request:closedObject({variantId:id,locationId:id}),output:closedObject({...scoped,variantId:id,locationId:id,productId:id,sku:text(100),currency:usd,availableQuantity:quantity,unitPrice:amount,active:bool}),description:"Read an authorized retail variant at one location."},
 retail_sale:{resource:"retail.pos",action:"view",kind:"read",request:closedObject({saleId:id,locationId:id}),output:retailSaleRead,description:"Read an authorized retail sale and exact original/returned amounts."},
 pos_draft:{resource:"retail.pos",action:"view",kind:"read",request:closedObject({draftId:id,locationId:id}),output:draft,description:"Read an authorized own or explicitly delegated POS draft; no posted sale."},
 stock_count:{resource:"retail.stock_items",action:"view",kind:"read",request:closedObject({sessionId:id,locationId:id}),output:stockCount,description:"Read an authorized bounded stock-count session."},
 rental_unit:{resource:"properties.contracts",action:"view",kind:"read",request:closedObject({unitId:id,asOf:day}),output:unit,description:"Read one authorized Properties unit and its recorded rental balances."},
 rental_payment:{resource:"properties.payments",action:"view",kind:"read",request:closedObject({paymentId:id}),output:payment,description:"Read one authorized Properties payment; preserve posting status."},
 employee:{resource:"erp.payroll",action:"view",kind:"read",request:closedObject({employeeId:id}),output:employee,description:"Read minimal company-local ERP employee metadata; no salary, contact or identity documents."},
 customer:{resource:"erp.customers",action:"view",kind:"read",request:closedObject({partyId:id}),output:party,description:"Read minimal authorized customer master identity."},
 supplier:{resource:"erp.suppliers",action:"view",kind:"read",request:closedObject({partyId:id}),output:party,description:"Read minimal authorized supplier master identity; inherited records are marked nonowned."},
 user_permissions:{resource:"system.settings",action:"view",kind:"read",request:closedObject({userId:source}),output:userPermissions,description:"Read the named security permissions of one authorized company member; not secrets or global roles."},
 company:{resource:"system.settings",action:"view",kind:"read",request:closedObject({}),output:company,description:"Read minimal metadata for the explicitly selected authorized company."},
 draft_create:{resource:"retail.pos",action:"create",kind:"write",request:closedObject({...draftFields,clientReference:text(64)}),effect:closedObject({...effectBase,ownerId:source,...draftFields,status:choice("draft"),stockDigest:source,ledgerDigest:source}),description:"Create a nonfinancial own POS draft with exact line arithmetic."},
 draft_update:{resource:"retail.pos",action:"edit",kind:"write",request:closedObject({...draftFields,draftId:id,expectedRevision:revision}),effect:closedObject({...effectBase,draftId:id,ownerId:source,...draftFields,status:choice("draft"),stockDigest:source,ledgerDigest:source}),description:"Update one own unposted draft by revision; no posting."},
 rental_note:{resource:"properties.contracts",action:"edit",kind:"write",request:closedObject({contractId:id,expectedRevision:revision,notes}),effect:closedObject({...effectBase,module,contractId:id,notes,ledgerDigest:source}),description:"Update an authorized local contract note only, with no financial changes."},
 employee_department:{resource:"erp.payroll",action:"edit",kind:"write",request:closedObject({employeeId:id,expectedRevision:revision,department:text(100,0)}),effect:closedObject({...effectBase,employeeId:id,department:text(100,0),payrollDigest:source,accessDigest:source}),description:"Update a company-local employee department only; no salary or identity change."},
 retail_sale_post:{resource:"retail.pos",action:"create",kind:"sensitive",financial:true,request:closedObject({...retailRequest,overrides:array(adjustment,100,1),payments:array(tender,8,1)},Object.keys(retailRequest)),effect:closedObject({...retailResult,...retailExtras,pricing:array(retailPricing,100,1)},Object.keys(retailResult)),description:"Post one approved USD retail sale with promotions, tax, manager overrides and cash or bank payments."},
 erp_pos_post:{resource:"erp.sales",action:"create",kind:"sensitive",financial:true,request:closedObject({...erpRequest,destinationCompanyId:id,offlineSaleId:text(36,36)},Object.keys(erpRequest)),effect:closedObject({...erpResult,offlineSaleId:text(36,36),siteId:text(36,36),mirror},Object.keys(erpResult)),description:"Post one approved ordinary USD ERP POS sale with canonical stock and settlement."},
 retail_return:{resource:"retail.pos",action:"void",kind:"sensitive",financial:true,request:closedObject(refundReq),effect:closedObject({...returnResult,...retailExtras,originalTenders:array(tender,8,1)},Object.keys(returnResult)),description:"Return exact previously sold ordinary stock and refund original tender; no price or restock override."},
 draft_delete:{resource:"retail.pos",action:"delete",kind:"sensitive",financial:false,request:closedObject({draftId:id,locationId:id,expectedRevision:revision,reason}),effect:closedObject({...effectBase,draftId:id,locationId:id,ownerId:source,before:choice("draft"),after:choice("deleted"),stockDigest:source,ledgerDigest:source}),description:"Delete only the exact unposted own draft after human approval."},
 count_finalize:{resource:"retail.stock_items",action:"edit",kind:"sensitive",financial:true,bulk:true,request:closedObject({sessionId:id,locationId:id,expectedRevision:revision,countEvidenceId:text(43,43),reason}),effect:closedObject({...effectBase,sessionId:id,locationId:id,countEvidenceId:text(43,43),before:choice("review"),after:choice("finalized"),lines:array(countEffectLine,100,1),periodRevision:revision,costVerified:bool,ordinaryStock:bool,inventoryAccountId:id,varianceAccountId:id,journals}),description:"Finalize a complete independently verified physical count; reject stale live stock and incomplete evidence."},
 rental_receive:{resource:"properties.payments",action:"create",kind:"sensitive",financial:true,request:closedObject({...rentRequest,allocateMonths:bool},Object.keys(rentRequest)),effect:closedObject({...rentEffect,allocations:months},Object.keys(rentEffect)),description:"Receive local USD rent, optionally allocating across billing periods using the reviewed ERP schedule."},
 rental_reverse:{resource:"properties.payments",action:"reverse",kind:"sensitive",financial:true,request:closedObject({paymentId:id,expectedRevision:revision,reason}),effect:closedObject({...effectBase,module,original:payment,beforePaid:amount,afterPaid:amount,retiredVoucherId:id,originalVoucherRevision:revision,originalJournals:journals,incomeAccountId:id,groupSize:integer(1,100),periodRevision:revision,linkedTransfer:bool,after:choice("retired")}),description:"Reverse one verified ordinary posted rent payment through the canonical group-retirement workflow."},
 customer_retire:{resource:"erp.customers",action:"delete",kind:"sensitive",financial:true,request:closedObject({partyId:id,expectedRevision:revision,reason}),effect:retireEffect,description:"Retire one owned zero-balance customer with no dependent records; no hard delete."},
 supplier_retire:{resource:"erp.suppliers",action:"delete",kind:"sensitive",financial:true,request:closedObject({partyId:id,expectedRevision:revision,reason}),effect:retireEffect,description:"Retire one owned zero-balance supplier with no dependent records; never inherited master data."},
 permission_revoke:{resource:"system.settings",action:"manage_settings",kind:"sensitive",financial:false,request:closedObject({userId:source,expectedRevision:revision,remove:array(permission,7,1),reason}),effect:closedObject({...effectBase,userId:source,role:text(80),before:array(permission,8),after:array(permission,8),protectedMember:bool,beforeEpoch:source,afterEpoch:source,sessionsInvalidated:bool}),description:"Revoke exact existing non-administrative named permissions of a nonprotected company member; no grant or role change."}
});
const inputs=new Map(Object.entries(specs).map(([k,s])=>[k,compileClosedSchema(s.request)]));
const outputs=new Map(Object.entries(specs).filter(([,s])=>s.kind==="read").map(([k,s])=>[k,compileClosedSchema(s.output)]));
const effects=new Map(Object.entries(specs).filter(([,s])=>s.kind!=="read").map(([k,s])=>[k,compileClosedSchema(s.effect)]));
const blockedParser=compileClosedSchema(closedObject({status:choice("blocked"),code:choice("invalid_state","invalid_account","invalid_location","invalid_item","insufficient_stock","stale_revision","duplicate_source","closed_period","unsupported_currency","unsupported_workflow","dependent_records","unverified_evidence","shift_closed","discount_approval_required","refund_exceeds_original","protected_member","access_denied","too_many_rows")}));
function scaled(v,scale,signed=false){
 require(typeof v==="string"&&/^-?(?:0|[1-9][0-9]{0,11})(?:\.[0-9]+)?$/.test(v));
 const neg=v.startsWith("-"),[a,b=""]=(neg?v.slice(1):v).split(".");
 require((signed||!neg)&&b.length<=scale);
 const n=BigInt(a)*10n**BigInt(scale)+BigInt(b.padEnd(scale,"0")||"0");require(!neg||n!==0n);
 return neg?-n:n;
}
const qty=(v,s=false)=>scaled(v,3,s),money=(v,s=false)=>scaled(v,2,s);
function date(v){require(/^\d{4}-\d{2}-\d{2}$/.test(v));const d=new Date(v+"T00:00:00Z");require(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v&&v>="2000-01-01"&&v<="2100-12-31")}
function clean(v,empty=false){require((empty&&v==="")||(mcpText(v,240)&&v===v.trim()))}
function unique(rows,key=x=>x){const values=rows.map(key);require(new Set(values).size===values.length,"approval_conflict")}
function sameSet(a,b){return a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x))}
function lineAmount(q,rate){return (qty(q)*money(rate)+500n)/1000n}
function checkDraft(p){unique(p.items,x=>x.stockItemId);let total=0n;for(const l of p.items){require(qty(l.quantity)>0n&&money(l.rate)>0n&&money(l.amount)===lineAmount(l.quantity,l.rate));total+=money(l.amount)}require(total===money(p.total));clean(p.notes,true)}
function checkJournals(rows){const sums=new Map();for(const j of rows){require(mcpId(j.voucherKey)&&money(j.amount)>0n);const a=sums.get(j.voucherKey)??[0n,0n];a[j.side==="debit"?0:1]+=money(j.amount);sums.set(j.voucherKey,a)}require([...sums.values()].every(([dr,cr])=>dr===cr&&dr>0n),"approval_conflict");return rows.reduce((s,j)=>s+(j.side==="debit"?money(j.amount):0n),0n)}
function targetNet(rows,kind,id){return rows.filter(x=>x.accountKind===kind&&x.accountId===id).reduce((s,x)=>s+(x.side==="debit"?money(x.amount):-money(x.amount)),0n)}
function checkTender(p){require(p.tender.paymentKind===(p.tender.accountKind==="bank"?"bank":"cash"))}
function exactAccountNet(rows,expected){
 const actual=new Map();
 for(const j of rows){const key=j.accountKind+":"+j.accountId;actual.set(key,(actual.get(key)??0n)+(j.side==="debit"?money(j.amount):-money(j.amount)))}
 const keys=expected.map(x=>x[0]);require(new Set(keys).size===keys.length,"approval_conflict");
 require(actual.size===expected.filter(x=>x[1]!==0n).length&&expected.every(([k,n])=>n===0n?!actual.has(k):actual.get(k)===n),"approval_conflict");
}
function validateParts(parts){
 unique(parts,x=>x.accountKind+":"+x.accountId);
 for(const x of parts){checkTender({tender:x});require(money(x.amount)>0n)}
 return parts.reduce((a,b)=>a+money(b.amount),0n);
}
function retailAccounting(p,total,cost,sign,tax){
 const parts=p.tenders??[p.tender];
 require(validateParts(parts)===total&&canonical(parts[0])===canonical(p.tender)&&total>tax&&Boolean(p.taxAccountId)===(tax>0n),"approval_conflict");
 require(checkJournals(p.journals)===total+cost,"approval_conflict");
 exactAccountNet(p.journals,[...parts.map(t=>[t.accountKind+":"+t.accountId,sign*money(t.amount)]),["ledger:"+p.revenueAccountId,-sign*(total-tax)],["ledger:"+p.cogsAccountId,sign*cost],["ledger:"+p.inventoryAccountId,-sign*cost],...(tax?[["ledger:"+p.taxAccountId,-sign*tax]]:[])]);
}
function inclusiveTax(p,l){
 const row=p.pricing?.find(x=>x.variantId===l.variantId);
 return row?.taxInclusive?money(row.tax):0n;
}
function verifyRetailPrice(p,r){
 if(!p.pricing){require(!r.overrides&&!r.payments&&!p.tenders&&!p.taxAccountId&&money(p.discount)===0n&&money(p.tax)===0n);return}
 require(sameSet(p.lines.map(l=>l.variantId),p.pricing.map(l=>l.variantId)));
 let tax=0n;
 for(const l of p.lines){
 const row=p.pricing.find(x=>x.variantId===l.variantId),o=r.overrides?.find(x=>x.variantId===l.variantId);
 require(o?.unitPrice===row.override&&money(row.listPrice)===money(l.unitPrice)&&money(row.discount)===money(l.discount));
 if(money(row.discount)>0n)require(row.promotionId||o);
 tax+=money(row.tax);
 }
 require(tax===money(p.tax)&&(!r.payments?!p.tenders:canonical(p.tenders)===canonical(r.payments)));
}
function verifyRefundParts(p,refund){
 const originals=p.originalTenders??[p.originalTender],parts=p.tenders??[p.tender];
 const originalTotal=validateParts(originals);let prior=money(p.previousTenderRefunded),left=refund;
 require(canonical(originals[0])===canonical(p.originalTender)&&prior+refund<=originalTotal&&Boolean(p.tenders)===Boolean(p.originalTenders));
 let i=0;
 for(const orig of originals){
 const amount=money(orig.amount),used=prior<amount?prior:amount;prior-=used;
 const take=left<amount-used?left:amount-used;
 if(take){const t=parts[i++];require(t&&t.accountId===orig.accountId&&t.accountKind===orig.accountKind&&money(t.amount)===take);left-=take}
 }
 require(!left&&i===parts.length);
}
function saleAccounts(p,revenue,cost,sign=1n){
 exactAccountNet(p.journals,[[p.tender.accountKind+":"+p.tender.accountId,sign*revenue],["ledger:"+p.revenueAccountId,-sign*revenue],["ledger:"+p.cogsAccountId,sign*cost],["ledger:"+p.inventoryAccountId,-sign*cost]]);
}
function checkPayment(p,companyId){require(p.companyId===companyId&&mcpId(p.revision));date(p.paymentDate);require(p.status==="HISTORICAL" ? !Object.hasOwn(p,"voucherId") : Object.hasOwn(p,"accountId"));require(money(p.amount)>0n&&(p.status!=="POSTED"||Object.hasOwn(p,"voucherId")))}
function requestFor(k,v){
 const p=inputs.get(k).parse(v);
 for(const d of ["asOf","paymentDate","date"])if(p[d])date(p[d]);
 for(const key of ["expectedRevision","clientReference","userId"])if(p[key])require(mcpId(p[key]));
 if(p.reason)clean(p.reason);
 for(const key of ["notes","department"])if(Object.hasOwn(p,key))clean(p[key],true);
 if(["draft_create","draft_update"].includes(k))checkDraft(p);
 if(k==="erp_pos_post"&&p.offlineSaleId)require(!p.destinationCompanyId&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(p.offlineSaleId));
 if(["retail_sale_post","erp_pos_post","retail_return"].includes(k)){const key=k==="retail_sale_post"?"variantId":k==="erp_pos_post"?"stockItemId":"saleItemId";unique(p.items,x=>x[key]);for(const l of p.items)require(qty(l.quantity)>0n)}
 if(k==="retail_sale_post"){
  unique(p.overrides??[],x=>x.variantId);
  for(const o of p.overrides??[])require(money(o.unitPrice)>0n&&p.items.some(x=>x.variantId===o.variantId));
  if(p.payments){validateParts(p.payments);require(p.payments[0].accountKind===p.paymentAccountKind&&p.payments[0].accountId===p.paymentAccountId)}
 }
 if(k==="payroll_draft"){
  unique(p.employeeIds);
  unique(p.deductions??[],x=>x.employeeId);
  for(const d of p.deductions??[])require(p.employeeIds.includes(d.employeeId)&&money(d.deduction)+money(d.payrollDeduction)>0n);
 }
 if(k==="guarantee_receive")require(money(p.amount)>0n);
 if(p.countEvidenceId)require(mcpOpaque(p.countEvidenceId));
 if(k==="rental_receive")require(money(p.amount)>0n);
 if(k==="permission_revoke"){unique(p.remove);require(!p.remove.includes("security.permissions.manage"),"access_denied")}
 return p;
}
function payroll(p){
 date(p.date);unique(p.items,x=>x.employeeId);
 let total=0n;for(const i of p.items){require(money(i.salary)-money(i.deduction)-money(i.payrollDeduction)===money(i.net));total+=money(i.net)}
 require(total===money(p.total));
}
function readResult(k,v,companyId,r){
 const p=outputs.get(k).parse(v);require(p.companyId===companyId&&mcpId(p.revision),"access_denied");
 for(const key of ["runId","pageId","contractId","variantId","locationId","saleId","draftId","sessionId","unitId","asOf","paymentId","employeeId","partyId","userId"])if(Object.hasOwn(r,key))require(p[key]===r[key],"access_denied");
 if(k==="payroll_run")payroll(p);
 if(k==="page_permissions")unique(p.actions,x=>x.action);
 if(k==="rental_position"){money(p.guarantee);money(p.postedGuarantee);money(p.prepaid);money(p.advance);unique(p.allocations,x=>x.paymentId);for(const a of p.allocations){date(a.date);money(a.amount)}}
 if(k==="retail_item"){qty(p.availableQuantity);money(p.unitPrice)}
 if(k==="retail_sale"){
  unique(p.lines,x=>x.saleItemId);let paid=0n,refund=0n;
  for(const l of p.lines){require(qty(l.soldQuantity)>0n&&qty(l.returnedQuantity)<=qty(l.soldQuantity)&&money(l.refundedAmount)<=money(l.paidAmount)&&money(l.returnedCost)<=money(l.cost));paid+=money(l.paidAmount);refund+=money(l.refundedAmount)}
  require(paid===money(p.total)&&refund===money(p.refunded));
 }
 if(k==="pos_draft"){checkDraft(p);require(mcpId(p.ownerId))}
 if(k==="stock_count"){unique(p.lines,x=>x.lineId);unique(p.lines,x=>x.variantId);for(const l of p.lines){qty(l.expectedQuantity);qty(l.countedQuantity)}}
 if(k==="rental_unit"){
  const fields=["contractId","status","expected","postedPaid","scheduled","outstanding","notes"];
  require(fields.every(x=>Object.hasOwn(p,x))||fields.every(x=>!Object.hasOwn(p,x)));
  if(p.contractId){const e=money(p.expected),paid=money(p.postedPaid);money(p.scheduled);require(money(p.outstanding,true)===e-paid);clean(p.notes,true)}
 }
 if(k==="rental_payment")checkPayment(p,companyId);
 if(k==="user_permissions")unique(p.permissions);
 return p;
}
function verifyEffect(k,v,companyId,r,actor){
 const p=effects.get(k).parse(v);require(p.companyId===companyId&&mcpId(p.revision)&&mcpId(p.sourceKey),"approval_conflict");
 if(r.expectedRevision)require(p.revision===r.expectedRevision,"approval_conflict");
 for(const key of ["locationId","shiftId","saleId","draftId","sessionId","countEvidenceId","unitId","contractId","ledgerRowId","accountId","paymentDate","employeeId","partyId","userId","notes","department"])if(Object.hasOwn(r,key))require(p[key]===r[key],"approval_conflict");
 if(k==="payroll_draft"){payroll(p);require(p.date===r.date&&sameSet(r.employeeIds,p.items.map(x=>x.employeeId))&&p.items.every(x=>{
   const d=r.deductions?.find(row=>row.employeeId===x.employeeId);
   return money(x.net)>0n&&money(x.deduction)===money(d?.deduction??"0.00")&&money(x.payrollDeduction)===money(d?.payrollDeduction??"0.00");
 })&&p.sourceKey==="payroll-draft:"+companyId+":"+r.clientReference)}
 if(k==="guarantee_receive"){
 require(p.sourceKey==="guarantee:"+companyId+":"+r.clientReference&&money(p.amount)===money(r.amount)&&checkJournals(p.journals)===money(r.amount));
 exactAccountNet(p.journals,[["ledger:"+r.accountId,money(r.amount)],["ledger:"+p.depositAccountId,-money(r.amount)]]);
 }
 if(p.periodRevision)require(mcpId(p.periodRevision),"approval_conflict");
 if(p.ownerId)require(actor&&p.ownerId===actor.employeeId,"access_denied");
 if(p.operatorId)require(actor&&p.operatorId===actor.employeeId,"access_denied");
 for(const field of ["stockDigest","ledgerDigest","payrollDigest","accessDigest"])if(Object.hasOwn(p,field))require(mcpId(p[field]),"approval_conflict");
 if(k==="draft_create"||k==="draft_update"){
  checkDraft(p);require(canonical(p.items)===canonical(r.items)&&money(p.total)===money(r.total)&&p.sourceKey===(k==="draft_create"?"draft:"+companyId+":"+r.clientReference:"draft-edit:"+companyId+":"+r.draftId+":"+r.expectedRevision),"approval_conflict");
 }
 if(k==="draft_delete")require(p.sourceKey==="draft-delete:"+companyId+":"+r.draftId+":"+r.expectedRevision,"approval_conflict");
 if(k==="rental_note")require(p.sourceKey==="rental-note:"+companyId+":"+r.contractId+":"+r.expectedRevision,"approval_conflict");
 if(k==="employee_department")require(p.sourceKey==="employee-dept:"+companyId+":"+r.employeeId+":"+r.expectedRevision,"approval_conflict");
 if(k==="retail_sale_post"||k==="erp_pos_post"){
  if(k==="erp_pos_post"){
   const m=p.mirror,t=money(p.total);
   require(p.offlineSaleId===r.offlineSaleId&&!!p.siteId===!!r.offlineSaleId&&m?.destinationCompanyId===r.destinationCompanyId,"approval_conflict");
   if(m){
    require(m.destinationCompanyId!==companyId&&money(m.amount)===t&&checkJournals(m.sourceJournals)===t&&checkJournals(m.destinationJournals)===t);
    exactAccountNet(m.sourceJournals,[["ledger:"+m.sourceIntercoId,t],["ledger:"+p.tender.accountId,-t]]);
    exactAccountNet(m.destinationJournals,[["ledger:"+m.destinationCashId,t],["ledger:"+m.destinationIntercoId,-t]]);
   }
  }
  const key=k==="retail_sale_post"?"variantId":"stockItemId";
  require(p.sourceKey===k+":"+companyId+":"+r.clientReference&&p.shiftOpen&&!p.stockOverride&&p.costVerified&&p.ordinaryStock&&sameSet(p.lines.map(x=>x[key]),r.items.map(x=>x[key])),"approval_conflict");
  const requested=new Map(r.items.map(x=>[x[key],qty(x.quantity)]));let gross=0n,discount=0n,net=0n,cost=0n;
  for(const l of p.lines){
   const q=qty(l.quantity),g=money(l.gross),d=money(l.discount),n=money(l.net);
   require(q===requested.get(l[key])&&q>0n&&money(l.unitPrice)>0n&&g===lineAmount(l.quantity,l.unitPrice)&&d<=g&&n===g-d-inclusiveTax(p,l)&&qty(l.beforeQuantity)-qty(l.afterQuantity)===q,"approval_conflict");
   // Initial no-discount subset. Promotion/manual override requires distinct ERP evidence.
   require(k==="retail_sale_post"||d===0n,"approval_conflict");gross+=g;discount+=d;net+=n;cost+=money(l.cost);
  }
  if(k==="retail_sale_post"){
   verifyRetailPrice(p,r);
   require(gross===money(p.subtotal)&&discount===money(p.discount)&&net+money(p.tax)===money(p.total)&&cost===money(p.totalCost)&&p.tender.accountKind===r.paymentAccountKind&&p.tender.accountId===r.paymentAccountId,"approval_conflict");
   retailAccounting(p,money(p.total),cost,1n,money(p.tax));
  }else{
  checkTender(p);require(gross===money(p.subtotal)&&discount===money(p.discount)&&net===money(p.total)&&net>0n&&money(p.tax)===0n&&cost===money(p.totalCost)&&p.tender.accountKind===r.paymentAccountKind&&p.tender.accountId===r.paymentAccountId&&money(p.tender.amount)===net&&checkJournals(p.journals)===net+cost&&targetNet(p.journals,p.tender.accountKind,p.tender.accountId)===net,"approval_conflict");saleAccounts(p,net,cost);}
 }
 if(k==="retail_return"){
  require(p.sourceKey==="retail-return:"+companyId+":"+r.saleId+":"+r.clientReference&&p.shiftOpen&&p.costVerified&&p.ordinaryStock&&sameSet(p.lines.map(x=>x.saleItemId),r.items.map(x=>x.saleItemId)),"approval_conflict");
  const requested=new Map(r.items.map(x=>[x.saleItemId,qty(x.quantity)]));unique(p.lines,x=>x.variantId);let refund=0n,cost=0n;
  for(const l of p.lines){
   const q=qty(l.quantity),sold=qty(l.soldQuantity),prior=qty(l.previouslyReturned),paid=money(l.originalPaid),prev=money(l.previouslyRefunded),origCost=money(l.originalCost),prevCost=money(l.previouslyReturnedCost);
   require(q===requested.get(l.saleItemId)&&q>0n&&sold>0n&&q+prior<=sold&&prev<=paid&&prevCost<=origCost&&qty(l.afterQuantity)-qty(l.beforeQuantity)===q,"approval_conflict");
   // Verify cumulative pro-rata cent allocation, including exact final remainder.
   const expected=(paid*(prior+q)+sold/2n)/sold-prev,expectedCost=(origCost*(prior+q)+sold/2n)/sold-prevCost;
   require(expected>=0n&&expectedCost>=0n&&money(l.refundAmount)===expected&&money(l.restoredCost)===expectedCost,"approval_conflict");refund+=expected;cost+=expectedCost;
  }
  verifyRefundParts(p,refund);require(refund===money(p.totalRefund)&&refund>0n&&cost===money(p.totalRestoredCost),"approval_conflict");retailAccounting(p,refund,cost,-1n,money(p.taxRefund));
 }
 if(k==="count_finalize"){
  require(p.sourceKey==="stock-count:"+companyId+":"+r.sessionId&&p.costVerified&&p.ordinaryStock,"approval_conflict");unique(p.lines,x=>x.lineId);unique(p.lines,x=>x.variantId);
  let value=0n,net=0n;for(const l of p.lines){const before=qty(l.liveBefore),after=qty(l.afterQuantity),delta=after-before,vd=money(l.afterValue)-money(l.beforeValue);
   require(before===qty(l.expectedQuantity)&&after===qty(l.countedQuantity)&&qty(l.movementDelta,true)===delta&&(delta===0n?vd===0n:delta>0n?vd>=0n:vd<=0n),"approval_conflict");value+=vd<0n?-vd:vd;net+=vd;
  }require(checkJournals(p.journals)===value&&p.inventoryAccountId!==p.varianceAccountId&&p.journals.every(j=>j.accountKind==="ledger"&&[p.inventoryAccountId,p.varianceAccountId].includes(j.accountId))&&targetNet(p.journals,"ledger",p.inventoryAccountId)===net&&targetNet(p.journals,"ledger",p.varianceAccountId)===-net,"approval_conflict");
 }
 if(k==="rental_receive"){
  const paid=money(p.beforePaid),after=money(p.afterPaid),a=money(r.amount);date(p.companyBusinessDate);
  require(!!r.allocateMonths===!!p.allocations);
  if(p.allocations){
   const keys=p.allocations.map(x=>x.year*12+x.month);
   require(keys.every((x,i)=>!i||keys[i-1]<x)&&p.allocations.every(x=>money(x.amount)>0n)&&p.allocations.reduce((t,x)=>t+money(x.amount),0n)===a,"approval_conflict");
  }
  require(p.sourceKey==="rental-receipt:"+companyId+":"+r.clientReference&&!p.linkedTransfer&&r.paymentDate<=p.companyBusinessDate&&money(p.amount)===a&&after-paid===(p.allocations?money(p.allocations[0].amount):a)&&after<=money(p.expected)&&checkJournals(p.journals)===a&&targetNet(p.journals,"ledger",r.accountId)===a,"approval_conflict");exactAccountNet(p.journals,[["ledger:"+r.accountId,a],["ledger:"+p.incomeAccountId,-a]]);
 }
 if(k==="rental_reverse"){
  const orig=p.original;checkPayment(orig,companyId);
  require(p.sourceKey==="rental-reverse:"+companyId+":"+r.paymentId&&orig.paymentId===r.paymentId&&orig.revision===r.expectedRevision&&orig.status==="POSTED"&&p.retiredVoucherId===orig.voucherId&&p.groupSize===1&&mcpId(p.originalVoucherRevision)&&!p.linkedTransfer&&money(p.beforePaid)-money(p.afterPaid)===money(orig.amount)&&checkJournals(p.originalJournals)===money(orig.amount),"approval_conflict");exactAccountNet(p.originalJournals,[["ledger:"+orig.accountId,money(orig.amount)],["ledger:"+p.incomeAccountId,-money(orig.amount)]]);
 }
 if(k==="customer_retire"||k==="supplier_retire")require(p.sourceKey===k+":"+companyId+":"+r.partyId+":"+r.expectedRevision&&p.owned&&money(p.balance,true)===0n&&p.dependentRecords===0,"approval_conflict");
 if(k==="permission_revoke"){
  unique(p.before);unique(p.after);
  require(actor&&p.userId!==actor.employeeId&&!p.protectedMember&&!["Admin","Owner","Developer","POS"].includes(p.role)&&p.sourceKey==="perm-revoke:"+companyId+":"+r.userId+":"+r.expectedRevision&&r.remove.every(x=>p.before.includes(x))&&sameSet(p.after,p.before.filter(x=>!r.remove.includes(x)))&&mcpId(p.beforeEpoch)&&mcpId(p.afterEpoch)&&p.beforeEpoch!==p.afterEpoch&&p.sessionsInvalidated===true,"approval_conflict");
 }
 return p;
}
function planParserFor(k){return compileClosedSchema(closedObject({previewId:text(43,43),plan:closedObject({companyId:id,operation:choice(k),request:specs[k].request,effect:specs[k].effect})}))}
export { specs, require, requestFor, readResult, verifyEffect, planParserFor, blockedParser };
