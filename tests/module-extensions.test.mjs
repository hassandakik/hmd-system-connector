import assert from "node:assert/strict";
import test from "node:test";
import {requestFor,verifyEffect} from "../src/factory/contracts.mjs";
import {requestFor as remaining} from "../src/remaining/contracts.mjs";

test("combined invoices reconcile distinct signed trips and original charges",()=>{
 const request=requestFor("trip_invoice",{orderId:15,date:"2026-12-22",reason:"Reviewed trips"});
 const plan={companyId:3,revision:"a".repeat(64),sourceKey:"combined-invoice:3:15",orderId:15,date:request.date,customerId:23,
 postingIds:["51","52"],trips:[{dispatchId:"20",customerTotal:"12.50",postedBales:1},{dispatchId:"24",customerTotal:"15.00",postedBales:2}],
 goods:"25.00",charges:"3.00",discounts:"0.50",originalCharges:"5.00",total:"32.50",cost:"20.00",postCOGS:true};
 const verify=extra=>verifyEffect("trip_invoice",{...plan,...extra},3,request);
 verify({});
 for(const change of [{total:"32.51"},{postingIds:["51","51"]},{orderId:16},{originalCharges:"0.00"},{trips:[plan.trips[0],plan.trips[0]]}])assert.throws(()=>verify(change));
});
test("reject ambiguous drafts and forged device statuses",()=>{
 assert.throws(()=>requestFor("proforma_create",{customerId:1,name:"Bales",destination:"Port",clientReference:"p1",reason:"Draft",lines:["A","a"].map(articleCode=>({articleCode,quantity:1,pricePerBale:"5.00"}))}));
 assert.throws(()=>requestFor("attendance_set",{workerId:5,date:"2026-12-22",expectedRevision:"1".repeat(64),notes:"",status:"Absent",deviceEvidenceId:"A".repeat(43)}));
 assert.throws(()=>remaining("payroll_draft",{date:"2026-12-22",employeeIds:[12,12],clientReference:"ref",reason:"Review"}));
});
test("POS cannot combine offline and mirrored settlement",()=>{
 const sale={locationId:1,shiftId:1,currency:"USD",reason:"Verified",clientReference:"ref",paymentAccountId:1,paymentAccountKind:"ledger",items:[{stockItemId:2,quantity:"1.000"}],offlineSaleId:"027d7472-4a29-4bb3-a4aa-5b30e4ad631f"};
 remaining("erp_pos_post",sale);
 assert.throws(()=>remaining("erp_pos_post",{...sale,destinationCompanyId:2}));
 assert.throws(()=>remaining("erp_pos_post",{...sale,offlineSaleId:"z".repeat(36)}));
});

test("payroll binds both deduction amounts to the selected employee", async()=>{
 const {verifyEffect:check}=await import("../src/remaining/contracts.mjs");
 const d={employeeId:11,deduction:"3.15",payrollDeduction:"10.10"};
 const base={date:"2026-12-22",employeeIds:[11],clientReference:"run",reason:"Review"};
 const parse=deductions=>remaining("payroll_draft",{...base,deductions});
 const r=parse([d]);
 const item={...d,salary:"324.00",net:"310.75"};
 const effect={date:r.date,companyId:3,items:[item],total:item.net,status:"DRAFT",revision:"a".repeat(64),sourceKey:"payroll-draft:3:run"};
 check("payroll_draft",effect,3,r);
 for(const rows of [[d,d],[{...d,employeeId:12}],[{...d,deduction:"-1"}],[{...d,deduction:"0.001"}]]) assert.throws(()=>parse(rows));
 assert.throws(()=>check("payroll_draft",{...effect,items:[{...item,deduction:"10.10",payrollDeduction:"3.15"}]},3,r));
 assert.throws(()=>check("payroll_draft",effect,3,remaining("payroll_draft",base)));
});
