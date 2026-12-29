// Isolated transaction contracts only. Never registered by the production host.
import {assertEligible} from "./workflow-eligibility.mjs";
import {createHash} from "node:crypto";
import {canonical} from "../src/security/index.mjs";
import {strictObject,requireSecurity as check,bounded,identifier} from "../src/security/primitives.mjs";
import {reviewDraft} from "./review-draft.mjs";
import routes from "../audit/business-routes.json" with {type:"json"};

const digest = x => createHash("sha256").update(canonical(x)).digest("hex");
const rules = {
  "voucher-approval":["pending","approved"],
  "voucher-void":["draft","void"],
  "pos-void":["draft","void","reservations"],
  "container-approval":["submitted","approved"],
  "container-void":["unreceived","void","reservations"],
  "transit-delete":["manual","deleted"],
  "transporter-create":["carrier","carrier","annotation"],
  "transporter-delete":["annotation","retired"],
  "payroll-approval":["pending","approved"],
  "factory-finalize":["received","sealed"],
  "product-delete":["unused","deleted"],
  "contract-delete":["draft","deleted"],
  "property-approval":["pending","approved"],
  "property-void":["proposal","void","allocations"]
};
export const proposals=routes.rows.filter(r=>r.blocker).map(row=>{
  const info=reviewDraft(row.id,{});
  check(info.permission===row.permission && row.enabled===false && row.candidates.length===0);
  check(Object.hasOwn(rules,info.design));
  return Object.freeze({id:row.id,permission:row.permission,design:info.design});
});
Object.freeze(proposals);

function validate(proposal,data) {
  const extra=proposal.design==="transporter-create"?["annotation"]:[];
  strictObject(data,["recordId","reason",...extra]);
  check(Number.isSafeInteger(data.recordId)&&data.recordId>0&&bounded(data.reason,300)&&data.reason.trim());
  if(extra.length){
    const a=strictObject(data.annotation,["reference","date","text"]);
    check(identifier(a.reference)&&bounded(a.text,500)&&a.text.trim());
    check(typeof a.date==="string"&&/^\d{4}-\d\d-\d\d$/.test(a.date)&&
      Number.isFinite(Date.parse(a.date))&&new Date(a.date).toISOString().slice(0,10)===a.date);
  }
}
function transition(proposal,before,data) {
  const [start,end,effect]=rules[proposal.design];
  check(before.status===start && Number.isSafeInteger(before.revision)&&before.revision>=0&&
    before.revision<Number.MAX_SAFE_INTEGER,"approval_conflict");
  const after={...before,status:end,revision:before.revision+1};
  if(end==="approved")after.approvedRevision=before.revision;
  if(effect==="annotation"){
    check(Array.isArray(before.annotations)&&!before.annotations.some(a=>a.reference===data.annotation.reference),"approval_conflict");
    after.annotations=[...before.annotations,data.annotation];
  }else if(effect){
    check(Array.isArray(before[effect]),"access_denied");
    after[effect]=before[effect].filter(item=>{
      if(item.ownerId!==before.id)return true;
      check(item.provisional===true&&item.companyId===before.companyId,"access_denied");
      return false;
    });
  }
  return after;
}

export function isolatedWorkflows(host) {
  check(host.environment==="isolated");
  const catalog=new Map(proposals.map(p=>[p.id,p]));
  async function plan(tx,actor,companyId,id,data){
    const p=catalog.get(id);
    check(p,"access_denied");
    validate(p,data);
    check(await host.authorize(tx,actor.employeeId,companyId,p,data.recordId)===true,"access_denied");
    const {record,evidence}=await host.lock(tx,companyId,p,data.recordId,actor.employeeId);
    const before=structuredClone(record);
    check(before.companyId===companyId&&before.id===data.recordId&&identifier(before.author),"access_denied");
    check(reviewDraft(id,evidence).missing.length===0,"access_denied");
    assertEligible(p.design,before);
    const after=transition(p,before,data);
    const fingerprint=digest({actor:actor.employeeId,client:actor.clientId,family:actor.familyId,companyId,id,data,before,after});
    return {before,after,fingerprint,request:structuredClone(data)};
  }
  const posts=new Map(proposals.map(p=>["business."+p.id.replace(":",".")+".post",p]));
  const operations=proposals.map(p=>{
    const [resource,action]=p.id.split(":");
    return {id:"business."+p.id.replace(":",".")+".post",version:"1",resource,action,risk:"sensitive",financial:false,bulk:false,reviewed:true,
      parseInput(input){
        strictObject(input,["data","fingerprint"]);
        check(typeof input.fingerprint==="string"&&/^[0-9a-f]{64}$/.test(input.fingerprint));
        validate(p,input.data);
        return input;
      },
      async execute(tx,actor,{companyId,input}){
        const current=await plan(tx,actor,companyId,p.id,input.data);
        check(current.fingerprint===input.fingerprint,"approval_conflict");
        const expected=digest(current.after);
        const receipt=await host.apply(tx,companyId,p,actor,current);
        check(identifier(receipt),"invalid_operation_receipt");
        const actual=await host.readBack(tx,companyId,p,input.data.recordId);
        check(digest(actual)===expected,"approval_conflict");
        return {receiptId:receipt};
      }};
  });
  return {
    operations,plan,
    async allowOperation(tx,actor,intent){
      const p=posts.get(intent.operationId);
      return !!p && await host.authorize(tx,actor.employeeId,intent.companyId,p,intent.input.data.recordId)===true;
    },
    async allowApproval(tx,reviewer,actor,intent){
      const p=posts.get(intent.operationId);
      if(!p||reviewer===actor.employeeId)return false;
      const {companyId,input}=intent;
      if(await host.canReview(tx,reviewer,companyId,p,input.data.recordId)!==true)return false;
      const current=await plan(tx,actor,companyId,p.id,input.data);
      return current.before.author!==reviewer && current.fingerprint===input.fingerprint;
    }
  };
}
