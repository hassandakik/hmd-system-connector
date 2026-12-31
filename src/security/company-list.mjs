import { bounded, companyIdValid, recordAudit, requireSecurity, strictObject } from "./primitives.mjs";

const MAX_COMPANIES=1000;

/** The companies the signed-in person may open now. The host reads them again for every request. */
function createCompanyList({identity,clock,oauth,run}){
 async function companies(token){
  return run("company_list",async tx=>{
   const actor=await oauth.authenticate(tx,token);
   const rows=await identity.listCompanies(tx.context,actor.employeeId);
   requireSecurity(Array.isArray(rows)&&rows.length<=MAX_COMPANIES,"security_unavailable");
   const list=rows.map(row=>{
    const {companyId,name}=strictObject(row,["companyId","name"]);
    requireSecurity(companyIdValid(companyId)&&bounded(name,256),"security_unavailable");
    return Object.freeze({companyId,name});
   });
   await recordAudit(tx,clock,"company_list","allowed",{actorId:actor.employeeId,clientId:actor.clientId});
   return Object.freeze(list);
  });
 }
 return {companies};
}

export { createCompanyList };
