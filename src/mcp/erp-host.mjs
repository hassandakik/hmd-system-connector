import { createBrowserProofService } from "../security/browser-proof.mjs";
import { createErpSecurityPorts } from "../security/erp-ports.mjs";
import { createNodeSecurityCrypto } from "../security/node-crypto.mjs";
import { createPostgresSecurityStore } from "../security/postgres-store.mjs";
import { createIsolatedMcpHost } from "./index.mjs";
import { createIsolatedBrowserConsent } from "./browser-consent.mjs";
import { createNodeMcpWire, digestFileBytes } from "./node-wire.mjs";
import { createNodeMcpHandler } from "./node-http.mjs";
import { createIsolatedFileVault } from "./isolated-files.mjs";
import { createPhase5ReadLayer } from "../reads/index.mjs";
import { createPhase6Purchasing } from "../purchasing/index.mjs";
import { createPhase7Inventory } from "../inventory/index.mjs";
import { createPhase8Accounting } from "../accounting/index.mjs";
import { createPhase9Factory } from "../factory/index.mjs";
import { createPhase10Remaining } from "../remaining/index.mjs";
import { createPhase11Reporting } from "../reports/index.mjs";

/**
 * Trusted-server assembly for an isolated ERP host. It starts no listener,
 * applies no migration, and has no production mode. The ERP must supply its
 * canonical session, identity, company, action, record and field services.
 */
