import assert from "node:assert/strict";
import test from "node:test";

import { createLinkedReceiptIntegration } from "../src/inventory/linked-receipt.mjs";
import { createNodeSecurityCrypto } from "../src/security/node-crypto.mjs";

const actor=Object.freeze({employeeId:"requester",authEpoch:"a1",enrollmentEpoch:"e1",clientId:"client",familyId:"family",resource:"https://isolated.invalid/mcp"});
const request=Object.freeze({tradeId:41,expectedVersion:3,requestKey:"linked-receipt-test-1",postingDate:"2026-12-17",locationId:7,inventoryAccountId:9,arrivalEvidence:"Synthetic warehouse arrival evidence",reason:"Receive approved synthetic container",confirmPhysicalArrival:true,confirmNoAdditionalUnpostedCharges:true});
const plan=Object.freeze({status:"ready",tradeId:41,tradeVersion:3,sourceCompanyId:2,destinationCompanyId:5,relationshipId:11,relationshipVersion:4,containerId:31,containerNumber:"SYN-31",sourceOrderIds:[81,82],sourceOrderNumbers:["PO-81","PO-82"],destinationOrderId:91,destinationOrderNumber:"OTW-91",locationId:7,inventoryAccountId:9,landedCost:"515.00",localCharges:[],localChargeTotal:"0.00",inventoryValue:"515.00",rows:[{stockItemId:101,quantity:"3.000",landedValue:"309.00"},{stockItemId:102,quantity:"2.000",landedValue:"206.00"}],journal:[{voucherKey:"destination-receipt",accountId:9,side:"debit",amount:"515.00"},{voucherKey:"destination-receipt",accountId:10,side:"credit",amount:"515.00"}],chargeJournals:[],effectRevision:"linked-receipt-revision-1"});
const chargedRequest=Object.freeze({...request,requestKey:"linked-offload-charges-test-1",localCharges:[{kind:"duties",description:"Customs duties",amount:"10.00",creditAccountId:12},{kind:"transport",description:"Port to warehouse",amount:"5.00",creditAccountId:13},{kind:"additional",description:"Handling",amount:"2.75",creditAccountId:13}]});
const chargedPlan=Object.freeze({...plan,inventoryValue:"532.75",rows:[{stockItemId:101,quantity:"3.000",landedValue:"319.65"},{stockItemId:102,quantity:"2.000",landedValue:"213.10"}],localCharges:chargedRequest.localCharges,localChargeTotal:"17.75",chargeJournals:[{position:0,kind:"duties",description:"Customs duties",voucherKey:"linked-local-charge-41-0",debitAccountId:9,creditAccountId:12,amount:"10.00"},{position:1,kind:"transport",description:"Port to warehouse",voucherKey:"linked-local-charge-41-1",debitAccountId:9,creditAccountId:13,amount:"5.00"},{position:2,kind:"additional",description:"Handling",voucherKey:"linked-local-charge-41-2",debitAccountId:9,creditAccountId:13,amount:"2.75"}],effectRevision:"linked-receipt-charged-revision-1"});

function fixture(canonicalPlan=plan){
 const calls={post:0};
 const layer=createLinkedReceiptIntegration({reviewId:"linked-receipt-review-1",clock:{now:()=>1_800_000_000_000},crypto:createNodeSecurityCrypto(),services:{
  authorizeLinkedReceipt:async(_c,_a,companyId)=>companyId===2,
  planLinkedReceipt:async()=>canonicalPlan,
  receiveLinkedAtomically:async(_c,_a,_companyId,approvalPlan,key)=>{calls.post++;assert.equal(key,approvalPlan.request.requestKey);return {receiptId:"linked-receipt-1"}}
 }});
 return {layer,calls};
}

test("linked receipt binds one exact canonical plan to approval and idempotency",async()=>{
 const {layer,calls}=fixture();
 const [previewTool,postTool]=layer.tools;
 const preview=await previewTool.operation.execute({},actor,{operationId:previewTool.operation.id,version:previewTool.operation.version,resource:previewTool.operation.resource,action:"view",risk:"read",companyId:2,input:request});
 assert.equal(preview.status,"ready");
 assert.equal(preview.plan.canonicalPlan.destinationOrderId,91);
 const input={previewId:preview.previewId,plan:preview.plan};
 const intent={operationId:postTool.operation.id,version:postTool.operation.version,resource:postTool.operation.resource,action:"finalize",risk:"sensitive",companyId:2,input,idempotencyKey:request.requestKey};
 assert.equal(layer.checkApprovalIntent(actor,intent),true);
 assert.deepEqual(await postTool.operation.execute({},actor,intent),{receiptId:"linked-receipt-1"});
 assert.equal(calls.post,1);
});

test("linked receipt refuses altered plan, actor substitution and mismatched request key",async()=>{
 const {layer,calls}=fixture();
 const [previewTool,postTool]=layer.tools;
 const preview=await previewTool.operation.execute({},actor,{operationId:previewTool.operation.id,version:previewTool.operation.version,resource:previewTool.operation.resource,action:"view",risk:"read",companyId:2,input:request});
 const base={operationId:postTool.operation.id,version:postTool.operation.version,resource:postTool.operation.resource,action:"finalize",risk:"sensitive",companyId:2,input:{previewId:preview.previewId,plan:preview.plan},idempotencyKey:request.requestKey};
 const altered=structuredClone(base);altered.input.plan.canonicalPlan.inventoryValue="516.00";
 await assert.rejects(()=>postTool.operation.execute({},actor,altered));
 await assert.rejects(()=>postTool.operation.execute({},actor,{...base,idempotencyKey:"other-key"}));
 assert.equal(layer.checkApprovalIntent({...actor,authEpoch:"a2"},base),false);
 assert.equal(calls.post,0);
});

test("linked receipt binds exact local offload charges, paid-from accounts and capitalized allocation",async()=>{
 const {layer,calls}=fixture(chargedPlan);
 const [previewTool,postTool]=layer.tools;
 const preview=await previewTool.operation.execute({},actor,{operationId:previewTool.operation.id,version:previewTool.operation.version,resource:previewTool.operation.resource,action:"view",risk:"read",companyId:2,input:chargedRequest});
 assert.equal(preview.plan.canonicalPlan.localChargeTotal,"17.75");
 assert.equal(preview.plan.canonicalPlan.inventoryValue,"532.75");
 assert.deepEqual(preview.plan.canonicalPlan.chargeJournals.map(({debitAccountId,creditAccountId,amount})=>({debitAccountId,creditAccountId,amount})),[
  {debitAccountId:9,creditAccountId:12,amount:"10.00"},
  {debitAccountId:9,creditAccountId:13,amount:"5.00"},
  {debitAccountId:9,creditAccountId:13,amount:"2.75"},
 ]);
 const input={previewId:preview.previewId,plan:preview.plan};
 const intent={operationId:postTool.operation.id,version:postTool.operation.version,resource:postTool.operation.resource,action:"finalize",risk:"sensitive",companyId:2,input,idempotencyKey:chargedRequest.requestKey};
 assert.equal(layer.checkApprovalIntent(actor,intent),true);
 const altered=structuredClone(intent);altered.input.plan.canonicalPlan.chargeJournals[0].creditAccountId=13;
 await assert.rejects(()=>postTool.operation.execute({},actor,altered));
 assert.deepEqual(await postTool.operation.execute({},actor,intent),{receiptId:"linked-receipt-1"});
 assert.equal(calls.post,1);
});
