import { mcpAssert, mcpText, mcpFreeze } from "../mcp/common.mjs";

const limits=Object.freeze({maxRows:200,maxColumns:16,maxCellChars:160,maxFileBytes:2097152,maxExpandedBytes:8388608,maxZipEntries:256});
const names=Object.freeze(["freight","surcharge","fumigation","documentCharges","discount","otherCharges"]);
const aliases=new Map([
 ["po number","poNumber"],["container number","containerNumber"],["supplier code","supplierCode"],
 ["item barcode","barcode"],["item name","itemName"],["quantity","quantity"],["rate","rate"],["currency","currency"],
 ["charge type","chargeType"],["charge amount","chargeAmount"],["freight","freight"],["surcharge","surcharge"],
 ["fumigation","fumigation"],["document charges","documentCharges"],["discount","discount"],["other charges","otherCharges"]
]);
const key=s=>s.trim().toLowerCase().replace(/[_\s]+/g," ");
const fail=()=>mcpAssert(false,"invalid_purchase_sheet");
function decimal(s,scale){
 mcpAssert(typeof s==="string"&&/^(?:0|[1-9][0-9]{0,8})(?:\.[0-9]+)?$/.test(s)&&((s.split(".")[1]??"").length<=scale),"invalid_purchase_money");
 const [a,b=""]=s.split(".");
 return BigInt(a)*10n**BigInt(scale)+BigInt(b.padEnd(scale,"0")||"0");
}
function fixed(n,scale=2){
 mcpAssert(typeof n==="bigint"&&n>=0n&&n<=999999999999999n,"invalid_purchase_money");
 const s=n.toString().padStart(scale+1,"0");
 return scale?s.slice(0,-scale)+"."+s.slice(-scale):s;
}
function cents(s){return decimal(s,2)}
function money(s){return fixed(cents(s))}
function rowText(s){return typeof s==="string"&&s.length<=limits.maxCellChars&&!/[\u0000-\u001f\u007f]/.test(s)}
function decodeCsvText(text){
 mcpAssert(typeof text==="string"&&text.length<=limits.maxFileBytes,"invalid_purchase_sheet");
 if(text.charCodeAt(0)===0xfeff)text=text.slice(1);
 const rows=[];let row=[],cell="",quoted=false,closed=false;
 function pushCell(){if(!rowText(cell)||row.length>=limits.maxColumns)fail();row.push(cell);cell="";closed=false}
 function pushRow(){pushCell();if(rows.length>=limits.maxRows+1)fail();rows.push(row);row=[]}
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(quoted){
   if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}
   else{if(ch==="\r"||ch==="\n")fail();cell+=ch}
  }else if(ch===","){pushCell()}
  else if(ch==="\n"||ch==="\r"){if(ch==="\r"){if(text[i+1]!=="\n")fail();i++}pushRow()}
  else if(ch==='"'){if(cell!==""||closed)fail();quoted=true}
  else{if(closed)fail();cell+=ch}
  if(cell.length>limits.maxCellChars)fail();
 }
 if(quoted)fail();
 if(row.length||cell.length||closed)pushRow();
 return rows;
}
function normalizePurchaseSheet(rows,request){
 mcpAssert(Array.isArray(rows)&&rows.length>=2&&rows.length<=limits.maxRows+1,"invalid_purchase_sheet");
 const header=rows[0];
 mcpAssert(Array.isArray(header)&&header.length>=8&&header.length<=limits.maxColumns&&header.every(rowText),"invalid_purchase_sheet");
 const fields=header.map(s=>aliases.get(key(s)));
 mcpAssert(fields.every(Boolean)&&new Set(fields).size===fields.length&&["poNumber","containerNumber","supplierCode","barcode","itemName","quantity","rate","currency"].every(x=>fields.includes(x))&&fields.includes("chargeType")===fields.includes("chargeAmount"),"invalid_purchase_sheet");
 const items=[],barcodes=new Set(),separateCharges=new Set();
 const charges=Object.fromEntries(names.map(x=>[x,0n]));
 let itemCharge=false,chargeRow=false,supplierCode=null,total=0n;
 for(let i=1;i<rows.length;i++){
  const r=rows[i];
  mcpAssert(Array.isArray(r)&&r.length===header.length&&r.every(rowText),"invalid_purchase_sheet");
  if(r.every(s=>!s.trim()))continue;
  const o=Object.fromEntries(fields.map((f,j)=>[f,r[j].trim()]));
  mcpAssert(o.containerNumber===request.containerNumber&&(o.currency===request.currency||(!o.currency&&request.currency==="USD")),"unsupported_purchase_scope");
  if(o.chargeType||o.chargeAmount){
   mcpAssert(!o.poNumber&&!o.barcode&&!o.itemName&&!o.quantity&&!o.rate&&(!o.supplierCode||supplierCode===null||o.supplierCode===supplierCode)&&names.every(n=>!o[n]),"invalid_purchase_charge");
   const n=aliases.get(key(o.chargeType??""));
   mcpAssert(names.includes(n)&&!separateCharges.has(n)&&!itemCharge,"invalid_purchase_charge");
   charges[n]=cents(o.chargeAmount??"");separateCharges.add(n);chargeRow=true;
   if(o.supplierCode){if(supplierCode===null)supplierCode=o.supplierCode;else mcpAssert(supplierCode===o.supplierCode,"supplier_mismatch")}
   continue;
  }
  mcpAssert(mcpText(o.poNumber,80)&&mcpText(o.barcode,80)&&mcpText(o.supplierCode,80)&&!["__proto__","constructor","prototype"].includes(o.poNumber),"invalid_purchase_sheet");
  if(supplierCode===null)supplierCode=o.supplierCode;
  mcpAssert(supplierCode===o.supplierCode,"supplier_mismatch");
  const code=o.barcode.toUpperCase();
  mcpAssert(!barcodes.has(code),"duplicate_purchase_barcode");barcodes.add(code);
  const negative=o.quantity.startsWith("-");
  mcpAssert(!negative||(request.allowNegativeQuantities===true&&request.currency==="USD"&&Object.hasOwn(request,"supplierId")),"unsupported_purchase_quantity");
  const qty=decimal(negative?o.quantity.slice(1):o.quantity,3),rate=decimal(o.rate,4);
  mcpAssert(qty>0n,"unsupported_purchase_quantity");
  // quantity (3 decimals) * rate (4 decimals) -> cents, round half up.
  const amount=(qty*rate+50000n)/100000n;
  for(const n of names)if(o[n]){
   const value=cents(o[n]);
   if(value!==0n){mcpAssert(!chargeRow,"invalid_purchase_charge");itemCharge=true;charges[n]+=value}
  }
  total+=negative?-amount:amount;
  items.push({row:i+1,poNumber:o.poNumber,barcode:o.barcode,itemName:o.itemName,quantity:(negative?"-":"")+fixed(qty,3),rate:fixed(rate,4),lineTotal:(negative&&amount?"-":"")+fixed(amount)});
 }
 mcpAssert(items.length>0&&supplierCode!==null,"invalid_purchase_sheet");
 const extra=charges.freight+charges.surcharge+charges.fumigation+charges.documentCharges+charges.otherCharges-charges.discount;
 mcpAssert(total>0n&&total+extra>0n,"invalid_purchase_money");
 return mcpFreeze({supplierCode,items,charges:Object.fromEntries(names.map(n=>[n,fixed(charges[n])])),itemsTotal:fixed(total),chargesTotal:extra<0n?"-"+fixed(-extra):fixed(extra),grandTotal:fixed(total+extra)});
}
export { limits, names, cents, money, fixed, decodeCsvText, normalizePurchaseSheet };
