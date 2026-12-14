import { McpFault, mcpAssert, mcpObject, mcpFields, mcpCopy, mcpFreeze, mcpText, mcpId, mcpOpaque } from "./common.mjs";

function strictJson(text){
 if(typeof text!=="string"||text.length>1048576)throw new McpFault("parse_error");
 let i=0,nodes=0;
 const whitespace=()=>{while(i<text.length&&" \t\r\n".includes(text[i]))i++};
 const fail=()=>{throw new McpFault("parse_error")};
 function string(){
  const start=i;if(text[i++]!=='"')fail();
  while(i<text.length){
   const c=text[i++];
   if(c==='"'){try{return JSON.parse(text.slice(start,i))}catch{fail()}}
   if(c==="\\"){
    const x=text[i++];if(x==="u"){if(!/^[0-9a-fA-F]{4}$/.test(text.slice(i,i+4)))fail();i+=4}
    else if(x===undefined||!'"\\/bfnrt'.includes(x))fail();
   }else if(c.charCodeAt(0)<32)fail();
  }fail();
 }
 function value(depth){
  if(depth>32||++nodes>25000)fail();whitespace();
  if(text[i]==="{"){
   i++;whitespace();const out=Object.create(null),keys=new Set();
   if(text[i]==="}"){i++;return out}
   while(i<text.length){
    whitespace();if(text[i]!=='"')fail();const k=string();
    if(keys.has(k)||["__proto__","prototype","constructor"].includes(k))fail();keys.add(k);
    whitespace();if(text[i++]!==":")fail();out[k]=value(depth+1);
    whitespace();const c=text[i++];if(c==="}")return out;if(c!==",")fail();
   }fail();
  }
  if(text[i]==="["){
   i++;whitespace();const out=[];if(text[i]==="]"){i++;return out}
   while(i<text.length){out.push(value(depth+1));whitespace();const c=text[i++];if(c==="]")return out;if(c!==",")fail()}fail();
  }
  if(text[i]==='"')return string();
  for(const [literal,result] of [["true",true],["false",false],["null",null]])if(text.startsWith(literal,i)){i+=literal.length;return result}
  const number=/-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;number.lastIndex=i;
  const m=number.exec(text);if(!m)fail();i=number.lastIndex;
  const result=Number(m[0]);if(!Number.isFinite(result)||Object.is(result,-0)||(Number.isInteger(result)&&!Number.isSafeInteger(result)))fail();return result;
 }
 const result=value(0);whitespace();if(i!==text.length)fail();return result;
}

export { strictJson };
