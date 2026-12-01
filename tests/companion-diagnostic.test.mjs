import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPair,SignJWT,exportJWK,createLocalJWKSet,decodeJwt} from "jose";
import {createCompanionDiagnostic} from "../src/companion-diagnostic.mjs";
import {createStagingIdentityVerifiers,MCP_CLIENT} from "../src/staging-identity.mjs";
import {createHostedConfig} from "../src/hosted-config.mjs";
import {createHostedHttp,createLoopbackHttp} from "../src/loopback-http.mjs";
import {createProtectedHttp} from "../src/protected-http.mjs";
const origin="https://gateway-example.onrender.com",issuer="https://identity.example.test",clientId="client_publicFixture",extensionId="a".repeat(32);
const resource=origin+"/companion",meta="/.well-known/oauth-protected-resource/companion",browserOrigin="chrome-extension://"+extensionId;
const epoch=1700000000000,iat=epoch/1000;
const keys=await generateKeyPair("RS256",{extractable:true});
const keyResolver=createLocalJWKSet({keys:[{...await exportJWK(keys.publicKey),kid:"fixture",alg:"RS256"}]});
const claims={iss:issuer,aud:resource,sub:"user-fixture",client_id:clientId,sid:"consent-fixture",jti:"token-fixture",scope:"openid",iat,exp:iat+300};
const sign=(patch={})=>new SignJWT({...claims,...patch}).setProtectedHeader({alg:"RS256",kid:"fixture"}).sign(keys.privateKey);
test("real hosted HTTP diagnostic validates independently signed companion token; no browser grant",async t=>{
 let active=true,checks=0,clock=epoch;
 const {verifyMcp,verifyCompanion}=createStagingIdentityVerifiers({origin,issuer,companionClientId:clientId,subjects:["user-fixture"],introspectionClientId:"client_verifier",introspectionClientSecret:"fixture-secret",keyResolver,now:()=>clock,fetchImpl:async(url,request)=>{
  checks++;return Response.json({...decodeJwt(request.body.get("token")),active,token_type:"access_token"});
 }});
 const mcp=createProtectedHttp({resource:origin+"/mcp",issuer,scope:"openid",verify:verifyMcp});
 const companion=createCompanionDiagnostic({origin,issuer,clientId,extensionId,verify:verifyCompanion,now:()=>clock});
 const host=createHostedHttp({resource:origin+"/mcp",companionEnabled:true,handle:req=>[resource,origin+meta].includes(req.url)?companion(req):mcp(req)});
 const address=await host.listen(0);t.after(()=>host.close());
 const base="http://127.0.0.1:"+address.port;
 const req=(path,options)=>fetch(base+path,options);
 const metadata=await req(meta,{headers:{origin:browserOrigin,"x-forwarded-host":"evil.example.test"}});
 assert.equal(metadata.status,200);
 assert.equal(metadata.headers.get("cache-control"),"no-store");
 assert.deepEqual(await metadata.json(),{resource,authorization_servers:[issuer],scopes_supported:["openid"],bearer_methods_supported:["header"],smi_companion:{version:1,client_id:clientId,redirect_uri:"https://"+extensionId+".chromiumapp.org/oauth/companion"}});
 assert.equal((await req("/.well-known/oauth-protected-resource")).status,200);
 assert.equal((await req("/companion")).status,401);
 assert.equal((await req("/companion",{method:"POST",body:"{}"})).status,405);
 assert.equal((await req("/companion?target=x")).status,404);
 assert.equal((await req("/companion/status")).status,404);
 assert.equal((await req(meta,{headers:{origin:"https://evil.example.test"}})).status,403);
 const token=await sign();
 const use=(token,origin=browserOrigin)=>req("/companion",{headers:{authorization:"Bearer "+token,origin}});
 assert.equal((await use(token,"chrome-extension://"+"b".repeat(32))).status,403);
 assert.equal((await use("malformed")).status,401);
 for(const patch of [{aud:origin+"/mcp",client_id:MCP_CLIENT},{client_id:MCP_CLIENT},{sub:"other"},{scope:"profile"},{exp:iat-1}]){
  assert.equal((await use(await sign(patch))).status,401);
 }
 assert.equal(checks,0);
 const result=await use(token);assert.equal(result.status,200);
 assert.deepEqual(await result.json(),{status:"ok",authenticated:true,deviceEnrolled:false,browserBridge:"not-connected"});
 assert.equal((await req("/mcp",{headers:{authorization:"Bearer "+token}})).status,401);
 assert.equal(checks,1);
 active=false;assert.equal((await use(token)).status,401);assert.equal(checks,2);
 active=true;clock=epoch+300000;assert.equal((await use(token)).status,401);assert.equal(checks,2);
});
const env={RENDER_EXTERNAL_URL:origin,PORT:"10000",SMI_HOSTED_AUTH:"enabled",SMI_WORKOS_ISSUER:issuer,SMI_WORKOS_CLIENT_ID:"client_verifier",SMI_WORKOS_CLIENT_SECRET:"fixture-secret",SMI_WORKOS_SUBJECT:"user-fixture"};
test("host config defaults closed; explicit diagnostic configuration required",async t=>{
 const config=createHostedConfig(env);
 const host=createHostedHttp(config),address=await host.listen(0);t.after(()=>host.close());
 assert.equal((await fetch("http://127.0.0.1:"+address.port+"/companion")).status,404);
 for(const patch of [{SMI_HOSTED_COMPANION_DIAGNOSTIC:"true"},{SMI_HOSTED_COMPANION_DIAGNOSTIC:"enabled"},{SMI_HOSTED_COMPANION_DIAGNOSTIC:"enabled",SMI_COMPANION_CLIENT_ID:clientId,SMI_COMPANION_EXTENSION_ID:"invalid"},{SMI_HOSTED_AUTH:"disabled",SMI_HOSTED_COMPANION_DIAGNOSTIC:"enabled"}])assert.throws(()=>createHostedConfig({...env,...patch}));
 const on=createHostedConfig({...env,SMI_HOSTED_COMPANION_DIAGNOSTIC:"enabled",SMI_COMPANION_CLIENT_ID:clientId,SMI_COMPANION_EXTENSION_ID:extensionId});
 assert.equal(on.companionEnabled,true);
 assert.equal((await on.handle(new Request(resource))).status,401);
 assert.equal((await on.handle(new Request(origin+meta))).status,200);
 assert.equal((await on.handle(new Request(origin+"/mcp"))).status,401);
 const local=createLoopbackHttp(on),localAddress=await local.listen(0);t.after(()=>local.close());
 assert.equal((await fetch("http://127.0.0.1:"+localAddress.port+"/companion")).status,404);
});

