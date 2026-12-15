import type { Actor, Intent, Json, MaybePromise, SecurityCrypto } from "../security/index.mjs";
import type { McpToolDefinition } from "../mcp/index.mjs";
export const ERP_COMMIT:string;
export type InventoryReadKey="tracking_read"|"stock_read"|"offload_charges_read";
export type InventorySensitiveKey="stock_transfer"|"stock_adjust"|"container_offload"|"offload_reverse"|"transfer_reverse"|"adjustment_reverse";
export type InventoryKey=InventoryReadKey|"tracking_update"|InventorySensitiveKey;
export interface StockEffect {readonly stockItemId:number;readonly locationId:number;readonly beforeQuantity:string;readonly afterQuantity:string;readonly beforeValue:string;readonly afterValue:string}
export interface OriginalStockEffect {readonly stockItemId:number;readonly locationId:number;readonly quantityDelta:string;readonly valueDelta:string}
export interface JournalEffect {readonly voucherKey:string;readonly accountId:number;readonly side:"debit"|"credit";readonly amount:string}
export interface RetirementEffect {readonly voucherId:number;readonly revision:string}
export interface InventoryEffect {readonly companyId:number;readonly revision:string;readonly sourceRevision:string;readonly stock:readonly StockEffect[];readonly originalStock:readonly OriginalStockEffect[];readonly journals:readonly JournalEffect[];readonly retirements:readonly RetirementEffect[];readonly originalRetirements:readonly RetirementEffect[]}
export type BlockedInventoryCode="insufficient_stock"|"invalid_location"|"invalid_item"|"invalid_account"|"invalid_period"|"invalid_state"|"already_posted"|"dependent_movements"|"unsupported_workflow"|"stale_revision"|"unverified_valuation";
export type InventoryPlan={readonly companyId:number;readonly operation:InventorySensitiveKey;readonly request:Json;readonly effect:InventoryEffect};
export interface TrackingPatch {readonly eta?:string;readonly transporter?:string;readonly numberPlate?:string;readonly trackingLocation?:string;readonly borderDate?:string;readonly docsSentDate?:string}
export interface TrackingUpdate {readonly containerId:number;readonly expectedRevision:string;readonly patch:TrackingPatch}
type Base<C,K extends InventoryKey>={readonly key:K;readonly reviewId:string;authorize(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<boolean>};
export type InventoryBinding<C> =
 | (Base<C,InventoryReadKey>&{read(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<Json>})
 | (Base<C,"tracking_update">&{readTracking(context:C,actor:Actor,companyId:number,request:{readonly containerId:number}):MaybePromise<Json>;updateTrackingTx(context:C,actor:Actor,companyId:number,request:TrackingUpdate,idempotencyKey:string):MaybePromise<{receiptId:string;tracking:Json}>})
 | (Base<C,InventorySensitiveKey>&{plan(context:C,actor:Actor,companyId:number,request:Json):MaybePromise<{status:"ready";effect:InventoryEffect}|{status:"blocked";code:BlockedInventoryCode}>;applyTx(context:C,actor:Actor,companyId:number,plan:InventoryPlan,idempotencyKey:string):MaybePromise<{receiptId:string}>});
export interface Phase7InventoryConfig<C>{readonly erpCommit:string;readonly bindings:readonly InventoryBinding<C>[]}
export function createPhase7Inventory<C>(config:Phase7InventoryConfig<C>&{environment:"isolated";productionEnabled:false;clock:{now():number};crypto:SecurityCrypto}):Readonly<{environment:"isolated";productionEnabled:false;tools:readonly McpToolDefinition<C>[];checkApprovalIntent(actor:Actor,intent:Intent):boolean;checkProjection(intent:Intent,raw:unknown,projected:unknown):Json}>;
