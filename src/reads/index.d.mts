import type { Actor, Intent, MaybePromise, Json } from "../security/index.mjs";
import type { CanonicalErpServices, CompanyContext } from "../security/erp-ports.mjs";
import type { McpToolDefinition } from "../mcp/index.mjs";
import type { ObjectSchema } from "../mcp/schema.mjs";
export interface ReadPage {
 readonly companyId: number;
 readonly rows: readonly { readonly recordId: string; readonly data: Readonly<Record<string,Json>> }[];
 readonly hasMore: boolean;
}
export interface ReadReview {
 readonly reviewId: string;
 readonly erpCommit: string;
 readonly sourceFiles: readonly { readonly path:string; readonly blobSha:string }[];
 readonly routeIds: readonly string[];
 readonly serviceContract: string;
 readonly scopeContract: string;
}
export interface ReviewedReadBinding<C,A extends CompanyContext> {
 readonly name:string;
 readonly description:string;
 readonly pageId:string;
 readonly action:"view"|"export";
 readonly review:ReadReview;
 readonly filtersSchema:ObjectSchema;
 readonly rowSchema:ObjectSchema;
 readPage(context:C,actor:Actor,intent:Intent):MaybePromise<ReadPage>;
 authorizeRow(context:C,access:A,intent:Intent,recordId:string):MaybePromise<boolean>;
}
export interface Phase5ReadConfig<C,A extends CompanyContext>{
 readonly erpCommit:string;
 readonly bindings:readonly ReviewedReadBinding<C,A>[];
}
export interface Phase5ReadLayer<C,A extends CompanyContext>{
 readonly environment:"isolated"|"live-read-only";
 readonly productionEnabled:boolean;
 readonly erpCommit:string;
 readonly tools:readonly McpToolDefinition<C>[];
 projectAuthorizedRead(context:C,access:A,intent:Intent,result:unknown):MaybePromise<Json>;
}
export const readCoverage: Readonly<{erpCommit:string;summary:Readonly<Record<string,number>>;find(pageId:string,action:string):Readonly<{id:string;pageId:string;resource:string;action:string;candidateRouteIds:readonly string[];status:string}>|null;hasRoute(routeId:string):boolean}>;
export function createPhase5ReadLayer<C,A extends CompanyContext>(config:Phase5ReadConfig<C,A>&({environment:"isolated";productionEnabled:false}|{environment:"live-read-only";productionEnabled:true})&{canonicalServices:Pick<CanonicalErpServices<C,A>,"projectAuthorizedRead">}):Phase5ReadLayer<C,A>;
