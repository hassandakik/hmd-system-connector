import assert from "node:assert/strict";
import test from "node:test";

import { createLinkedReceiptReversalIntegration } from "../src/inventory/linked-receipt-reversal.mjs";
import { createPhase7Inventory, ERP_COMMIT } from "../src/inventory/index.mjs";
import { createNodeSecurityCrypto } from "../src/security/node-crypto.mjs";

const actor=Object.freeze({employeeId:"requester",authEpoch:"a1",enrollmentEpoch:"e1",clientId:"client",familyId:"family",resource:"https://isolated.invalid/mcp"});
const request=Object.freeze({tradeId:41,expectedVersion:2,receiptId:71,requestKey:"linked-receipt-reverse-1",postingDate:"2026-12-18",reason:"Permanently reverse the pristine synthetic receipt",confirmPermanentReversal:true,confirmNoSupplierOrIntercompanyPaymentReversed:true});
const plan=Object.freeze({status:"ready",tradeId:41,tradeVersion:2,sourceCompanyId:2,destinationCompanyId:5,relationshipId:11,relationshipVersion:4,containerId:31,containerNumber:"SYN-31",receiptId:71,locationId:7,accountingBasis:"git",landedCost:"515.00",localChargeTotal:"0.00",inventoryValue:"515.00",rows:[{stockItemId:101,quantity:"3.000",value:"309.00",originalMovementId:801,currentQuantity:"3.000",currentValue:"309.00",afterQuantity:"0.000",afterValue:"0.00"},{stockItemId:102,quantity:"2.000",value:"206.00",originalMovementId:802,currentQuantity:"2.000",currentValue:"206.00",afterQuantity:"0.000",afterValue:"0.00"}],originalVouchers:[{kind:"receipt",voucherId:901,lines:[{accountId:9,side:"debit",amount:"515.00"},{accountId:10,side:"credit",amount:"515.00"}]}],reversalVouchers:[{kind:"receipt",voucherKey:"linked-receipt-reversal-base-71",lines:[{accountId:9,side:"credit",amount:"515.00"},{accountId:10,side:"debit",amount:"515.00"}]}],effectRevision:"linked-receipt-reversal-revision-1"});

function fixture(effect=plan){
 const calls={reverse:0};
 const layer=createLinkedReceiptReversalIntegration({reviewId:"linked-receipt-reversal-review-1",clock:{now:()=>1_800_000_000_000},crypto:createNodeSecurityCrypto(),services:{
  authorizeLinkedReceiptReversal:async(_c,_a,companyId)=>companyId===2,
  planLinkedReceiptReversal:async()=>effect,
  reverseLinkedReceiptAtomically:async(_c,_a,_companyId,approvalPlan,key)=>{calls.reverse++;assert.equal(key,approvalPlan.request.requestKey);return {receiptId:"linked-receipt-reversal-71"}}
 }});
 return {layer,calls};
}

test("linked receipt reversal binds exact stock and preserved voucher evidence to approval",async()=>{
 const {layer,calls}=fixture();
 const [previewTool,postTool]=layer.tools;
 const preview=await previewTool.operation.execute({},actor,{operationId:previewTool.operation.id,version:previewTool.operation.version,resource:previewTool.operation.resource,action:"view",risk:"read",companyId:2,input:request});
 assert.equal(preview.status,"ready");
 assert.equal(preview.plan.canonicalPlan.originalVouchers[0].voucherId,901);
 assert.equal(preview.plan.canonicalPlan.reversalVouchers[0].lines[0].side,"credit");
 const input={previewId:preview.previewId,plan:preview.plan};
 const intent={operationId:postTool.operation.id,version:postTool.operation.version,resource:postTool.operation.resource,action:"reverse",risk:"sensitive",companyId:2,input,idempotencyKey:request.requestKey};
 assert.equal(layer.checkApprovalIntent(actor,intent),true);
 assert.deepEqual(await postTool.operation.execute({},actor,intent),{receiptId:"linked-receipt-reversal-71"});
 assert.equal(calls.reverse,1);
});

