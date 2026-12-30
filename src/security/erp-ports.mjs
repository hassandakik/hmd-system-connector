// Canonical ERP host service composition; no alternative permission database.

function createErpSecurityPorts(services){
 const names=["readEmployee","connectorEnabled","verifyBrowserProof","allowConnectorAdmin","resolveCompanyContext","allowResourceAction","allowRecordScope","allowInputFields","allowOperationalGuards","allowSensitiveApproval","allowApprovalPreviewFields","projectAuthorizedRead"];
 if(!services||!names.every(name=>typeof services[name]==="function"))throw Error("Every canonical ERP security adapter service is required");
 async function company(ctx,employeeId,companyId){
  const row=await services.resolveCompanyContext(ctx,employeeId,companyId);
  if(!row||row.employeeId!==employeeId||row.companyId!==companyId||row.active!==true||typeof row.role!=="string"||!row.role.trim())return null;
  return row;
 }
 const identity=Object.freeze({
  getEmployee:(ctx,id)=>services.readEmployee(ctx,id),
  isConnectorEnabled:(ctx)=>services.connectorEnabled(ctx),
  verifyBrowserProof:(tx,proof,purpose,binding)=>services.verifyBrowserProof(tx,proof,purpose,binding)
 });
 const policy=Object.freeze({
  async allowEnrollmentChange(ctx,admin,target,enabled){return await services.allowConnectorAdmin(ctx,admin,target,enabled)===true},
  async allowOperation(ctx,actor,intent){
   const access=await company(ctx,actor.employeeId,intent.companyId);
   if(!access)return false;
   // All checks are conjunctive; no role name, token claim or UI page grants access.
   return await services.allowResourceAction(ctx,access,intent)===true
    &&await services.allowRecordScope(ctx,access,intent)===true
    &&await services.allowInputFields(ctx,access,intent)===true
    &&await services.allowOperationalGuards(ctx,access,intent)===true;
  },
  async allowApproval(ctx,approverId,requester,intent){
   const access=await company(ctx,approverId,intent.companyId);
   if(!access)return false;
   return await services.allowSensitiveApproval(ctx,access,requester,intent)===true
    &&await services.allowRecordScope(ctx,access,intent)===true
    &&await services.allowApprovalPreviewFields(ctx,access,intent)===true
    &&await services.allowOperationalGuards(ctx,access,intent)===true;
  },
  async projectRead(ctx,actor,intent,result){
   const access=await company(ctx,actor.employeeId,intent.companyId);
   if(!access||await services.allowResourceAction(ctx,access,intent)!==true||await services.allowRecordScope(ctx,access,intent)!==true||await services.allowInputFields(ctx,access,intent)!==true||await services.allowOperationalGuards(ctx,access,intent)!==true)throw Error("Read projection denied");
   // Must be a positive field allowlist in the host, not just regex redaction.
   return services.projectAuthorizedRead(ctx,access,intent,result);
  }
 });
 return Object.freeze({identity,policy});
}

export { createErpSecurityPorts };
