// Evaluate the locked, server-owned projection, never caller-supplied record data.
import {requireSecurity as check,identifier} from "../src/security/primitives.mjs";
const nonempty=a=>Array.isArray(a)&&a.length>0;
const distinct=a=>nonempty(a)&&a.every(identifier)&&new Set(a).size===a.length;
const clear=(r,...fields)=>fields.every(k=>Array.isArray(r[k])&&r[k].length===0);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const amount=n=>typeof n==="string"&&/^(0|[1-9][0-9]{0,28})$/.test(n);
const money=n=>amount(n)&&n!=="0";
const currency=c=>typeof c==="string"&&/^[A-Z]{3}$/.test(c);
function voucher(r){
  if(!nonempty(r.legs)||r.legs.length<2||r.legs.length>5000)return false;
  let base=0n;
  const sums=new Map();
  for(const leg of r.legs){
    if(!currency(leg.currency)||!money(leg.nativeMinor)||!money(leg.baseMinor)||
       !["debit","credit"].includes(leg.side)||!positive(leg.accountId))return false;
    const sign=leg.side==="debit"?1n:-1n;
    base+=sign*BigInt(leg.baseMinor);
    sums.set(leg.currency,(sums.get(leg.currency)??0n)+sign*BigInt(leg.nativeMinor));
  }
  return base===0n&&[...sums.values()].every(x=>x===0n);
}
function payroll(r){
  if(!currency(r.currency)||!identifier(r.period)||!nonempty(r.payees)||!amount(r.netMinor))return false;
  const people=new Set();
  let total=0n;
  for(const item of r.payees){
    if(!positive(item.employee)||people.has(item.employee)||!amount(item.grossMinor)||
      !amount(item.deductionsMinor)||!amount(item.netMinor)||!identifier(item.attendanceRevision))return false;
    if(BigInt(item.grossMinor)-BigInt(item.deductionsMinor)!==BigInt(item.netMinor))return false;
    people.add(item.employee);
    total+=BigInt(item.netMinor);
  }
  return total===BigInt(r.netMinor)&&clear(r,"disbursements","postings");
}
function property(r){
  if(![r.unit,r.tenant,r.lease,r.account].every(positive)||!currency(r.currency)||
    !money(r.fxNumerator)||!money(r.fxDenominator)||!money(r.totalMinor)||!amount(r.guaranteeMinor)||
    !Array.isArray(r.months)||!clear(r,"transfers","receipts","recognizedRent"))return false;
  let total=BigInt(r.guaranteeMinor);
  const seen=new Set();
  for(const item of r.months){
    if(typeof item.month!=="string"||!/^\d{4}-(0[1-9]|1[0-2])$/.test(item.month)||
      seen.has(item.month)||!money(item.rentMinor))return false;
    total+=BigInt(item.rentMinor);
    seen.add(item.month);
  }
  return total===BigInt(r.totalMinor);
}
const guards={
  "voucher-approval":r=>r.posted===false&&voucher(r),
  "voucher-void":r=>r.posted===false&&r.managed===false&&clear(r,"settlements","reconciliations","allocations","childJournals"),
  "pos-void":r=>r.posted===false&&positive(r.shift)&&r.shift===r.openShift&&clear(r,"tenders","receipts","stockIssues"),
  "container-approval":r=>positive(r.supplier)&&amount(r.freightMinor)&&currency(r.currency)&&
    clear(r,"exceptions")&&nonempty(r.lines)&&r.lines.every(x=>positive(x.item)&&positive(x.grams))&&
    positive(r.grams)&&r.lines.reduce((n,x)=>n+BigInt(x.grams),0n)===BigInt(r.grams),
  "container-void":r=>clear(r,"trades","charges","movements","receipts"),
  "transit-delete":r=>r.origin==="manual"&&r.batch===null&&clear(r,"sharedWith","journals","shipments","dependents"),
  "transporter-create":r=>positive(r.carrier)&&positive(r.account)&&Array.isArray(r.annotations),
  "transporter-delete":r=>r.origin==="transporter-create"&&clear(r,"ledgerEntries","freightCharges","generatedLines"),
  "payroll-approval":payroll,
  "factory-finalize":r=>positive(r.received)&&r.received===r.expected&&clear(r,"exceptions","pendingAllocations")&&
    distinct(r.postedVouchers)&&distinct(r.lots),
  "product-delete":r=>nonempty(r.variants)&&new Set(r.variants.map(x=>x.id)).size===r.variants.length&&
    [r,...r.variants].every(x=>positive(x.id)&&clear(x,"movements","sales","receipts","listings","reservations","counts","transfers")),
  "contract-delete":r=>r.started===false&&r.occupied===false&&clear(r,"billing","deposits","payments","transfers","vouchers","signedDocuments"),
  "property-approval":property,
  "property-void":r=>r.posted===false&&clear(r,"vouchers","transfers","guaranteeMovements","recognizedRent")
};
export function assertEligible(design,record){
  let allowed=false;
  try { allowed=Object.hasOwn(guards,design)&&guards[design](record)===true; }
  catch { allowed=false; }
  check(allowed,"access_denied");
}
