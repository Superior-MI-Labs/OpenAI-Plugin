import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createInterface} from "node:readline";
// Minimal real JSON-RPC client for qualification; no mock MCP transport.
export async function connect(t,{nexusRoot,atlas,launcher=false,envOverrides={}}={}){
 const env={...process.env,...envOverrides};
 if(nexusRoot)env.SMI_NEXUS_ROOT=nexusRoot;else delete env.SMI_NEXUS_ROOT;
 for(const [k,v] of Object.entries({SMI_ATLAS_ROOT:atlas?.root,SMI_ATLAS_CATALOG:atlas?.catalogPath,SMI_ATLAS_CATALOG_SHA256:atlas?.expectedCatalogSha256})){if(v!==undefined)env[k]=v;else delete env[k]}
 const child=launcher?spawn("bash",["scripts/start-private.sh"],{stdio:["pipe","pipe","pipe"],env}):spawn(process.execPath,["src/server.mjs"],{stdio:["pipe","pipe","pipe"],env});
 const pending=new Map();let next=0;let closed=false;
 const rejectAll=error=>{closed=true;for(const p of pending.values()){clearTimeout(p.timer);p.reject(error)}pending.clear()};
 t.after(()=>{rejectAll(Error("MCP test ended"));child.kill();});
 child.once("error",rejectAll);
 child.once("exit",(code,signal)=>rejectAll(Error("MCP exited: "+(code??signal))));
 child.stderr.resume(); // Deliberately do not print upstream process output.
 const lines=createInterface({input:child.stdout});
 lines.on("line",line=>{
  let m;try{m=JSON.parse(line)}catch{rejectAll(Error("Invalid MCP stdout"));child.kill();return}
  const p=pending.get(m.id);if(p){pending.delete(m.id);clearTimeout(p.timer);p.resolve(m)}
 });
 const send=m=>child.stdin.write(JSON.stringify({jsonrpc:"2.0",...m})+"\n");
 const call=(method,params={})=>new Promise((resolve,reject)=>{
  if(closed)return reject(Error("MCP process closed"));
  const id=++next,timer=setTimeout(()=>{pending.delete(id);reject(Error("MCP request timed out: "+method))},5000);
  pending.set(id,{resolve,reject,timer});send({id,method,params});
 });
 const init=await call("initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"smi-test",version:"1"}});
 assert.equal(init.result.serverInfo.name,"superior-mi");
 send({method:"notifications/initialized"});
 return {call,list:async()=>(await call("tools/list")).result.tools,invoke:(name,args={})=>call("tools/call",{name,arguments:args})};
}
export function successful(response){assert.ok(!response.error&&!response.result.isError);return response.result.structuredContent}
export function denied(response){assert.ok(response.error||response.result.isError)}
