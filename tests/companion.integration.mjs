import test from "node:test";
import assert from "node:assert/strict";
import {join,isAbsolute} from "node:path";
import {pathToFileURL} from "node:url";
import {createGatewayPilot} from "@superior-mi/platform/gateway/gateway-pilot";
const root=process.env.SMI_EXTENSION_ROOT;
assert.ok(root&&isAbsolute(root),"Set SMI_EXTENSION_ROOT to reviewed checkout");
const {createEchoCompanion}=await import(pathToFileURL(join(root,"website/sdk/companion-session.js")).href);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const owner=()=>({principal:"pilot-user",installation:"pilot-device",session:"pilot-auth",expiresAt:Date.now()+60000});
function setup(t,{localLease=60000,clock=Date.now}={}){
 const a=createGatewayPilot({now:clock}),b=owner(),sent=[],returned=[],requests=[];
 let g,c,localClosed=0,transportClosed=0;
 const client={port:{},registry:{approved:true,role:"client",connection:"actual-projected-generation",expiresAt:clock()+localLease,endpoints:[{id:"peer-echo",capabilities:[{id:"echo"}]}]},disconnect(){this.port=null;localClosed++},request(target,capability,input,{signal,timeoutMs}){
  assert.equal(target,"peer-echo");assert.equal(capability,"echo");assert.ok(timeoutMs>0&&timeoutMs<=9000);
  return new Promise((resolve,reject)=>{requests.push({input,signal,resolve,reject});signal.addEventListener("abort",()=>reject(Error("Cancelled")),{once:true})});
 }};
 // Actual modules, deliberately simulated channel and browser SDK.
 // Queue frames so offer/ready can never be delivered before the peer is installed.
 c=createEchoCompanion({client,now:clock,send:m=>{returned.push(m);queueMicrotask(()=>g.receive(structuredClone(m)))},disconnect:()=>{transportClosed++;queueMicrotask(()=>g.close())}});
 g=a.connect({ticket:a.issue(b).ticket,caller:b,companion:b,send:m=>{sent.push(m);queueMicrotask(()=>c.receive(structuredClone(m)))},disconnect:()=>c.close()});
 t.after(async()=>{a.shutdown();c.close();await tick()});
 return {a,b,g,c,client,sent,returned,requests,closed:()=>[localClosed,transportClosed]};
}
async function ready(x){await tick();assert.equal(x.g.status(x.b).echoAvailable,false);x.c.select("peer-echo");await tick();assert.equal(x.g.status(x.b).echoAvailable,true)}
test("real gateway and companion: explicit target selection, exact echo and caller isolation",async t=>{
 const x=setup(t);await ready(x);
 await assert.rejects(x.g.echo({...x.b,principal:"other"},"no"),{code:"denied"});
 assert.equal(x.requests.length,0);
 const p=x.g.echo(x.b,"joint echo");await tick();assert.equal(x.requests.length,1);
 x.requests[0].resolve({text:"joint echo"});assert.deepEqual(await p,{text:"joint echo"});
 assert.equal(x.returned[0].bridgeGeneration,"actual-projected-generation");
 assert.equal(x.returned.at(-1).id,x.sent.at(-1).id);
});
test("cancellation traverses both real modules and next call is independent",async t=>{
 const x=setup(t);await ready(x);const controller=new AbortController();
 const p=x.g.echo(x.b,"pending",{signal:controller.signal}),check=assert.rejects(p,{code:"cancelled"});
 await tick();controller.abort();await check;await tick();
 assert.equal(x.requests[0].signal.aborted,true);assert.equal(x.c.status().pending,false);
 const q=x.g.echo(x.b,"next");await tick();x.requests[1].resolve({text:"next"});
 assert.deepEqual(await q,{text:"next"});
});
test("unlink revokes lease, cancels SDK request, releases exclusive admission",async t=>{
 const x=setup(t);await ready(x);const p=x.g.echo(x.b,"pending"),check=assert.rejects(p,{code:"revoked"});
 await tick();x.client.registry.endpoints=[];x.c.observe({type:"registry"});await check;await tick();
 assert.equal(x.requests[0].signal.aborted,true);assert.deepEqual(x.closed(),[1,1]);assert.equal(x.a.activeCount(),0);
 await assert.rejects(x.g.echo(x.b,"late"),{code:"unavailable"});
 x.requests[0].resolve({text:"pending"});await tick();assert.ok(!x.returned.some(m=>m.type==="result"));
});
test("earlier local expiry invalidates longer gateway lease",async t=>{
 let clock=Date.now();const x=setup(t,{localLease:2000,clock:()=>clock});await ready(x);
 const p=x.g.echo(x.b,"pending"),check=assert.rejects(p,{code:"revoked"});await tick();
 clock+=2000;x.c.observe({type:"registry"});await check;await tick();
 assert.equal(x.requests[0].signal.aborted,true);assert.equal(x.a.activeCount(),0);
});
test("gateway auth revocation closes companion and local port without replay",async t=>{
 const x=setup(t);await ready(x);const p=x.g.echo(x.b,"pending"),check=assert.rejects(p,{code:"revoked"});await tick();
 assert.equal(x.a.revoke(x.b),true);await check;await tick();
 assert.equal(x.requests[0].signal.aborted,true);assert.deepEqual(x.closed(),[1,1]);assert.equal(x.a.activeCount(),0);
 assert.equal(x.c.status().state,"closed");
});
test("gateway rejects bad echo response from companion; both sides fail closed",async t=>{
 const x=setup(t);await ready(x);const p=x.g.echo(x.b,"expected"),check=assert.rejects(p,{code:"revoked"});await tick();
 x.requests[0].resolve({text:"unexpected"});await check;await tick();
 assert.equal(x.a.activeCount(),0);assert.deepEqual(x.closed(),[1,1]);assert.ok(!x.returned.some(m=>m.type==="result"));
});