test("companion-only diagnostics categorize signed token failures without exposing claims",async()=>{
 const reports=[];let patch={};
 const {verifyMcp,verifyCompanion}=createStagingIdentityVerifiers({origin,issuer,companionClientId:clientId,subjects:["user-fixture"],introspectionClientId:"client_verifier",introspectionClientSecret:"fixture-secret",keyResolver,now:()=>epoch,reportCompanion:stage=>reports.push(stage),fetchImpl:async(url,request)=>Response.json({...decodeJwt(request.body.get("token")),active:true,token_type:"access_token",...patch})});
 const handle=createCompanionDiagnostic({origin,issuer,clientId,extensionId,verify:verifyCompanion,now:()=>epoch,report:stage=>reports.push(stage)});
 const attempt=async token=>handle(new Request(resource,{headers:{authorization:"Bearer "+token,origin:browserOrigin}}));
 for(const [changes,reason] of [[{aud:origin+"/mcp"},"jwt_claim_aud"],[{client_id:MCP_CLIENT},"client_policy"],[{sub:"other-private-user"},"subject_not_allowed"],[{scope:"profile"},"scope_policy"],[{exp:iat+901},"lifetime_policy"]]){
  reports.length=0;const res=await attempt(await sign(changes));assert.equal(res.status,401);assert.deepEqual(await res.json(),{error:"invalid_token"});assert.deepEqual(reports,["verification_started",reason,"verification_denied"]);
 }
 patch={active:false};reports.length=0;assert.equal((await attempt(await sign())).status,401);
 assert.deepEqual(reports,["verification_started","introspection_inactive","consent_check","verification_denied"]);
 patch={org_id:"private-other-org"};reports.length=0;assert.equal((await attempt(await sign())).status,401);assert.ok(reports.includes("introspection_account"));
 patch={};reports.length=0;assert.equal((await attempt(await sign())).status,200);assert.deepEqual(reports,["verification_started","verification_passed"]);
 reports.length=0;await assert.rejects(verifyMcp(await sign()));assert.deepEqual(reports,[]);
});
test("hosted companion exact route tolerates cumulative provider latency beyond the original five-second budget",async t=>{
 const host=createHostedHttp({resource:origin+"/mcp",companionEnabled:true,handle:async request=>{await new Promise(resolve=>setTimeout(resolve,5200));return Response.json({aborted:request.signal.aborted});}});
 const address=await host.listen(0);t.after(()=>host.close());
 const result=await fetch("http://127.0.0.1:"+address.port+"/companion");
 assert.equal(result.status,200);assert.deepEqual(await result.json(),{aborted:false});
});
