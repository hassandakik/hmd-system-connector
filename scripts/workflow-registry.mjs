// Explicit isolated host only. Never installed by the production registry.
import {closedObject,compileClosedSchema} from "../src/mcp/schema.mjs";
import {buildMcpRegistry} from "../src/mcp/registry.mjs";
import {requireSecurity as check,strictObject} from "../src/security/primitives.mjs";
import {isolatedWorkflows,proposals} from "./isolated-workflows.mjs";

const text=maxLength=>({type:"string",minLength:1,maxLength});
const label=id=>"hmd_"+id.replaceAll(/[.:-]/g,"_");
function schema(p){
  const fields={recordId:{type:"integer",minimum:1,maximum:Number.MAX_SAFE_INTEGER},reason:text(300)};
  if(p.design==="transporter-create"){
    fields.annotation=closedObject({date:text(10),reference:text(128),text:text(500)});
  }
  return closedObject(fields);
}

export function workflowRegistry(host,grants=[]){
  const engine=isolatedWorkflows(host);
  const rules=[],tools=[],previews=new Map(),included=new Set();
  for(const grant of grants){
    strictObject(grant,["id","permission"]);
    const p=proposals.find(row=>row.id===grant.id);
    check(p && p.permission===grant.permission && !included.has("business."+p.id.replace(":",".")+".post"),"access_denied");
    const id="business."+p.id.replace(":",".")+".post";
    included.add(id);
    const op=engine.operations.find(row=>row.id===id);
    const inputSchema=schema(p);
    const previewId=id.replace(/\.post$/,".preview");
    const common={resource:op.resource,permission:p.permission.split(":")[0],requires:op.action,registration:"isolated"};
    rules.push({...common,id:previewId,action:"view",risk:"read"},{...common,id,action:op.action,risk:"sensitive"});
    previews.set(previewId,p);
    const name=label(p.id);
    tools.push({
      name:name+"_preview",description:"Review "+p.id+" without applying changes.",
      inputSchema,operation:{
        id:previewId,version:op.version,resource:op.resource,action:"view",risk:"read",
        financial:false,bulk:false,reviewed:true,parseInput:compileClosedSchema(inputSchema).parse,
        async execute(tx,actor,intent){
          const {before,after,fingerprint}=await engine.plan(tx,actor,intent.companyId,p.id,intent.input);
          return {recordId:before.id,revision:before.revision,from:before.status,to:after.status,fingerprint};
        }
      }
    },{
      name,description:"Apply "+p.id+" using its exact reviewed input and separate approval.",
      inputSchema:closedObject({data:inputSchema,fingerprint:{...text(64),minLength:64}}),operation:op
    });
  }
  const registry=buildMcpRegistry(tools,"workflow-review-1");
  const policy={
    async allowOperation(tx,actor,intent){
      const p=previews.get(intent.operationId);
      if(p)return await host.authorize(tx,actor.employeeId,intent.companyId,p,intent.input.recordId)===true;
      return included.has(intent.operationId)&&engine.allowOperation(tx,actor,intent);
    },
    async allowApproval(tx,reviewer,actor,intent){
      return included.has(intent.operationId)&&engine.allowApproval(tx,reviewer,actor,intent);
    },
    async projectRead(tx,actor,intent,result){
      check(previews.has(intent.operationId),"access_denied");
      return strictObject(result,["recordId","revision","from","to","fingerprint"]);
    }
  };
  return {registry,policy,rules:Object.freeze(rules.map(r=>Object.freeze(r)))};
}
