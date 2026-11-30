import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPair,SignJWT,exportJWK,createLocalJWKSet} from "jose";
import {createAccessTokenVerifier} from "../src/access-token.mjs";
import {createProtectedHttp} from "../src/protected-http.mjs";
const resource="https://gateway.example.test/mcp",issuer="https://identity.example.test/",scope="smi:public";
const pair=await generateKeyPair("RS256",{extractable:true});
const keyResolver=createLocalJWKSet({keys:[{...await exportJWK(pair.publicKey),kid:"fixture",alg:"RS256"}]});
const token=async(patch={})=>{const iat=Math.floor(Date.now()/1000);return new SignJWT({iss:issuer,aud:resource,sub:"test-user",client_id:"test-chat",jti:"test-token",scope,iat,exp:iat+300,...patch}).setProtectedHeader({alg:"RS256",typ:"at+jwt",kid:"fixture"}).sign(pair.privateKey)};
function setup(opts={}){
 let checks=0,live=true;
 const verify=createAccessTokenVerifier({issuer,audience:resource,clientIds:["test-chat"],scope,keyResolver,isActive:async()=>{checks++;return live}});
 const handle=createProtectedHttp({resource,issuer,scope,verify,...opts});
 const send=async(method,params={},credential,extra={})=>handle(new Request(resource,{method:"POST",headers:{accept:"application/json, text/event-stream","content-type":"application/json","mcp-protocol-version":"2025-11-25",...(credential?{authorization:"Bearer "+credential}:{}),...extra},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})}));
 return {handle,send,checks:()=>checks,revoke:()=>{live=false}};
}
test("protected resource metadata identifies configured resource, not request-supplied issuer",async()=>{
 const x=setup(),r=await x.handle(new Request("https://gateway.example.test/.well-known/oauth-protected-resource/mcp"));
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{resource,authorization_servers:[issuer],scopes_supported:[scope],bearer_methods_supported:["header"]});
 assert.equal(r.headers.get("cache-control"),"no-store");
});
test("no token, malformed token or wrong audience fails before MCP dispatch",async()=>{
 const x=setup();const r=await x.send("tools/list");
 assert.equal(r.status,401);assert.match(r.headers.get("www-authenticate"),/oauth-protected-resource\/mcp/);
 for(const credential of ["invalid",await token({aud:"https://other.example.test/mcp"}),await token({scope:"smi:connect"}),await token({client_id:"other"})]){
  const rejected=await x.send("tools/list",{},credential);assert.equal(rejected.status,401);assert.match(rejected.headers.get("www-authenticate"),/invalid_token/);
 }
 assert.equal(x.checks(),0);
});
test("actual MCP HTTP initialize, list, diagnostic and unknown operation denial",async()=>{
 const x=setup(),credential=await token();
 const init=await x.send("initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"test",version:"1"}},credential);
 assert.equal(init.status,200);assert.equal((await init.json()).result.serverInfo.name,"superior-mi");
 const list=await x.send("tools/list",{},credential);assert.equal(list.status,200);assert.deepEqual((await list.json()).result.tools.map(t=>t.name),["smi_diagnostic"]);
 const result=await x.send("tools/call",{name:"smi_diagnostic",arguments:{}},credential);assert.equal(result.status,200);assert.deepEqual((await result.json()).result.structuredContent,{status:"ok",transport:"streamable-http",browserBridge:"not-connected",nexusPublicCatalog:false});
 const denied=await x.send("tools/call",{name:"browser_echo",arguments:{text:"test"}},credential);const value=await denied.json();assert.ok(value.error||value.result.isError);
 assert.equal(x.checks(),4);
});
test("revoked credential cannot access another HTTP request; no cached authentication",async()=>{
 const x=setup(),credential=await token();assert.equal((await x.send("tools/list",{},credential)).status,200);
 x.revoke();assert.equal((await x.send("tools/list",{},credential)).status,401);assert.equal(x.checks(),2);
});
test("origin, route, stateful session and oversized body rejected",async()=>{
 const x=setup(),credential=await token();
 assert.equal((await x.send("tools/list",{},credential,{origin:"https://untrusted.example.test"})).status,403);
 assert.equal((await x.handle(new Request("https://other.example.test/mcp"))).status,404);
 assert.equal((await x.send("tools/list",{},credential,{"mcp-session-id":"forged"})).status,400);
 assert.equal((await x.send("tools/list",{data:"x".repeat(65536)},credential)).status,413);
 assert.equal((await x.send("tools/list",{},credential,{"content-type":"text/plain"})).status,415);
});
test("verification exception denies and unrelated route cannot expose anything",async()=>{
 const x=setup({verify:async()=>{throw Error("unavailable")}});
 assert.equal((await x.send("tools/list",{},await token())).status,401);
 assert.equal((await x.handle(new Request("https://gateway.example.test/admin"))).status,404);
});
