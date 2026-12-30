import { SecurityFault, requireSecurity, isPlain, bounded, opaque, identifier, companyIdValid, strictObject, deepFreeze, canonical, snapshot, validateHttps, validateResource, digest, newSecret, nowMs, equalSecret, recordAudit, createTransactionRunner, buildClientRegistry, buildOperationRegistry } from "./primitives.mjs";
import { createIdentityService } from "./identity.mjs";
import { createOAuthService } from "./oauth.mjs";
import { createOperationService } from "./operations.mjs";
import { createCompanyList } from "./company-list.mjs";
import { liveMode, viewOnly } from "./mode.mjs";

function createSecurityKernel(config){
 const live=isPlain(config)?liveMode(config.environment):null;
 requireSecurity(live!==null,"production_disabled");
 // Live hosts look things up and nothing else, so there is nothing to approve.
 requireSecurity(!live||config.allowSelfApproval!==true,"live_read_only");
 requireSecurity(validateResource(config.resource)&&config.store&&typeof config.store.transaction==="function"&&config.crypto&&["randomToken","sha256","equal"].every(k=>typeof config.crypto[k]==="function")&&config.clock&&typeof config.clock.now==="function");
 requireSecurity(config.identity&&["getEmployee","verifyBrowserProof","isConnectorEnabled"].every(k=>typeof config.identity[k]==="function"));
 requireSecurity(config.policy&&["allowEnrollmentChange","allowOperation","allowApproval","projectRead"].every(k=>typeof config.policy[k]==="function"));
 requireSecurity(config.allowSelfApproval===undefined||typeof config.allowSelfApproval==="boolean");
 // Every look-up names a company by number, so a live host must be able to list a person's own.
 requireSecurity(!live||typeof config.identity.listCompanies==="function");
 const clients=buildClientRegistry(config.clients),registry=buildOperationRegistry(config.operations);
 requireSecurity(!live||[...registry.values()].every(viewOnly),"live_read_only");
 const overrides=config.ttl??{};strictObject(overrides,[],["codeMs","accessMs","refreshMs","approvalMs"]);
 const ttl={codeMs:120000,accessMs:300000,refreshMs:604800000,approvalMs:900000,...overrides};
 for(const [key,max] of Object.entries({codeMs:300000,accessMs:600000,refreshMs:2592000000,approvalMs:1800000}))requireSecurity(Number.isSafeInteger(ttl[key])&&ttl[key]>=1000&&ttl[key]<=max);
 const run=createTransactionRunner(config.store,config.clock);
 const identityService=createIdentityService({...config,run});
 const oauth=createOAuthService({...config,clients,identityService,run,ttl});
 const operations=createOperationService({...config,registry,identityService,oauth,run,ttl,allowSelfApproval:config.allowSelfApproval===true});
 const access=live?{execute:operations.execute,companies:createCompanyList({...config,oauth,run}).companies}:operations;
 return Object.freeze({productionEnabled:live,environment:config.environment,setEnrollment:identityService.setEnrollment,authorize:oauth.authorize,exchangeCode:oauth.exchangeCode,refresh:oauth.refresh,revoke:oauth.revoke,inspect:oauth.inspect,...access});
}

export { createSecurityKernel, SecurityFault, canonical };