function createIsolatedErpMcpIntegration(config) {
  if (!config || config.environment !== "isolated" || config.productionEnabled !== false) throw Error("Production connector integration is disabled");
  if (!config.canonicalServices || !config.browserHost || !["resolveBrowserContext","readSession","verifyHumanIntent","confirmConsent"].every(k=>typeof config.browserHost[k]==="function")) throw Error("Canonical isolated browser and ERP adapters required");
  if (config.securityStore && config.pool) throw Error("Choose exactly one isolated store");
  const store=config.securityStore??createPostgresSecurityStore(config.pool);
  const crypto=createNodeSecurityCrypto(),clock=config.clock??{now:()=>Date.now()};
  const browserHost=config.browserHost,services=config.canonicalServices;
  const proofs=createBrowserProofService({store,crypto,clock,host:{
    readEmployee:(ctx,id)=>services.readEmployee(ctx,id),
    verifyHumanIntent:(ctx,context,purpose,binding)=>browserHost.verifyHumanIntent(ctx,context,purpose,binding)
  }});
  const reads=config.reads===undefined?null:createPhase5ReadLayer({environment:"isolated",productionEnabled:false,erpCommit:config.reads.erpCommit,bindings:config.reads.bindings,canonicalServices:services});
  const attachmentVault=config.authorizeAttachment?createIsolatedFileVault({clock,crypto,digestBytes:digestFileBytes,authorize:config.authorizeAttachment}):null;
  const purchasing=config.purchasing===undefined?null:createPhase6Purchasing({environment:"isolated",productionEnabled:false,erpCommit:config.purchasing.erpCommit,reviewId:config.purchasing.reviewId,vault:attachmentVault,clock,crypto,services:config.purchasing.services});
  const inventory=config.inventory===undefined?null:createPhase7Inventory({environment:"isolated",productionEnabled:false,erpCommit:config.inventory.erpCommit,bindings:config.inventory.bindings,clock,crypto,...(config.inventory.linkedReceiptServices?{reviewId:config.inventory.reviewId,linkedReceiptServices:config.inventory.linkedReceiptServices}:{}),...(config.inventory.linkedReceiptReversalServices?{linkedReceiptReversalReviewId:config.inventory.linkedReceiptReversalReviewId,linkedReceiptReversalServices:config.inventory.linkedReceiptReversalServices}:{})});
  const accounting=config.accounting===undefined?null:createPhase8Accounting({environment:"isolated",productionEnabled:false,erpCommit:config.accounting.erpCommit,bindings:config.accounting.bindings,clock,crypto});
  const factory=config.factory===undefined?null:createPhase9Factory({environment:"isolated",productionEnabled:false,erpCommit:config.factory.erpCommit,bindings:config.factory.bindings,clock,crypto});
  const remaining=config.remaining===undefined?null:createPhase10Remaining({environment:"isolated",productionEnabled:false,erpCommit:config.remaining.erpCommit,bindings:config.remaining.bindings,clock,crypto});
  const reports=config.reports===undefined?null:createPhase11Reporting({environment:"isolated",productionEnabled:false,erpCommit:config.reports.erpCommit,bindings:config.reports.bindings,...(attachmentVault?{vault:attachmentVault}:{})});
  if([...(config.tools??[]),...(reads?.tools??[])].some(t=>t.operation?.id?.startsWith("phase11.report.")||t.name?.startsWith("hmd_report_")))throw Error("Reserved report tool namespace");
  if([...(config.tools??[]),...(reads?.tools??[])].some(t=>t.operation?.id?.startsWith("phase10.remaining.")||t.name?.startsWith("hmd_remaining_")))throw Error("Reserved remaining tool namespace");
  if([...(config.tools??[]),...(reads?.tools??[])].some(t=>t.operation?.id?.startsWith("phase9.factory.")||t.name?.startsWith("hmd_factory_")))throw Error("Reserved factory tool namespace");
  if([...(config.tools??[]),...(reads?.tools??[])].some(t=>t.operation?.id?.startsWith("phase8.accounting.")||t.name?.startsWith("hmd_accounting_")))throw Error("Reserved accounting tool namespace");
  if([...(config.tools??[]),...(reads?.tools??[])].some(t=>t.operation?.id?.startsWith("phase7.inventory.")||t.name?.startsWith("hmd_inventory_")||t.name?.startsWith("hmd_linked_receipt_")))throw Error("Reserved inventory tool namespace");
  if([...(config.tools??[]),...(reads?.tools??[])].some(t=>t.operation?.id?.startsWith("phase6.purchase.")||t.name?.startsWith("hmd_purchase_import_")))throw Error("Reserved purchase tool namespace");
  const ports=createErpSecurityPorts({...services,...(reads?{projectAuthorizedRead:reads.projectAuthorizedRead}:{}),verifyBrowserProof:(tx,proof,purpose,binding)=>proofs.consume(tx,proof,purpose,binding)});
  const layers=[purchasing,inventory,accounting,factory,remaining].filter(Boolean);
  const policy=layers.length?Object.freeze({...ports.policy,
    async allowOperation(ctx,actor,intent){return layers.every(l=>l.checkApprovalIntent(actor,intent))&&await ports.policy.allowOperation(ctx,actor,intent)===true},
    async projectRead(ctx,actor,intent,result){const projected=await ports.policy.projectRead(ctx,actor,intent,result);return layers.reduce((value,l)=>l.checkProjection(intent,result,value),projected)}
  }):ports.policy;
  const consent=createIsolatedBrowserConsent({clock,crypto,readSession:context=>browserHost.readSession(context),issueProof:async(context,request,decision)=>{
    const confirmation=await browserHost.confirmConsent(context,request,decision);
    if(confirmation==null)return null;
    return proofs.issue("oauth_consent",request,confirmation);
  }});
  const host=createIsolatedMcpHost({
    environment:"isolated",
    issuer:config.issuer,
    version:config.version,
    ...(config.allowedHosts?{allowedHosts:config.allowedHosts}:{}),
    ...(config.allowedOrigins?{allowedOrigins:config.allowedOrigins}:{}),
    ...Object.fromEntries(Object.entries(config.limits??{}).filter(([k])=>["maxBody","maxInFlight","pageSize","requestsPerMinute","actorRequestsPerMinute"].includes(k))),
    security:{environment:"isolated",resource:config.issuer+"/mcp",store,crypto,clock,...ports,policy,clients:config.clients,operations:[],allowSelfApproval:config.allowSelfApproval===true},
    tools:[...(config.tools??[]),...(reads?.tools??[]),...(purchasing?.tools??[]),...(inventory?.tools??[]),...(accounting?.tools??[]),...(factory?.tools??[]),...(remaining?.tools??[]),...(reports?.tools??[])],
    wire:createNodeMcpWire(),
    browserFactory:()=>consent
  });
  const handler=createNodeMcpHandler(host,{resolveBrowserContext:req=>browserHost.resolveBrowserContext(req)});
  return Object.freeze({environment:"isolated",productionEnabled:false,host,handler,attachmentVault,
    browserAdministration:Object.freeze({
      issueProof:(purpose,binding,verifiedContext)=>proofs.issue(purpose,binding,verifiedContext),
      setEnrollment:host.admin.setEnrollment,
      reviewApproval:host.admin.reviewApproval,
      decideApproval:host.admin.decideApproval
    })
  });
}
export { createIsolatedErpMcpIntegration };
