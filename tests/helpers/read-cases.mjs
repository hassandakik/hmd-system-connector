import { createPhase5ReadLayer, readCoverage } from "../../src/reads/index.mjs";
import { closedObject } from "../../src/mcp/schema.mjs";
import { buildMcpRegistry } from "../../src/mcp/registry.mjs";
import { createErpSecurityPorts } from "../../src/security/erp-ports.mjs";

function readCases(){
 const yes=value=>{if(!value)throw Error("assertion failed")};
 const equal=(a,b)=>yes(JSON.stringify(a)===JSON.stringify(b));
 const reject=async fn=>{let denied=false;try{await fn()}catch{denied=true}yes(denied)};
 const context={synthetic:true},actor=Object.freeze({employeeId:"worker"}),access={employeeId:"worker",companyId:7,active:true,role:"Staff"};
 const filtersSchema=closedObject({query:{type:"string",minLength:1,maxLength:60}},[]);
 const rowSchema=closedObject({name:{type:"string",minLength:1,maxLength:80},quantity:{type:"integer",minimum:0,maximum:1000}},["name"]);
 const sample=()=>({companyId:7,rows:[{recordId:"item-1",data:{name:"Synthetic item",quantity:3,cost:99}}],hasMore:false});
 function fixture(changes={}){
  const state={access,action:true,record:true,fields:true,guards:true,row:true,reads:0,projects:0,raw:sample(),projectMode:"safe"};
  const canonical={
   readEmployee:async()=>null,connectorEnabled:async()=>true,verifyBrowserProof:async()=>null,allowConnectorAdmin:async()=>true,resolveCompanyContext:async()=>state.access,
   allowResourceAction:async()=>state.action,allowRecordScope:async()=>state.record,allowInputFields:async()=>state.fields,allowOperationalGuards:async()=>state.guards,
   allowSensitiveApproval:async()=>false,allowApprovalPreviewFields:async()=>false,
   projectAuthorizedRead:async(ctx,a,intent,result)=>{
    yes(ctx===context);yes(a.companyId===intent.companyId);state.projects++;
    const rows=result.rows.map(r=>({recordId:r.recordId,data:{name:r.data.name,quantity:r.data.quantity,...(state.projectMode==="leak"?{cost:r.data.cost}:{})}}));
    if(state.projectMode==="insert")rows.push({recordId:"foreign",data:{name:"Foreign"}});
    if(state.projectMode==="substitute")rows[0].recordId="foreign";
    if(state.projectMode==="remove")rows.pop();
    return {...result,rows,...(state.projectMode==="company"?{companyId:99}:{}),...(state.projectMode==="metadata"?{hasMore:true}:{})};
   }
  };
  const binding={name:"hmd_test_inventory",description:"Synthetic inventory page",pageId:"erp.stock",action:"view",review:{reviewId:"synthetic-review-1",erpCommit:readCoverage.erpCommit,sourceFiles:[{path:"server/example.ts",blobSha:"a".repeat(40)}],routeIds:["GET /api/stock-items#1"],serviceContract:"Synthetic fixture, not an ERP implementation",scopeContract:"Synthetic fixture filters company and records before paging"},filtersSchema,rowSchema,
   readPage:async(ctx,a,i)=>{yes(ctx===context&&a===actor&&i.companyId===state.access.companyId);state.reads++;return state.raw},
   authorizeRow:async(ctx,a,i,r)=>{yes(ctx===context&&a===state.access&&i.companyId===a.companyId);return state.row===true&&r==="item-1"},
   ...changes};
  const config={environment:"isolated",productionEnabled:false,erpCommit:readCoverage.erpCommit,bindings:[binding],canonicalServices:canonical};
  function mount(){
   const layer=createPhase5ReadLayer(config);
   const ports=createErpSecurityPorts({...canonical,projectAuthorizedRead:layer.projectAuthorizedRead});
   const registry=buildMcpRegistry(layer.tools,"0.5.0");
   const kernel={async execute(token,request){yes(token==="synthetic-token");const d=registry.operations.find(d=>d.id===request.operationId);
    const intent={operationId:d.id,version:d.version,resource:d.resource,action:d.action,risk:d.risk,companyId:request.companyId,input:d.parseInput(request.input),idempotencyKey:null};
    if(!await ports.policy.allowOperation(context,actor,intent))throw Error("denied");
    const raw=await d.execute(context,actor,intent);
    return {status:"read",data:await ports.policy.projectRead(context,actor,intent,raw)};
   }};
   return {layer,ports,registry,call:(args={companyId:7,input:{limit:10,offset:0,filters:{}}})=>registry.call(kernel,"synthetic-token",binding.name,args)};
  }
  return {state,config,binding,mount};
 }
 return [
 ["audited page and export counts; no write actions",()=>{yes(readCoverage.summary.pageReadActions===142);yes(readCoverage.summary.viewActions===94);yes(readCoverage.summary.exportActions===48);yes(readCoverage.find("erp.stock","view").resource==="erp.stock_items");yes(readCoverage.find("erp.stock","export").action==="export");yes(!readCoverage.find("erp.stock","delete"));yes(!readCoverage.find("unknown","view"))}],
 ["empty default registry remains empty",()=>{const f=fixture();f.config.bindings=[];yes(createPhase5ReadLayer(f.config).tools.length===0)}],
 ["production and stale ERP pin denied",async()=>{let f=fixture();f.config.productionEnabled=true;await reject(()=>f.mount());f=fixture();f.config.erpCommit="b".repeat(40);await reject(()=>f.mount())}],
 ["unknown page, write action, duplicate, unknown route, no source evidence denied",async()=>{for(const patch of [{pageId:"unknown"},{action:"delete"},{review:{...fixture().binding.review,routeIds:["GET /api/nonexistent#1"]}},{review:{...fixture().binding.review,sourceFiles:[]}}])await reject(()=>fixture(patch).mount());const f=fixture();f.config.bindings.push(f.binding);await reject(()=>f.mount())}],
 ["requires explicit row authorization and closed schemas",async()=>{await reject(()=>fixture({authorizeRow:null}).mount());await reject(()=>fixture({rowSchema:{...rowSchema,additionalProperties:true}}).mount());await reject(()=>fixture({filtersSchema:{...filtersSchema,additionalProperties:true}}).mount())}],
 ["read-only MCP registration uses canonical action and bounded projected data",async()=>{const f=fixture(),m=f.mount(),r=await m.call();yes(m.registry.list().tools[0].annotations.readOnlyHint===true);yes(m.registry.operations[0].resource==="erp.stock_items");yes(r.status==="read"&&r.data.companyId===7&&r.data.hasMore===false);equal(r.data.rows,[{data:{name:"Synthetic item",quantity:3},recordId:"item-1"}]);yes(f.state.reads===1&&f.state.projects===1)}],
 ["cross-company and missing membership denied before service",async()=>{const f=fixture(),m=f.mount();await reject(()=>m.call({companyId:99,input:{limit:10,offset:0,filters:{}}}));f.state.access=null;await reject(()=>m.call());yes(f.state.reads===0)}],
 ["future company uses fresh canonical membership, not a fixed company list",async()=>{const f=fixture(),m=f.mount();f.state.access={...access,companyId:99};f.state.raw={...sample(),companyId:99};const r=await m.call({companyId:99,input:{limit:10,offset:0,filters:{}}});yes(r.data.companyId===99)}],
 ["all four canonical checks fail closed",async()=>{const f=fixture(),m=f.mount();for(const key of ["action","record","fields","guards"]){f.state[key]=false;await reject(()=>m.call());f.state[key]=true}yes(f.state.reads===0)}],
 ["unknown filters, company overrides, unbounded pages and write parameters rejected",async()=>{const f=fixture(),m=f.mount();for(const input of [{limit:101,offset:0,filters:{}},{limit:1,offset:-1,filters:{}},{limit:1,offset:0,filters:{companyId:99}},{limit:1,offset:0,filters:{sql:"SELECT"}},{limit:1,offset:0,filters:{query:"x".repeat(61)}}])await reject(()=>m.call({companyId:7,input}));await reject(()=>m.call({companyId:7,input:{limit:1,offset:0,filters:{}},idempotencyKey:"write"}));yes(f.state.reads===0)}],
 ["foreign company, duplicate rows, oversized result, inconsistent paging denied",async()=>{const f=fixture(),m=f.mount();for(const raw of [{...sample(),companyId:99},{...sample(),rows:[...sample().rows,...sample().rows]},{...sample(),rows:[...sample().rows,{recordId:"item-2",data:{name:"Other"}}]},{...sample(),rows:[],hasMore:true}]){f.state.raw=raw;await reject(()=>m.call({companyId:7,input:{limit:1,offset:0,filters:{}}}))}yes(f.state.projects===0)}],
 ["denied row aborts whole page before projection",async()=>{const f=fixture(),m=f.mount();f.state.row=false;await reject(()=>m.call());yes(f.state.reads===1&&f.state.projects===0)}],
 ["projection rejects extra fields, foreign rows, removed rows, company and metadata changes",async()=>{const f=fixture(),m=f.mount();for(const mode of ["leak","insert","substitute","remove","company","metadata"]){f.state.projectMode=mode;await reject(()=>m.call())}}],
 ["recheck current operational and field permissions before projecting",async()=>{const f=fixture(),m=f.mount();for(const key of ["fields","guards"]){f.state[key]=false;await reject(()=>m.ports.policy.projectRead(context,actor,{companyId:7},sample()));f.state[key]=true}yes(f.state.projects===0)}],
 ["export registration retains export permission instead of view",()=>{const f=fixture({name:"hmd_test_export",action:"export"}),m=f.mount();yes(m.registry.operations[0].action==="export"&&m.registry.operations[0].risk==="read")}],
 ];
}
export { readCases };
