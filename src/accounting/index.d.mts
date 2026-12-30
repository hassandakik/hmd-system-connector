import type { Actor, Intent, Json, MaybePromise, SecurityCrypto } from "../security/index.mjs";
import type { McpToolDefinition } from "../mcp/index.mjs";
export const ERP_COMMIT:string;
export type AccountingReadKey="statement"|"trial_balance"|"voucher_read"|"fx_rate_read"|"reconciliation_read";
export type AccountingSensitiveKey="journal_post"|"receipt_post"|"payment_post"|"voucher_reverse"|"reconciliation_match"|"reconciliation_void";
export type AccountingKey=AccountingReadKey|AccountingSensitiveKey;
export type AccountingPlan={readonly companyId:number;readonly operation:AccountingSensitiveKey;readonly request:Json;readonly effect:Json};
export type AccountingBlockedCode="closed_period"|"invalid_account"|"invalid_state"|"insufficient_permissions"|"unbalanced"|"duplicate_source"|"dependent_workflow"|"unsupported_currency"|"unsupported_workflow"|"stale_revision"|"amount_mismatch"|"already_matched"|"unverified_currency"|"too_many_rows";
type Base<C,K extends AccountingKey>={readonly key:K;readonly reviewId:string;authorize(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<boolean>};
export type AccountingBinding<C> =
 | (Base<C,AccountingReadKey>&{read(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<Json>})
 | (Base<C,AccountingSensitiveKey>&{plan(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<{status:"ready";effect:Json}|{status:"blocked";code:AccountingBlockedCode}>;applyTx(context:C,actor:Actor,companyId:number,plan:AccountingPlan,idempotencyKey:string):MaybePromise<{receiptId:string;effect:Json}>});
export interface Phase8AccountingConfig<C>{readonly erpCommit:string;readonly bindings:readonly AccountingBinding<C>[]}
export function createPhase8Accounting<C>(config:Phase8AccountingConfig<C>&{environment:"isolated";productionEnabled:false;clock:{now():number};crypto:SecurityCrypto}):Readonly<{environment:"isolated";productionEnabled:false;tools:readonly McpToolDefinition<C>[];checkApprovalIntent(actor:Actor,intent:Intent):boolean;checkProjection(intent:Intent,raw:unknown,projected:Json):Json}>;
