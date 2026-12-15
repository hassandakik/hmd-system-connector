import type { McpToolDefinition } from "../mcp/index.mjs";
export interface ReportBinding<C>{readonly name:string;readonly description:string;readonly resource:string;readonly reviewId:string;readonly querySchema:unknown;readonly rowSchema:unknown;run(context:C,actor:unknown,intent:unknown):Promise<unknown>;authorizeRow(context:C,actor:unknown,intent:unknown,recordId:string):Promise<boolean>}
export interface ReportingConfig<C>{readonly environment:"isolated";readonly productionEnabled:false;readonly erpCommit:string;readonly bindings:readonly ReportBinding<C>[]}
export function createPhase11Reporting<C>(config:ReportingConfig<C>):Readonly<{environment:"isolated";productionEnabled:false;erpCommit:string;tools:readonly McpToolDefinition<C>[]}>;
