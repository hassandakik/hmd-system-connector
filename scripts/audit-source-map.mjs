import ts from 'typescript';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, realpathSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root=new URL('../',import.meta.url);
const load=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
const distinct=x=>[...new Set(x)].sort();
function visit(node,fn){fn(node);ts.forEachChild(node,n=>visit(n,fn));}
function literal(node){
 if(!node)return null;
 if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node))return node.text;
 return null;
}
function property(node){
 if(ts.isPropertyAccessExpression(node))return node.name.text;
 if(ts.isElementAccessExpression(node))return literal(node.argumentExpression);
 return null;
}
function identifier(node){
 if(ts.isIdentifier(node))return node.text;
 if(ts.isPropertyAccessExpression(node)&&ts.isIdentifier(node.expression))return node.expression.text+'.'+node.name.text;
 return null;
}
export function findRouteCandidates(source,known){
 const hits=[];
 const accept=(method,route,node,args)=>{
  const signature=method.toUpperCase()+' '+route;
  if(!known.has(signature))return;
  const handlers=distinct(args.map(identifier).filter(Boolean));
  const calls=[];
  for(const arg of args)if(ts.isArrowFunction(arg)||ts.isFunctionExpression(arg))visit(arg.body,n=>{
    if(ts.isCallExpression(n)){const name=identifier(n.expression);if(name)calls.push(name);}
  });
  hits.push({signature,line:source.getLineAndCharacterOfPosition(node.getStart(source)).line+1,handlers,inlineCallCandidates:distinct(calls)});
 };
 const paths=node=>ts.isArrayLiteralExpression(node)?node.elements.map(literal).filter(x=>x!==null):[literal(node)].filter(x=>x!==null);
 visit(source,n=>{
  if(!ts.isCallExpression(n))return;
  const method=property(n.expression);if(!method)return;
  if(ts.isPropertyAccessExpression(n.expression)||ts.isElementAccessExpression(n.expression)){
   const receiver=n.expression.expression;
   if(ts.isCallExpression(receiver)&&property(receiver.expression)==='route'&&receiver.arguments.length){
    for(const p of paths(receiver.arguments[0]))accept(method,p,n,[...n.arguments]);
   }else if(n.arguments.length){
    for(const p of paths(n.arguments[0]))accept(method,p,n,[...n.arguments].slice(1));
   }
  }
 });
 return hits;
}
export function parseSource(name,content){return ts.createSourceFile(name,content,ts.ScriptTarget.Latest,true,name.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);}
function apiRefs(source,knownPaths){
 const out=[];
 visit(source,n=>{
  const value=literal(n);
  if(value&&value.startsWith('/api/')){
   const cleaned=value.split('?')[0];
   if(knownPaths.has(cleaned))out.push(cleaned);
  }
 });
 return distinct(out);
}
function importSpecifiers(source){
 const out=[];
 for(const n of source.statements)if(ts.isImportDeclaration(n)||ts.isExportDeclaration(n)){
  const value=literal(n.moduleSpecifier);if(value)out.push(value);
 }
 return distinct(out);
}
function resolveImport(owner,spec,files){
 let base;
 if(spec.startsWith('.'))base=path.posix.normalize(path.posix.join(path.posix.dirname(owner),spec));
 else if(spec.startsWith('@/'))base='client/src/'+spec.slice(2);
 else if(spec.startsWith('@shared/'))base='shared/'+spec.slice(8);
 else return null;
 const stem=base.replace(/\.(?:m?js|cjs)$/,'');
 for(const candidate of [base,stem+'.ts',stem+'.tsx',stem+'.mts',base+'/index.ts',base+'/index.tsx'])if(files.has(candidate))return candidate;
 return null;
}
function run(dir,output){
 const lock=load('audit/source-lock.json'),routes=load('audit/routes.json');
 const erp=realpathSync(dir);
 const git=(...args)=>execFileSync('git',['-C',erp,...args],{encoding:'utf8',maxBuffer:32*1024*1024});
 assert.equal(git('rev-parse','HEAD').trim(),lock.erpCommit,'ERP checkout must match the immutable audit pin');
 assert.equal(git('status','--porcelain','--untracked-files=no').trim(),'','ERP tracked files must be clean');
 const tracked=git('ls-tree','-r','-z','HEAD').split('\0').filter(x=>/^100(?:644|755) blob /.test(x)).map(x=>x.slice(x.indexOf('\t')+1));
 const files=new Set(tracked.filter(p=>/\.(?:ts|tsx|mts)$/.test(p)&&!/(?:^|\/)(?:__tests__|fixtures|__fixtures__|tests)(?:\/|$)|\.(?:test|spec)\.[^.]+$/.test(p)));
 const signatures=new Set(routes.map(r=>r.id.replace(/#\d+$/,'')));
 const knownPaths=new Set([...signatures].map(x=>x.slice(x.indexOf(' ')+1)));
 const bySignature=new Map(),frontend=new Map();let backendFiles=0,frontendFiles=0;
 for(const name of [...files].sort()){
  const backend=/^server\//.test(name),client=/^(?:client\/src|shared)\//.test(name);
  if(!backend&&!client)continue;
  const source=parseSource(name,readFileSync(path.join(erp,name),'utf8'));
  if(backend){
   backendFiles++;
   for(const hit of findRouteCandidates(source,signatures)){
    const {signature,...details}=hit;
    const row={file:name,...details,relativeImportCandidates:importSpecifiers(source).map(s=>resolveImport(name,s,files)).filter(Boolean)};
    if(!bySignature.has(signature))bySignature.set(signature,[]);
    bySignature.get(signature).push(row);
   }
  }
  if(client){
   frontendFiles++;
   frontend.set(name,{paths:apiRefs(source,knownPaths),imports:importSpecifiers(source).map(s=>resolveImport(name,s,files)).filter(Boolean)});
  }
 }
 const rawCatalog=JSON.parse(git('show',lock.erpCommit+':shared/permissions-v2-page-catalog.json'));
 const pageSourceCandidates=rawCatalog.pages.map(p=>{
  const starts=distinct([...(p.pageFiles||[]),...(p.files||[])]);
  const missing=starts.filter(f=>!frontend.has(f));
  const reached=new Set(),queue=starts.filter(f=>frontend.has(f)).map(f=>[f,0]);
  for(let i=0;i<queue.length;i++){
   const [name,depth]=queue[i];
   if(reached.has(name))continue;
   reached.add(name);
   if(depth<2)for(const dep of frontend.get(name)?.imports||[])if(frontend.has(dep)&&!reached.has(dep))queue.push([dep,depth+1]);
  }
  const apiPathCandidates=distinct([...reached].flatMap(f=>frontend.get(f)?.paths||[]));
  return {pageId:p.id,sourceRoots:starts,missingSourceRoots:missing,scannedImportFiles:reached.size,apiPathCandidates,status:'candidate_only'};
 });
 const routeSourceCandidates=routes.map(r=>({routeId:r.id,sourceCandidates:bySignature.get(r.id.replace(/#\d+$/,''))||[],status:'candidate_only'}));
 const summary={backendFiles,frontendFiles,routeRecords:routes.length,routeRecordsWithLiteralSourceCandidates:routeSourceCandidates.filter(x=>x.sourceCandidates.length).length,routeRecordsWithoutLiteralSourceCandidates:routeSourceCandidates.filter(x=>!x.sourceCandidates.length).length,catalogPages:pageSourceCandidates.length,pagesWithLiteralApiCandidates:pageSourceCandidates.filter(x=>x.apiPathCandidates.length).length,enabledOperations:0};
 const report={schemaVersion:1,erpCommit:lock.erpCommit,summary,routeSourceCandidates,pageSourceCandidates,limitations:['Exact literal matches only; dynamic paths and computed registrations may be unresolved.','Multiple registrations can share a signature; candidates are not assigned to a specific occurrence without review.','Import links and call names are leads, not verified business services or access rules.','Page import scan is bounded to two hops and does not infer action semantics.']};
 assert.equal(routeSourceCandidates.length,routes.length);
 assert.equal(pageSourceCandidates.length,load('audit/catalog.json').pages.length);
 writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(summary,null,2));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==4)throw Error('Usage: npm run audit:source-map -- /path/to/erp-checkout /new/output.json');
 if(existsSync(process.argv[3]))throw Error('Output already exists');
 run(process.argv[2],process.argv[3]);
}
