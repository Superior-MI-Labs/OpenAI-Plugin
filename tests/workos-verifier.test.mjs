import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPair,SignJWT,exportJWK,createLocalJWKSet} from "jose";
import {createWorkosVerifier} from "../src/workos-verifier.mjs";
const issuer="https://auth.example.test",audience="https://gateway.example.test/mcp",epoch=1700000000000,iat=epoch/1000;
const pair=await generateKeyPair("RS256",{extractable:true});
const keyResolver=createLocalJWKSet({keys:[{...await exportJWK(pair.publicKey),kid:"fixture",alg:"RS256"}]});
const claims={iss:issuer,aud:audience,sub:"user_test",client_id:"client_chat",sid:"app_consent_test",jti:"test-token",scope:"openid profile",iat,exp:iat+300};
const signed=(patch={},header={})=>new SignJWT({...claims,...patch}).setProtectedHeader({alg:"RS256",kid:"fixture",...header}).sign(pair.privateKey);
const active={...claims,active:true,token_type:"access_token"};
delete active.scope;
function fixture(patch={},opts={}){
 const requests=[];
 const verify=createWorkosVerifier({issuer,audience,clientIds:["client_chat"],subjects:["user_test"],introspectionClientId:"client_verifier",introspectionClientSecret:"fixture-secret",keyResolver,now:()=>epoch,fetchImpl:async(url,request)=>{requests.push({url,request});return Response.json({...active,...patch})},...opts});
 return {verify,requests};
}
test("WorkOS signed user token plus matching authoritative introspection",async()=>{
 const x=fixture(),token=await signed(),result=await x.verify(token);
 assert.equal(result.subject,"user_test");assert.equal(result.scope,"openid");assert.equal(result.consentId,"app_consent_test");
 assert.equal(x.requests.length,1);const {url,request}=x.requests[0];
 assert.equal(url.href,issuer+"/oauth2/introspection");assert.equal(request.method,"POST");assert.equal(request.redirect,"error");
 assert.equal(request.body.get("token"),token);assert.equal(request.body.get("client_secret"),"fixture-secret");assert.equal(request.body.get("token_type_hint"),"access_token");
 await x.verify(token);assert.equal(x.requests.length,2);
});
test("inactive, wrong type, mismatched consent, subject, audience and token all deny",async()=>{
 const token=await signed();
 for(const patch of [{active:false},{active:"true"},{token_type:"refresh_token"},{sid:"other"},{sub:"other"},{aud:"other"},{aud:[audience,"other"]},{client_id:"other"},{iss:"other"},{jti:"other"},{exp:iat+301},{iat:iat-1},{cnf:{jkt:"key"}}]){
  await assert.rejects(fixture(patch).verify(token),{code:"denied"});
 }
});
test("user/client allowlists, scope and signature policy before introspection",async()=>{
 const x=fixture();
 for(const patch of [{sub:"user_other"},{client_id:"client_other"},{sid:undefined},{scope:"profile"},{sub_profile:"ai_agent"},{act:{sub:"other"}},{cnf:{jkt:"key"}},{aud:"other"}])await assert.rejects(x.verify(await signed(patch)),{code:"denied"});
 assert.equal(x.requests.length,0);
});
test("introspection failure, invalid content and size deny without fallback",async()=>{
 const token=await signed();
 for(const fetchImpl of [async()=>{throw Error("network")},async()=>new Response("bad",{status:503}),async()=>new Response("not JSON"),async()=>Response.json({active:true,padding:"x".repeat(17000)})]){
  await assert.rejects(fixture({}, {fetchImpl}).verify(token),{code:"denied"});
 }
});
test("fixed HTTPS issuer and explicit user allowlist required",()=>{
 for(const patch of [{issuer:"http://auth.example.test"},{issuer:"https://auth.example.test/path"},{subjects:[]},{introspectionClientSecret:""}])assert.throws(()=>fixture({},patch));
});

test("WorkOS exact issuer metadata and real protected MCP call use the same identity",async()=>{
 const {createProtectedHttp}=await import("../src/protected-http.mjs");
 const now=Date.now(),issued=Math.floor(now/1000);
 const patch={iat:issued,exp:issued+300};
 const x=fixture(patch,{now:()=>now});
 const handle=createProtectedHttp({resource:audience,issuer,scope:"openid",verify:x.verify});
 const metadata=await handle(new Request("https://gateway.example.test/.well-known/oauth-protected-resource/mcp"));
 assert.deepEqual((await metadata.json()).authorization_servers,[issuer]);
 const token=await signed(patch);
 const request=new Request(audience,{method:"POST",headers:{authorization:"Bearer "+token,accept:"application/json, text/event-stream","content-type":"application/json","mcp-protocol-version":"2025-11-25"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/list",params:{}})});
 const response=await handle(request);
 assert.equal(response.status,200);assert.deepEqual((await response.json()).result.tools.map(t=>t.name),["smi_diagnostic"]);
 assert.equal(x.requests.length,1);
});
