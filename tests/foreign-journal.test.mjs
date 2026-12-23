import test from "node:test";
import assert from "node:assert/strict";
import { requestFor, verifyEffect } from "../src/accounting/contracts.mjs";

const key="journal_post";
const entry=(targetId,side,amount)=>({targetId,targetKind:"ledger",side,amount,narration:""});
const request={businessDate:"2026-12-01",currency:"CDF",exchangeRate:"2800",clientReference:"case-1",
 reason:"Supplier journal",lines:[entry(1,"debit","5600"),entry(2,"credit","2800"),entry(3,"credit","2800")]};
test("foreign journals bind each approved leg and the exact base total",()=>{
 const r=requestFor(key,request);
 const effect={companyId:7,revision:"rev-1",periodRevision:"period-1",businessDate:r.businessDate,
  effectiveDate:r.businessDate,currency:r.currency,exchangeRate:r.exchangeRate,baseTotal:"2.000000",
  voucherType:"Journal",sourceModule:"ERP",sourceKey:"phase8:7:journal_post:case-1",total:"5600",lines:r.lines};
 assert.equal(verifyEffect(key,effect,7,r).baseTotal,"2.000000");
 for(const patch of [{exchangeRate:"2799"},{baseTotal:"2.000001"},{lines:r.lines.slice().reverse()}])
  assert.throws(()=>verifyEffect(key,{...effect,...patch},7,r));
});
test("invalid rates and hidden rounding legs are rejected before approval",()=>{
 for(const exchangeRate of [undefined,"0","-1","Infinity","1.0000001"])
  assert.throws(()=>requestFor(key,{...request,exchangeRate}));
 assert.throws(()=>requestFor(key,{...request,currency:"USD"}));
 assert.throws(()=>requestFor(key,{...request,exchangeRate:"3",lines:[entry(1,"debit","2"),entry(2,"credit","1"),entry(3,"credit","1")]}));
});
test("reversals preserve original rate, currency and base amount",()=>{
 const key="voucher_reverse",businessDate=request.businessDate;
 const original={companyId:7,voucherId:22,revision:"rev-1",voucherType:"Journal",businessDate,
 currency:"CDF",status:"posted",isReversal:false,sourceModule:"ERP",effectiveDate:businessDate,total:"5600",
 lines:request.lines,exchangeRate:"2800",baseTotal:"2.000000"};
 const r=requestFor(key,{voucherId:22,expectedRevision:"rev-1",businessDate,reason:"Reverse journal"});
 const effect={companyId:7,revision:"rev-2",periodRevision:"period-1",businessDate,effectiveDate:businessDate,
  currency:"CDF",exchangeRate:"2800",baseTotal:"2.000000",voucherType:"Journal",sourceModule:"ERP",
  sourceKey:"voucher-reversal:7:22",total:"5600",original,
  lines:request.lines.map(l=>({...l,side:l.side==="credit"?"debit":"credit"}))};
 assert.equal(verifyEffect(key,effect,7,r).baseTotal,"2.000000");
 for(const patch of [{exchangeRate:"2799"},{baseTotal:"2.000001"},{currency:"USD"},{original:{...original,isReversal:true}}])
  assert.throws(()=>verifyEffect(key,{...effect,...patch},7,r));
});
