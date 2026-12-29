const empty=(...keys)=>Object.fromEntries(keys.map(k=>[k,[]]));
const dependencies=()=>empty("movements","sales","receipts","listings","reservations","counts","transfers");
const samples={
  "voucher-approval":{posted:false,legs:["debit","credit"].map((side,i)=>({
    side,accountId:i+1,currency:"CDF",nativeMinor:"9007199254740993",baseMinor:"77500"
  }))},
  "voucher-void":{posted:false,managed:false,...empty("settlements","reconciliations","allocations","childJournals")},
  "pos-void":{posted:false,shift:3,openShift:3,...empty("tenders","receipts","stockIssues")},
  "container-approval":{supplier:7,freightMinor:"0",currency:"USD",exceptions:[],grams:2500,lines:[{item:3,grams:2500}]},
  "container-void":empty("trades","charges","movements","receipts"),
  "transit-delete":{origin:"manual",batch:null,...empty("sharedWith","journals","shipments","dependents")},
  "transporter-create":{carrier:8,account:2,annotations:[]},
  "transporter-delete":{origin:"transporter-create",...empty("ledgerEntries","freightCharges","generatedLines")},
  "payroll-approval":{currency:"USD",period:"2026-12",netMinor:"9700",payees:[
    {employee:1,grossMinor:"10000",deductionsMinor:"300",netMinor:"9700",attendanceRevision:"r3"}
  ],disbursements:[],postings:[]},
  "factory-finalize":{received:30,expected:30,exceptions:[],pendingAllocations:[],postedVouchers:["pv1"],lots:["lot1"]},
  "product-delete":{id:1,...dependencies(),variants:[{id:3,...dependencies()}]},
  "contract-delete":{started:false,occupied:false,...empty("billing","deposits","payments","transfers","vouchers","signedDocuments")},
  "property-approval":{unit:1,tenant:2,lease:3,account:4,currency:"USD",fxNumerator:"1",fxDenominator:"1",
    totalMinor:"6000",guaranteeMinor:"1000",months:[{month:"2026-12",rentMinor:"5000"}],
    ...empty("transfers","receipts","recognizedRent")},
  "property-void":{posted:false,...empty("vouchers","transfers","guaranteeMovements","recognizedRent")}
};
export const sample=design=>structuredClone(samples[design]);
