import { mcpId, mcpText } from "../mcp/common.mjs";
import { SecurityFault } from "../security/index.mjs";
import { compileClosedSchema, closedObject } from "../mcp/schema.mjs";
const require=(ok,code="invalid_request")=>{if(!ok)throw new SecurityFault(code)};
const text=(max,min=1)=>({type:"string",minLength:min,maxLength:max});
const integer=(minimum,maximum)=>({type:"integer",minimum,maximum});
const id=integer(1,Number.MAX_SAFE_INTEGER),rev=text(128),token=text(43,43),day=text(10,10),quantity=text(24),amount=text(24),reason=text(240);
const choice=(...values)=>({type:"string",maxLength:Math.max(...values.map(x=>x.length)),enum:values});
const array=(items,maxItems,minItems=0)=>({type:"array",items,maxItems,minItems});
const patchFields={eta:day,transporter:text(100),numberPlate:text(40),trackingLocation:text(120),borderDate:day,docsSentDate:day};
const patchSchema=closedObject(patchFields,[]);
const trackingSchema=closedObject({companyId:id,containerId:id,revision:rev,status:text(40),...patchFields},["companyId","containerId","revision"]);
const stockSchema=closedObject({companyId:id,stockItemId:id,locationId:id,revision:rev,quantity,value:amount},["companyId","stockItemId","locationId","revision"]);
const chargesSchema=closedObject({companyId:id,containerId:id,revision:rev,currency:choice("USD"),duties:amount,transportFees:amount,officeCharges:amount,transferCharges:amount,totalCharges:amount},["companyId","containerId","revision"]);
const balance=closedObject({stockItemId:id,locationId:id,beforeQuantity:quantity,afterQuantity:quantity,beforeValue:amount,afterValue:amount});
const original=closedObject({stockItemId:id,locationId:id,quantityDelta:quantity,valueDelta:amount});
const journal=closedObject({voucherKey:rev,accountId:id,side:choice("debit","credit"),amount});
const retirement=closedObject({voucherId:id,revision:rev});
const additional=closedObject({description:text(120),amount,accountId:id});
const transferItem=closedObject({stockItemId:id,quantity});
const effectSchema=closedObject({companyId:id,revision:rev,sourceRevision:rev,stock:array(balance,200,1),originalStock:array(original,200),journals:array(journal,400),retirements:array(retirement,100),originalRetirements:array(retirement,100)});
const blockedSchema=closedObject({status:choice("blocked"),code:choice("insufficient_stock","invalid_location","invalid_item","invalid_account","invalid_period","invalid_state","already_posted","dependent_movements","unsupported_workflow","stale_revision","unverified_valuation")});
const blockedParser=compileClosedSchema(blockedSchema),effectParser=compileClosedSchema(effectSchema);
const specs={
 tracking_read:{resource:"erp.containers",action:"view",kind:"read",request:closedObject({containerId:id}),output:trackingSchema,description:"Read authorized stored container tracking information; does not query carriers."},
 stock_read:{resource:"erp.inventory",action:"view",kind:"read",request:closedObject({stockItemId:id,locationId:id}),output:stockSchema,description:"Read the authorized stock balance for one item and location."},
 offload_charges_read:{resource:"erp.containers",action:"view",kind:"read",request:closedObject({containerId:id}),output:chargesSchema,description:"Read authorized stored USD offload charges and duties."},
 tracking_update:{resource:"erp.containers",action:"edit",kind:"write",request:closedObject({containerId:id,expectedRevision:rev,patch:patchSchema}),description:"Update only ordinary tracking fields on a company-owned container; no status, fee or posting changes."},
 stock_transfer:{resource:"erp.stock_transfers",action:"create",kind:"sensitive",request:closedObject({sourceLocationId:id,destinationLocationId:id,businessDate:day,items:array(transferItem,100,1),reason}),description:"Post a same-company stock transfer with no negative inventory override."},
 stock_adjust:{resource:"erp.stock_items",action:"edit",kind:"sensitive",request:closedObject({stockItemId:id,locationId:id,direction:choice("add","subtract"),quantity,businessDate:day,reason}),description:"Make one authorized stock quantity adjustment without negative stock or user-supplied valuation."},
 container_offload:{resource:"erp.containers",action:"finalize",kind:"sensitive",request:closedObject({containerId:id,locationId:id,businessDate:day,currency:choice("USD"),duties:amount,dutiesAccountId:id,transportFees:amount,transportAccountId:id,officeCharges:amount,officeChargesAccountId:id,officeCashAccountId:id,transferCharges:amount,additionalCharges:array(additional,20),reason},["containerId","locationId","businessDate","currency","duties","transportFees","officeCharges","transferCharges","additionalCharges","reason"]),description:"Post a first ordinary local container offload, with explicit USD charges and canonical inventory valuation."},
 offload_reverse:{resource:"erp.containers",action:"reverse",kind:"sensitive",request:closedObject({containerId:id,offloadId:id,businessDate:day,reason}),description:"Reverse an exact previously posted ordinary offload, subject to downstream checks."},
 transfer_reverse:{resource:"erp.vouchers",action:"reverse",kind:"sensitive",request:closedObject({voucherId:id,businessDate:day,reason}),description:"Reverse a posted ordinary stock transfer using persisted movement values."},
 adjustment_reverse:{resource:"erp.vouchers",action:"reverse",kind:"sensitive",request:closedObject({voucherId:id,businessDate:day,reason}),description:"Reverse an ordinary posted stock-adjustment voucher with exact original movement evidence; not a quick-adjust repair."}
};
const reverseKeys=new Set(["offload_reverse","transfer_reverse","adjustment_reverse"]);
const parsers=new Map(Object.entries(specs).map(([k,s])=>[k,compileClosedSchema(s.request)]));
const outputs=new Map(Object.entries(specs).filter(([,s])=>s.output).map(([k,s])=>[k,compileClosedSchema(s.output)]));
function decimal(raw,scale,signed=false){
 require(typeof raw==="string"&&/^-?(?:0|[1-9][0-9]{0,8})(?:\.[0-9]+)?$/.test(raw));
 const negative=raw.startsWith("-"),[whole,fraction=""]=(negative?raw.slice(1):raw).split(".");
 require((signed||!negative)&&fraction.length<=scale);
 const n=BigInt(whole)*10n**BigInt(scale)+BigInt(fraction.padEnd(scale,"0")||"0");
 require(!negative||n!==0n);
 return negative?-n:n;
}
const qty=(x,signed=false)=>decimal(x,3,signed),money=(x,signed=false)=>decimal(x,2,signed);
function date(s){require(/^\d{4}-\d{2}-\d{2}$/.test(s));const d=new Date(s+"T00:00:00Z");require(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s&&s>="2000-01-01"&&s<="2100-12-31")}
function strings(o){for(const v of Object.values(o))if(typeof v==="string")require(mcpText(v,240)&&v.trim()===v)}
function requestFor(k,value){
 const p=parsers.get(k).parse(value);strings(p);
 if(p.businessDate)date(p.businessDate);
 if(p.expectedRevision)require(mcpId(p.expectedRevision));
 if(k==="tracking_update"){require(Object.keys(p.patch).length>0);strings(p.patch);for(const d of ["eta","borderDate","docsSentDate"])if(p.patch[d])date(p.patch[d])}
 if(k==="stock_transfer"){
  require(p.sourceLocationId!==p.destinationLocationId&&new Set(p.items.map(x=>x.stockItemId)).size===p.items.length);
  for(const x of p.items)require(qty(x.quantity)>0n);
 }
 if(k==="stock_adjust")require(qty(p.quantity)>0n);
 if(k==="container_offload"){
  for(const [field,account] of [["duties","dutiesAccountId"],["transportFees","transportAccountId"],["officeCharges","officeChargesAccountId"]]){
   const positive=money(p[field])>0n;require(positive===Object.hasOwn(p,account));
   if(field==="officeCharges")require(positive===Object.hasOwn(p,"officeCashAccountId"));
  }
  money(p.transferCharges);
  for(const c of p.additionalCharges){strings(c);require(money(c.amount)>0n)}
 }
 return p;
}
function readResult(k,v,companyId,r){
 const p=outputs.get(k).parse(v);
 require(p.companyId===companyId&&mcpId(p.revision),"access_denied");
 for(const field of ["containerId","stockItemId","locationId"])if(Object.hasOwn(r,field))require(p[field]===r[field],"access_denied");
 for(const d of ["eta","borderDate","docsSentDate"])if(p[d])date(p[d]);
 if(Object.hasOwn(p,"quantity"))qty(p.quantity,true);
 if(Object.hasOwn(p,"value"))money(p.value,true);
 if(k==="offload_charges_read")for(const field of ["duties","transportFees","officeCharges","transferCharges","totalCharges"])if(Object.hasOwn(p,field))money(p[field]);
 return p;
}
const stockKey=r=>r.stockItemId+":"+r.locationId;
const delta=r=>({q:qty(r.afterQuantity)-qty(r.beforeQuantity),v:money(r.afterValue)-money(r.beforeValue)});
function uniqueRows(rows,key){const m=new Map();for(const r of rows){const k=key(r);require(!m.has(k),"approval_conflict");m.set(k,r)}return m}
function verifyEffect(k,raw,companyId,r){
 const p=effectParser.parse(raw);
 require(p.companyId===companyId&&mcpId(p.revision)&&mcpId(p.sourceRevision),"approval_conflict");
 const rows=uniqueRows(p.stock,stockKey),orig=uniqueRows(p.originalStock,stockKey);
 const retiring=uniqueRows(p.retirements,x=>x.voucherId),originalRetiring=uniqueRows(p.originalRetirements,x=>x.voucherId);
 for(const v of [...p.retirements,...p.originalRetirements])require(mcpId(v.revision),"approval_conflict");
 for(const row of rows.values()){const d=delta(row);require(d.q!==0n||d.v!==0n,"approval_conflict")}
 if(!reverseKeys.has(k))require(orig.size===0&&retiring.size===0&&originalRetiring.size===0,"approval_conflict");
 if(k==="stock_transfer"){
  require(rows.size===r.items.length*2,"approval_conflict");
  for(const item of r.items){const src=rows.get(item.stockItemId+":"+r.sourceLocationId),dst=rows.get(item.stockItemId+":"+r.destinationLocationId);
   require(src&&dst,"approval_conflict");const a=delta(src),b=delta(dst),q=qty(item.quantity);
   require(a.q===-q&&b.q===q&&a.v<=0n&&b.v===-a.v,"approval_conflict");
  }
 }else if(k==="stock_adjust"){
  require(rows.size===1,"approval_conflict");const row=rows.get(r.stockItemId+":"+r.locationId);require(row,"approval_conflict");const d=delta(row),q=qty(r.quantity);
  require(r.direction==="add"?d.q===q&&d.v>=0n:d.q===-q&&d.v<=0n,"approval_conflict");
 }else if(k==="container_offload"){
  for(const row of rows.values()){const d=delta(row);require(row.locationId===r.locationId&&d.q>0n&&d.v>=0n,"approval_conflict")}
 }else if(reverseKeys.has(k)){
  require(orig.size===rows.size&&orig.size>0&&retiring.size===originalRetiring.size,"approval_conflict");
  for(const [key,row] of rows){const old=orig.get(key);require(old,"approval_conflict");const d=delta(row);require(d.q===-qty(old.quantityDelta,true)&&d.v===-money(old.valueDelta,true),"approval_conflict")}
  for(const [id,retired] of retiring)require(originalRetiring.get(id)?.revision===retired.revision,"approval_conflict");
  // Initial voucher reversal path must name and retire the exact target.
  if(k!=="offload_reverse")require(retiring.has(r.voucherId),"approval_conflict");
  if(k==="offload_reverse")for(const old of orig.values())require(qty(old.quantityDelta,true)>0n&&money(old.valueDelta,true)>=0n,"approval_conflict");
  if(k==="transfer_reverse"){
   const groups=new Map();
   for(const old of orig.values()){const g=groups.get(old.stockItemId)??[];g.push({q:qty(old.quantityDelta,true),v:money(old.valueDelta,true)});groups.set(old.stockItemId,g)}
   for(const g of groups.values())require(g.length===2&&g[0].q!==0n&&g[0].q===-g[1].q&&g[0].v===-g[1].v&&(g[0].q>0n?g[0].v>=0n:g[0].v<=0n),"approval_conflict");
  }
 }
 const journals=new Map();
 for(const j of p.journals){require(mcpId(j.voucherKey)&&money(j.amount)>0n,"approval_conflict");const b=journals.get(j.voucherKey)??{debit:0n,credit:0n};b[j.side]+=money(j.amount);journals.set(j.voucherKey,b)}
 require([...journals.values()].every(x=>x.debit===x.credit&&x.debit>0n),"approval_conflict");
 // Nonzero inventory value changes require explicit accounting evidence, not
 // an empty plan. Exact account policy and ledger parity remain host duties.
 const netValue=[...rows.values()].reduce((s,row)=>s+delta(row).v,0n);
 require(netValue===0n||journals.size>0||retiring.size>0,"approval_conflict");
 return p;
}
function planParserFor(k){return compileClosedSchema(closedObject({previewId:token,plan:closedObject({companyId:id,operation:choice(k),request:specs[k].request,effect:effectSchema})}))}
export { specs, reverseKeys, require, requestFor, readResult, verifyEffect, planParserFor, blockedParser };
