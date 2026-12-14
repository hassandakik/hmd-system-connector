// Synthetic isolated test store only. Never use as a production adapter.

function createMemoryStore(){
 let records=new Map(),audits=[],business={writes:0},tail=Promise.resolve();
 const clone=v=>JSON.parse(JSON.stringify(v));
 async function transaction(work){
  const previous=tail;let release;tail=new Promise(resolve=>{release=resolve});await previous;
  try{
   const next=new Map([...records].map(([k,v])=>[k,clone(v)])),nextAudit=clone(audits),context=clone(business);
   const key=(space,id)=>space+"|"+id;
   const tx={context,async get(s,k){const v=next.get(key(s,k));return v===undefined?null:clone(v)},async insert(s,k,v){if(next.has(key(s,k)))throw Error("duplicate");next.set(key(s,k),clone(v))},async replace(s,k,v){if(!next.has(key(s,k)))throw Error("missing");next.set(key(s,k),clone(v))},async audit(event){nextAudit.push(clone(event))}};
   const result=await work(tx);records=next;audits=nextAudit;business=context;return result;
  }finally{release()}
 }
 return {transaction,inspect(){return {records:[...records].map(([k,v])=>[k,clone(v)]),audits:clone(audits),business:clone(business)}}};
}

export { createMemoryStore };
