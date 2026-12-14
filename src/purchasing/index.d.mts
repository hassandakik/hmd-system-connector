import type { Actor, Intent, Json, MaybePromise, SecurityCrypto } from "../security/index.mjs";
import type { McpToolDefinition } from "../mcp/index.mjs";
import type { IsolatedFileVault } from "../mcp/isolated-files.mjs";
export const ERP_COMMIT: string;
export interface PurchaseRequest {readonly fileId:string;readonly containerNumber:string;readonly supplierId:number;readonly importDate:string;readonly currency:"USD"}
export interface PurchaseLine {readonly row:number;readonly poNumber:string;readonly barcode:string;readonly itemName:string;readonly quantity:string;readonly rate:string;readonly lineTotal:string}
export type PurchaseCharges=Readonly<Record<"freight"|"surcharge"|"fumigation"|"documentCharges"|"discount"|"otherCharges",string>>;
export interface PurchaseDocument {readonly supplierCode:string;readonly items:readonly PurchaseLine[];readonly charges:PurchaseCharges;readonly itemsTotal:string;readonly chargesTotal:string;readonly grandTotal:string}
export type PurchaseIssueCode="unmapped"|"ambiguous_alias"|"supplier_mismatch"|"supplier_not_allowed"|"duplicate_import"|"container_conflict"|"unsupported_company_policy"|"invalid_account"|"invalid_period"|"invalid_amount"|"unsupported_workflow";
export interface ReadyPurchasePlan {readonly status:"ready";readonly supplierCode:string;readonly mappings:readonly {readonly row:number;readonly stockItemId:number;readonly match:"code"|"alias"}[];readonly orders:readonly {readonly poNumber:string;readonly itemsTotal:string;readonly charges:PurchaseCharges;readonly grandTotal:string}[];readonly journal:readonly {readonly voucherKey:string;readonly accountId:number;readonly side:"debit"|"credit";readonly amount:string}[];readonly effectRevision:string}
export interface BlockedPurchasePlan {readonly status:"blocked";readonly issues:readonly {readonly row:number;readonly code:PurchaseIssueCode}[]}
export interface PurchasePlan {readonly request:PurchaseRequest;readonly companyId:number;readonly fileSha256:string;readonly document:PurchaseDocument;readonly canonicalPlan:ReadyPurchasePlan}
export interface WorkbookLimits {readonly maxRows:number;readonly maxColumns:number;readonly maxCellChars:number;readonly maxFileBytes:number;readonly maxExpandedBytes:number;readonly maxZipEntries:number}
export interface PurchasingServices<C> {
  decodeXlsx(context:C,bytes:Uint8Array,limits:WorkbookLimits):MaybePromise<readonly (readonly string[])[]>;
  authorizeImport(context:C,actor:Actor,companyId:number,request:PurchaseRequest):MaybePromise<boolean>;
  planPurchase(context:C,actor:Actor,companyId:number,request:PurchaseRequest,document:PurchaseDocument,fileSha256:string):MaybePromise<ReadyPurchasePlan|BlockedPurchasePlan>;
  postAtomically(context:C,actor:Actor,companyId:number,plan:PurchasePlan,idempotencyKey:string):MaybePromise<{receiptId:string}>;
}
export interface Phase6PurchaseConfig<C>{readonly erpCommit:string;readonly reviewId:string;readonly services:PurchasingServices<C>}
export function createPhase6Purchasing<C>(config:Phase6PurchaseConfig<C>&{environment:"isolated";productionEnabled:false;vault:IsolatedFileVault;clock:{now():number};crypto:SecurityCrypto}):Readonly<{environment:"isolated";productionEnabled:false;tools:readonly McpToolDefinition<C>[];checkApprovalIntent(actor:Actor,intent:Intent):boolean;checkProjection(intent:Intent,raw:unknown,projected:Json):Json}>;
