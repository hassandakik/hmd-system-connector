import type { Actor, Intent, Json, MaybePromise, SecurityCrypto } from "../security/index.mjs";
import type { McpToolDefinition } from "../mcp/index.mjs";
export const ERP_COMMIT:string;
export type FactoryReadKey="proforma_read"|"production_read"|"bale_read"|"pressing_read"|"dispatch_read"|"invoice_preview_read"|"sacks_read"|"attendance_read"|"bonus_read";
export type FactoryWriteKey="pressing_confirm"|"attendance_set";
export type FactorySensitiveKey="trip_invoice"|"proforma_create"|"production_end"|"bale_batch_create"|"pressing_finalize"|"dispatch_ride"|"invoice_generate"|"sacks_move"|"bonus_pay";
export type FactoryKey=FactoryReadKey|FactoryWriteKey|FactorySensitiveKey;
export type FactoryPlan={readonly companyId:number;readonly operation:FactoryWriteKey|FactorySensitiveKey;readonly request:Json;readonly effect:Json};
export type FactoryBlockedCode="invalid_state"|"invalid_worker"|"invalid_product"|"invalid_account"|"insufficient_stock"|"insufficient_mix"|"stale_revision"|"duplicate_source"|"missing_scan_evidence"|"closed_period"|"unsupported_workflow"|"dependent_records"|"unverified_cost"|"payroll_conflict"|"already_paid"|"ambiguous_reference"|"historical_attendance"|"too_many_rows";
type Base<C,K extends FactoryKey>={readonly key:K;readonly reviewId:string;authorize(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<boolean>};
export type FactoryBinding<C> =
 | (Base<C,FactoryReadKey>&{read(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<Json>})
 | (Base<C,Exclude<FactoryWriteKey,"pressing_confirm">|FactorySensitiveKey>&{plan(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<{status:"ready";effect:Json}|{status:"blocked";code:FactoryBlockedCode}>;applyTx(context:C,actor:Actor,companyId:number,plan:FactoryPlan,idempotencyKey:string):MaybePromise<{receiptId:string;effect:Json}>})
 | (Base<C,"pressing_confirm">&{verifyPhysicalScan(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<boolean>;plan(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<{status:"ready";effect:Json}|{status:"blocked";code:FactoryBlockedCode}>;applyTx(context:C,actor:Actor,companyId:number,plan:FactoryPlan,idempotencyKey:string):MaybePromise<{receiptId:string;effect:Json}>});
export interface Phase9FactoryConfig<C>{readonly erpCommit:string;readonly bindings:readonly FactoryBinding<C>[]}
export function createPhase9Factory<C>(config:Phase9FactoryConfig<C>&{environment:"isolated";productionEnabled:false;clock:{now():number};crypto:SecurityCrypto}):Readonly<{environment:"isolated";productionEnabled:false;tools:readonly McpToolDefinition<C>[];checkApprovalIntent(actor:Actor,intent:Intent):boolean;checkProjection(intent:Intent,raw:unknown,projected:unknown):Json}>;
