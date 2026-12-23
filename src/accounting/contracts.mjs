import { canonical, SecurityFault } from "../security/index.mjs";
import { mcpId, mcpText } from "../mcp/common.mjs";
import { compileClosedSchema, closedObject } from "../mcp/schema.mjs";

const require=(ok,code="invalid_request")=>{if(!ok)throw new SecurityFault(code)};
const text=(max,min=1)=>({type:"string",minLength:min,maxLength:max});
const integer=(minimum,maximum)=>({type:"integer",minimum,maximum});
const id=integer(1,Number.MAX_SAFE_INTEGER),revision=text(128),day=text(10,10),amount=text(24),reason=text(240),currency=text(3,3);
const choice=(...values)=>({type:"string",maxLength:Math.max(...values.map(x=>x.length)),enum:values});
const array=(items,maxItems,minItems=0)=>({type:"array",items,maxItems,minItems});
const targetKind=choice("ledger","bank","customer","supplier");
const voucherType=choice("Journal","Receipt","Payment");
const side=choice("debit","credit");
const line=closedObject({targetKind,targetId:id,side,amount,narration:text(240,0)});
const statementRow=closedObject({entryId:id,voucherId:id,bookedOn:day,debit:amount,credit:amount,runningBalance:amount});
const trialRow=closedObject({targetKind:choice("ledger","bank","customer","supplier","employee","fixed_asset","factory_supplier","missing_account"),targetId:id,openingDebit:amount,openingCredit:amount,periodDebit:amount,periodCredit:amount,closingDebit:amount,closingCredit:amount});
const totals=closedObject({openingDebit:amount,openingCredit:amount,periodDebit:amount,periodCredit:amount,closingDebit:amount,closingCredit:amount});
const voucher=closedObject({companyId:id,voucherId:id,revision,voucherType,businessDate:day,currency:choice("USD","ZMW","CDF","CFA","EUR","AUD"),exchangeRate:text(21),baseTotal:text(24),status:choice("posted","draft","retired"),isReversal:{type:"boolean"},sourceModule:choice("ERP"),effectiveDate:day,total:amount,lines:array(line,100,2)},["companyId", "voucherId", "revision", "voucherType", "businessDate", "currency", "status", "isReversal", "sourceModule", "effectiveDate", "total", "lines"]);
const recon=closedObject({companyId:id,statementId:id,statementLineId:id,accountKind:choice("ledger","bank"),accountId:id,currency,statementAmount:amount,revision,status:choice("unmatched","matched"),matchId:id,voucherEntryId:id,voucherId:id,entryAmount:amount,entryCurrency:currency,entryLive:{type:"boolean"}},["companyId","statementId","statementLineId","accountKind","accountId","currency","statementAmount","revision","status"]);
const journalReq=closedObject({businessDate:day,currency:choice("USD","ZMW","CDF","CFA","XOF","EUR","AUD"),exchangeRate:text(21),clientReference:text(64),reason,lines:array(line,100,2)},["businessDate","currency","clientReference","reason","lines"]);
const cashReq=closedObject({businessDate:day,currency:choice("USD","ZMW","CDF","CFA","XOF","EUR","AUD"),clientReference:text(64),reason,cashAccountKind:choice("ledger","bank"),cashAccountId:id,counterpartKind:targetKind,counterpartId:id,amount,exchangeRate:text(21)},["businessDate", "currency", "clientReference", "reason", "cashAccountKind", "cashAccountId", "counterpartKind", "counterpartId", "amount"]);
const postingEffect=closedObject({companyId:id,revision,periodRevision:revision,businessDate:day,effectiveDate:day,currency:choice("USD","ZMW","CDF","CFA","XOF","EUR","AUD"),voucherType,sourceModule:choice("ERP"),sourceKey:revision,total:amount,lines:array(line,100,2),exchangeRate:text(21),baseTotal:text(24)},["companyId", "revision", "periodRevision", "businessDate", "effectiveDate", "currency", "voucherType", "sourceModule", "sourceKey", "total", "lines"]);
const reverseEffect=closedObject({companyId:id,revision,periodRevision:revision,businessDate:day,effectiveDate:day,currency:choice("USD","ZMW","CDF","CFA","EUR","AUD"),exchangeRate:text(21),baseTotal:text(24),voucherType,sourceModule:choice("ERP"),sourceKey:revision,total:amount,lines:array(line,100,2),original:voucher},["companyId", "revision", "periodRevision", "businessDate", "effectiveDate", "currency", "voucherType", "sourceModule", "sourceKey", "total", "lines", "original"]);
const matchEffect=closedObject({companyId:id,revision,periodRevision:revision,statementId:id,statementLineId:id,accountKind:choice("ledger","bank"),accountId:id,currency,statementAmount:amount,voucherEntryId:id,voucherId:id,entryAmount:amount,entryCurrency:currency,entryLive:{type:"boolean"},before:choice("unmatched"),after:choice("matched"),ledgerDigest:revision});
const voidEffect=closedObject({companyId:id,revision,periodRevision:revision,statementId:id,statementLineId:id,accountKind:choice("ledger","bank"),accountId:id,currency,statementAmount:amount,voucherEntryId:id,voucherId:id,entryAmount:amount,entryCurrency:currency,entryLive:{type:"boolean"},matchId:id,before:choice("matched"),after:choice("voided"),ledgerDigest:revision});
const specs=Object.freeze({
 statement:{resource:"erp.accounts",action:"view",read:true,request:closedObject({targetKind,targetId:id,from:day,to:day,offset:integer(0,100000),limit:integer(1,100)}),output:closedObject({companyId:id,targetKind,targetId:id,from:day,to:day,offset:integer(0,100000),revision,currency:choice("USD"),pageOpening:amount,pageClosing:amount,hasMore:{type:"boolean"},rows:array(statementRow,100)}),description:"Read a bounded authorized USD posted-account statement page; opening/closing refer to this page."},
 trial_balance:{resource:"erp.accounts",action:"view",read:true,request:closedObject({asOf:day}),output:closedObject({companyId:id,asOf:day,revision,currency:choice("USD"),complete:{type:"boolean"},rows:array(trialRow,200,1),totals,balanced:{type:"boolean"},difference:amount}),description:"Read a complete authorized trial balance up to 200 accounts; preserve any imbalance."},
 voucher_read:{resource:"erp.vouchers",action:"view",read:true,request:closedObject({voucherId:id}),output:voucher,description:"Read an authorized ordinary USD or verified foreign ledger journal, payment or receipt voucher."},
 fx_rate_read:{resource:"erp.accounts",action:"view",read:true,request:closedObject({fromCurrency:currency,toCurrency:currency,asOf:day}),output:closedObject({companyId:id,fromCurrency:currency,toCurrency:currency,asOf:day,effectiveDate:day,rate:text(24),revision}),description:"Read the canonical recorded exchange rate for the exact pair as of a specified date, not a market quote."},
 reconciliation_read:{resource:"erp.accounts",action:"view",read:true,request:closedObject({statementLineId:id}),output:recon,description:"Read the authorized reconciliation state of one imported bank or cash statement line."},
 journal_post:{resource:"erp.vouchers",action:"create",request:journalReq,effect:postingEffect,description:"Post a balanced USD or approved local currency journal after independent approval."},
 receipt_post:{resource:"erp.vouchers",action:"create",request:cashReq,effect:postingEffect,description:"Post an ordinary single-counterparty USD or approved local currency receipt after independent approval."},
 payment_post:{resource:"erp.vouchers",action:"create",request:cashReq,effect:postingEffect,description:"Post an ordinary single-counterparty USD or approved local currency payment after independent approval."},
 voucher_reverse:{resource:"erp.vouchers",action:"reverse",request:closedObject({voucherId:id,expectedRevision:revision,businessDate:day,reason}),effect:reverseEffect,description:"Append an exact reversal of a posted ordinary USD or verified foreign ledger voucher; no deletion or account override."},
 reconciliation_match:{resource:"erp.accounts",action:"edit",request:closedObject({statementLineId:id,voucherEntryId:id,expectedRevision:revision,reason}),effect:matchEffect,description:"Approve an exact native-currency statement-line match to an eligible live book entry without ledger posting."},
 reconciliation_void:{resource:"erp.accounts",action:"edit",request:closedObject({statementLineId:id,matchId:id,expectedRevision:revision,reason}),effect:voidEffect,description:"Approve voiding one existing reconciliation match without changing ledger postings."}
});
const requests=new Map(Object.entries(specs).map(([k,s])=>[k,compileClosedSchema(s.request)]));
const outputs=new Map(Object.entries(specs).filter(([,s])=>s.read).map(([k,s])=>[k,compileClosedSchema(s.output)]));
const effects=new Map(Object.entries(specs).filter(([,s])=>!s.read).map(([k,s])=>[k,compileClosedSchema(s.effect)]));
const blockedParser=compileClosedSchema(closedObject({status:choice("blocked"),code:choice("closed_period","invalid_account","invalid_state","insufficient_permissions","unbalanced","duplicate_source","dependent_workflow","unsupported_currency","unsupported_workflow","stale_revision","amount_mismatch","already_matched","unverified_currency","too_many_rows")}));
function scaled(raw,scale=2,signed=false){
 require(typeof raw==="string"&&/^-?(?:0|[1-9][0-9]{0,13})(?:\.[0-9]+)?$/.test(raw));
 const negative=raw[0]==="-",[whole,fraction=""]=(negative?raw.slice(1):raw).split(".");
 require((signed||!negative)&&fraction.length<=scale);
 const n=BigInt(whole)*10n**BigInt(scale)+BigInt(fraction.padEnd(scale,"0")||"0");
 require(!negative||n!==0n);
 return negative?-n:n;
}
const money=(s,signed=false)=>scaled(s,2,signed);
function date(s){require(/^\d{4}-\d{2}-\d{2}$/.test(s));const d=new Date(s+"T00:00:00Z");require(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s&&s>="2000-01-01"&&s<="2100-12-31")}
function curr(s){require(/^[A-Z]{3}$/.test(s))}
function clean(s,allowEmpty=false){require((allowEmpty&&s==="")||(mcpText(s,240)&&s===s.trim()))}
function lineKey(l){return l.targetKind+":"+l.targetId+":"+l.side+":"+money(l.amount).toString()+":"+l.narration}
function linesTotal(lines){let debit=0n,credit=0n;for(const l of lines){const m=money(l.amount);require(m>0n);clean(l.narration,true);if(l.side==="debit")debit+=m;else credit+=m}require(debit===credit&&debit>0n,"invalid_request");return debit}
function equalLines(a,b){return a.length===b.length&&a.every((x,i)=>lineKey(x)===lineKey(b[i]))}
function journalBase(lines,exchangeRate){
 const rate=scaled(exchangeRate,6);
 require(rate>0n);
 let debit=0n,credit=0n;
 for(const line of lines){
  const base=(money(line.amount)*10000000000n+rate/2n)/rate;
  require(base>0n);
  if(line.side==="debit")debit+=base;else credit+=base;
 }
 require(debit===credit,"invalid_request");
 return debit;
}
function requestFor(k,v){
 const r=requests.get(k).parse(v);
 for(const d of ["businessDate","from","to","asOf"])if(r[d])date(r[d]);
 if(r.from)require(r.from<=r.to);
 if(r.expectedRevision)require(mcpId(r.expectedRevision));
 if(r.clientReference)require(mcpId(r.clientReference));
 if(r.reason)clean(r.reason);
 if(k==="fx_rate_read"){curr(r.fromCurrency);curr(r.toCurrency);require(r.fromCurrency!==r.toCurrency)}
 if(k==="journal_post"){
  linesTotal(r.lines);
  if(r.currency==="USD")require(r.exchangeRate===undefined);
  else journalBase(r.lines,r.exchangeRate);
 }
 if(k==="payment_post"||k==="receipt_post"){require(r.currency==="USD"?r.exchangeRate===undefined:scaled(r.exchangeRate,6)>0n);
 require(money(r.amount)>0n&&(r.cashAccountKind!==r.counterpartKind||r.cashAccountId!==r.counterpartId))}
 return r;
}
function checkVoucher(v,companyId){
 if(v.currency==="USD")require(v.baseTotal===undefined&&v.exchangeRate===undefined);
 else require(v.status==="posted"&&scaled(v.baseTotal,6)===journalBase(v.lines,v.exchangeRate),"approval_conflict");
 require(v.companyId===companyId&&mcpId(v.revision),"access_denied");date(v.businessDate);date(v.effectiveDate);if(v.status==="posted")require(linesTotal(v.lines)===money(v.total),"invalid_request");else{money(v.total);for(const l of v.lines){require(money(l.amount)>0n);clean(l.narration,true)}}return v}