test("linked receipt reversal refuses altered effects, actor substitution and mismatched key",async()=>{
 const {layer,calls}=fixture();
 const [previewTool,postTool]=layer.tools;
 const preview=await previewTool.operation.execute({},actor,{operationId:previewTool.operation.id,version:previewTool.operation.version,resource:previewTool.operation.resource,action:"view",risk:"read",companyId:2,input:request});
 const base={operationId:postTool.operation.id,version:postTool.operation.version,resource:postTool.operation.resource,action:"reverse",risk:"sensitive",companyId:2,input:{previewId:preview.previewId,plan:preview.plan},idempotencyKey:request.requestKey};
 const altered=structuredClone(base);altered.input.plan.canonicalPlan.rows[0].afterValue="1.00";
 await assert.rejects(()=>postTool.operation.execute({},actor,altered));
 await assert.rejects(()=>postTool.operation.execute({},actor,{...base,idempotencyKey:"another-reversal-key"}));
 assert.equal(layer.checkApprovalIntent({...actor,authEpoch:"a2"},base),false);
 assert.equal(calls.reverse,0);
});

test("linked receipt reversal fails closed for charges or unbalanced voucher evidence",async()=>{
 const {layer}=fixture();
 const [previewTool]=layer.tools;
 const intent={operationId:previewTool.operation.id,version:previewTool.operation.version,resource:previewTool.operation.resource,action:"view",risk:"read",companyId:2,input:request};
 const charged=createLinkedReceiptReversalIntegration({reviewId:"linked-receipt-reversal-review-1",clock:{now:()=>1_800_000_000_000},crypto:createNodeSecurityCrypto(),services:{authorizeLinkedReceiptReversal:async()=>true,planLinkedReceiptReversal:async()=>({...plan,localChargeTotal:"1.00",inventoryValue:"516.00"}),reverseLinkedReceiptAtomically:async()=>({receiptId:"never"})}});
 await assert.rejects(()=>charged.tools[0].operation.execute({},actor,intent));
 const unbalanced=createLinkedReceiptReversalIntegration({reviewId:"linked-receipt-reversal-review-1",clock:{now:()=>1_800_000_000_000},crypto:createNodeSecurityCrypto(),services:{authorizeLinkedReceiptReversal:async()=>true,planLinkedReceiptReversal:async()=>({...plan,reversalVouchers:[{...plan.reversalVouchers[0],lines:[{accountId:9,side:"credit",amount:"514.00"},{accountId:10,side:"debit",amount:"515.00"}]}]}),reverseLinkedReceiptAtomically:async()=>({receiptId:"never"})}});
 await assert.rejects(()=>unbalanced.tools[0].operation.execute({},actor,intent));
});

test("phase 7 registers reversal only when its dedicated reviewed services are configured",()=>{
 const services={authorizeLinkedReceiptReversal:async()=>true,planLinkedReceiptReversal:async()=>plan,reverseLinkedReceiptAtomically:async()=>({receiptId:"linked-receipt-reversal-71"})};
 const base={environment:"isolated",productionEnabled:false,erpCommit:ERP_COMMIT,bindings:[],clock:{now:()=>1_800_000_000_000},crypto:createNodeSecurityCrypto()};
 assert.equal(createPhase7Inventory(base).tools.length,0);
 const layer=createPhase7Inventory({...base,linkedReceiptReversalReviewId:"linked-receipt-reversal-review-1",linkedReceiptReversalServices:services});
 assert.deepEqual(layer.tools.map(tool=>tool.name),["hmd_linked_receipt_reversal_preview","hmd_linked_receipt_reversal_post"]);
});

test("separate historical charge journal requires evidence and an exact inverse",async()=>{
 const effect=structuredClone(plan);
 effect.localChargeTotal="5.00";effect.inventoryValue="520.00";
 effect.rows[0].currentValue=effect.rows[0].value="314.00";
 const lines=[{accountId:9,side:"debit",amount:"5.00"},{accountId:11,side:"credit",amount:"5.00"}];
 effect.originalVouchers.push({kind:"charges",voucherId:902,lines});
 effect.reversalVouchers.push({kind:"charges",voucherKey:"reverse-902",lines:lines.map(x=>({...x,side:x.side==="debit"?"credit":"debit"}))});
 const {layer}=fixture(effect),op=layer.tools[0].operation;
 const preview=input=>op.execute({},actor,{operationId:op.id,version:op.version,companyId:2,input});
 await assert.rejects(()=>preview(request));
 const approved={...request,confirmedLocalChargeCorrection:true,localChargeEvidence:"Verified original charge journal"};
 assert.equal((await preview(approved)).status,"ready");
 effect.reversalVouchers[1].lines[0].accountId=18;
 await assert.rejects(()=>preview(approved));
});
