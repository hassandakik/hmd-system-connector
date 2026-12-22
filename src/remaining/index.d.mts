import type { Actor, Intent, Json, MaybePromise, SecurityCrypto } from "../security/index.mjs";
import type { McpToolDefinition } from "../mcp/index.mjs";
export const ERP_COMMIT:string;
export type RemainingReadKey="page_permissions"|"payroll_run"|"rental_position"|"retail_item"|"retail_sale"|"pos_draft"|"stock_count"|"rental_unit"|"rental_payment"|"employee"|"customer"|"supplier"|"user_permissions"|"company";
export type RemainingWriteKey="draft_create"|"draft_update"|"rental_note"|"employee_department";
export type RemainingSensitiveKey="payroll_draft"|"guarantee_receive"|"retail_sale_post"|"erp_pos_post"|"retail_return"|"draft_delete"|"count_finalize"|"rental_receive"|"rental_reverse"|"customer_retire"|"supplier_retire"|"permission_revoke";
export type RemainingKey=RemainingReadKey|RemainingWriteKey|RemainingSensitiveKey;
export type RemainingPlan={readonly companyId:number;readonly operation:RemainingWriteKey|RemainingSensitiveKey;readonly request:Json;readonly effect:Json};
export type RemainingBlockedCode="invalid_state"|"invalid_account"|"invalid_location"|"invalid_item"|"insufficient_stock"|"stale_revision"|"duplicate_source"|"closed_period"|"unsupported_currency"|"unsupported_workflow"|"dependent_records"|"unverified_evidence"|"shift_closed"|"discount_approval_required"|"refund_exceeds_original"|"protected_member"|"access_denied"|"too_many_rows";
type Base<C,K extends RemainingKey>={readonly key:K;readonly reviewId:string;authorize(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<boolean>};
type Mutation<C>={plan(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<{status:"ready";effect:Json}|{status:"blocked";code:RemainingBlockedCode}>;applyTx(context:C,actor:Actor,companyId:number,plan:RemainingPlan,idempotencyKey:string):MaybePromise<{receiptId:string;effect:Json}>};
export type RemainingBinding<C> =
 | (Base<C,RemainingReadKey>&{read(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<Json>})
 | (Base<C,RemainingWriteKey|Exclude<RemainingSensitiveKey,"count_finalize">>&Mutation<C>)
 | (Base<C,"count_finalize">&Mutation<C>&{verifyPhysicalCount(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<boolean>});
export interface Phase10RemainingConfig<C>{readonly erpCommit:string;readonly bindings:readonly RemainingBinding<C>[]}
export function createPhase10Remaining<C>(config:Phase10RemainingConfig<C>&{environment:"isolated";productionEnabled:false;clock:{now():number};crypto:SecurityCrypto}):Readonly<{environment:"isolated";productionEnabled:false;tools:readonly McpToolDefinition<C>[];checkApprovalIntent(actor:Actor,intent:Intent):boolean;checkProjection(intent:Intent,raw:unknown,projected:Json):Json}>;