function checkRecon(v){curr(v.currency);money(v.statementAmount,true);require(money(v.statementAmount,true)!==0n);const optional=["matchId","voucherEntryId","voucherId","entryAmount","entryCurrency","entryLive"];if(v.status==="unmatched")require(optional.every(k=>!Object.hasOwn(v,k)));else{require(optional.every(k=>Object.hasOwn(v,k)));curr(v.entryCurrency);money(v.entryAmount,true);require(v.entryCurrency===v.currency&&money(v.entryAmount,true)===money(v.statementAmount,true))}return v}
function readResult(k,v,companyId,r){
 const p=outputs.get(k).parse(v);require(p.companyId===companyId&&mcpId(p.revision),"access_denied");
 for(const key of ["voucherId","statementLineId","targetKind","targetId","from","to","offset","asOf","fromCurrency","toCurrency"])if(Object.hasOwn(r,key))require(p[key]===r[key],"access_denied");
 if(k==="statement"){
  require(p.rows.length<=r.limit&&(!p.hasMore||p.rows.length===r.limit));
  const ids=new Set();let bal=money(p.pageOpening,true),previous="";
  for(const row of p.rows){date(row.bookedOn);require(row.bookedOn>=r.from&&row.bookedOn<=r.to&&row.bookedOn>=previous&&!ids.has(row.entryId));previous=row.bookedOn;ids.add(row.entryId);const dr=money(row.debit),cr=money(row.credit);require((dr>0n)!==(cr>0n));bal+=dr-cr;require(bal===money(row.runningBalance,true))}
  require(bal===money(p.pageClosing,true));
 }else if(k==="trial_balance"){
  require(p.complete===true);const fields=Object.keys(p.totals),sum=Object.fromEntries(fields.map(x=>[x,0n])),ids=new Set();
  for(const row of p.rows){const key=row.targetKind+":"+row.targetId;require(!ids.has(key));ids.add(key);for(const field of fields)sum[field]+=money(row[field]);const a=money(row.openingDebit),b=money(row.openingCredit),c=money(row.periodDebit),d=money(row.periodCredit),e=money(row.closingDebit),f=money(row.closingCredit);require(!(a>0n&&b>0n)&&!(e>0n&&f>0n)&&a-b+c-d===e-f)}
  require(fields.every(x=>sum[x]===money(p.totals[x])));const diff=sum.closingDebit-sum.closingCredit;require(diff===money(p.difference,true)&&p.balanced===(diff===0n));
 }else if(k==="voucher_read")checkVoucher(p,companyId);
 else if(k==="fx_rate_read"){date(p.effectiveDate);require(p.effectiveDate<=r.asOf&&scaled(p.rate,10)>0n);curr(p.fromCurrency);curr(p.toCurrency)}
 else if(k==="reconciliation_read")checkRecon(p);
 return p;
}
function cashLines(k,r){const isReceipt=k==="receipt_post",cash={targetKind:r.cashAccountKind,targetId:r.cashAccountId,side:isReceipt?"debit":"credit",amount:r.amount,narration:""},other={targetKind:r.counterpartKind,targetId:r.counterpartId,side:isReceipt?"credit":"debit",amount:r.amount,narration:""};return [cash,other]}
function verifyEffect(k,raw,companyId,r){
 const p=effects.get(k).parse(raw);require(p.companyId===companyId&&mcpId(p.revision)&&mcpId(p.periodRevision),"approval_conflict");
 if(k==="reconciliation_match"||k==="reconciliation_void"){
  require(p.revision===r.expectedRevision&&p.statementLineId===r.statementLineId&&mcpId(p.ledgerDigest),"approval_conflict");curr(p.currency);curr(p.entryCurrency);
  require(p.entryCurrency===p.currency&&money(p.entryAmount,true)===money(p.statementAmount,true)&&money(p.statementAmount,true)!==0n,"approval_conflict");
  if(k==="reconciliation_match")require(p.entryLive===true&&p.voucherEntryId===r.voucherEntryId,"approval_conflict");
  else require(p.matchId===r.matchId,"approval_conflict");
  return p;
 }
 require(p.businessDate===r.businessDate&&p.effectiveDate===r.businessDate&&mcpId(p.sourceKey)&&linesTotal(p.lines)===money(p.total),"approval_conflict");
 if(k!=="voucher_reverse"){
  require(r.currency===p.currency&&r.exchangeRate===p.exchangeRate,"approval_conflict");
  if(r.currency==="USD")require(p.baseTotal===undefined,"approval_conflict");
  else {
   const rate=scaled(r.exchangeRate,6),base=scaled(p.baseTotal,6);
   const expected=k==="journal_post"?journalBase(r.lines,r.exchangeRate):(money(r.amount)*10000000000n+rate/2n)/rate;
   require(base>0n&&base===expected,"approval_conflict");
  }
 }
 if(k==="voucher_reverse"){
  const orig=checkVoucher(p.original,companyId);
  require(p.currency===orig.currency&&p.exchangeRate===orig.exchangeRate&&p.baseTotal===orig.baseTotal,"approval_conflict");
  require(orig.status==="posted"&&orig.isReversal===false&&orig.voucherId===r.voucherId&&orig.revision===r.expectedRevision&&orig.businessDate<=r.businessDate&&orig.effectiveDate<=r.businessDate&&orig.voucherType===p.voucherType&&money(orig.total)===money(p.total),"approval_conflict");
  require(p.sourceKey==="voucher-reversal:"+companyId+":"+r.voucherId&&equalLines(p.lines,orig.lines.map(l=>({...l,side:l.side==="debit"?"credit":"debit"}))),"approval_conflict");
 }else if(k==="journal_post"){
  require(p.sourceKey==="phase8:"+companyId+":"+k+":"+r.clientReference,"approval_conflict");
  require(p.voucherType==="Journal"&&equalLines(p.lines,r.lines),"approval_conflict");
 }else{
  require(p.sourceKey==="phase8:"+companyId+":"+k+":"+r.clientReference,"approval_conflict");
  require(p.voucherType===(k==="receipt_post"?"Receipt":"Payment")&&money(p.total)===money(r.amount)&&equalLines(p.lines,cashLines(k,r)),"approval_conflict");
 }
 return p;
}
function planParserFor(k){return compileClosedSchema(closedObject({previewId:text(43,43),plan:closedObject({companyId:id,operation:choice(k),request:specs[k].request,effect:specs[k].effect})}))}
export { specs, require, requestFor, readResult, verifyEffect, planParserFor, blockedParser };
