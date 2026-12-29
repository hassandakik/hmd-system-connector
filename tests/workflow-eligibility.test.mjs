import {test} from "node:test";
import assert from "node:assert/strict";
import {assertEligible} from "../scripts/workflow-eligibility.mjs";
import {sample} from "./helpers/workflow-samples.mjs";

const corrupt={
  "voucher-approval":r=>r.legs[1].nativeMinor="9007199254740992",
  "voucher-void":r=>r.childJournals.push(1),
  "pos-void":r=>r.tenders.push(2),
  "container-approval":r=>r.grams++,
  "container-void":r=>r.receipts.push(3),
  "transit-delete":r=>r.batch=1,
  "transporter-create":r=>r.account=0,
  "transporter-delete":r=>r.origin="freight",
  "payroll-approval":r=>r.payees[0].deductionsMinor="301",
  "factory-finalize":r=>r.received--,
  "product-delete":r=>r.variants[0].sales.push(4),
  "contract-delete":r=>r.deposits.push(1),
  "property-approval":r=>r.guaranteeMinor="1001",
  "property-void":r=>r.recognizedRent.push(1)
};
for(const [design,mutate] of Object.entries(corrupt))test(design+" refuses incomplete and conflicting records",()=>{
  const row=sample(design);
  assertEligible(design,row);
  for(const key of Object.keys(row)){
    const copy=structuredClone(row);
    delete copy[key];
    assert.throws(()=>assertEligible(design,copy),{code:"access_denied"},key);
  }
  mutate(row);
  assert.throws(()=>assertEligible(design,row),{code:"access_denied"});
});
