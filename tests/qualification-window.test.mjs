import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPair,SignJWT,exportJWK,createLocalJWKSet,decodeJwt} from "jose";
import {createHostedConfig} from "../src/hosted-config.mjs";
import {MCP_CLIENT} from "../src/staging-identity.mjs";
import {NEXUS_NAMES,ATLAS_NAMES} from "../src/catalog.mjs";
const origin="https://openai-plugin.onrender.com",issuer="https://identity.example.test",extensionId="a".repeat(32),clientId="client_fixture";
const pair=await generateKeyPair("RS256",{extractable:true});
const keyResolver=createLocalJWKSet({keys:[{...await exportJWK(pair.publicKey),kid:"fixture",alg:"RS256"}]});
const fields={nexus_search:{query:120},nexus_inspect:{id:700},nexus_connections:{id:700},nexus_compare:{left:700,right:700}};
const publicCatalogs={nexus:{tools:()=>NEXUS_NAMES.map(name=>({function:{name,description:"Fixture",parameters:{type:"object",properties:Object.fromEntries(Object.entries(fields[name]).map(([k,maxLength])=>[k,{type:"string",minLength:1,maxLength}])),required:Object.keys(fields[name]),additionalProperties:false}}})),execute:()=>({})},atlas:Object.fromEntries(["search","inspect","compatibility","compatibleTargets","relationships"].map(k=>[k,()=>({})]))};
function fixture(patch={}){
 const start=Date.now();let clock=start,hold=null,consentActive=true;const receipts=[];
 const env={RENDER_EXTERNAL_URL:origin,PORT:"10000",SMI_HOSTED_AUTH:"enabled",SMI_HOSTED_PUBLIC_CATALOGS:"enabled",SMI_HOSTED_COMPANION_DIAGNOSTIC:"enabled",SMI_COMPANION_CLIENT_ID:clientId,SMI_COMPANION_EXTENSION_ID:extensionId,SMI_WORKOS_ISSUER:issuer,SMI_WORKOS_CLIENT_ID:"client_verifier",SMI_WORKOS_CLIENT_SECRET:"fixture-secret",SMI_WORKOS_SUBJECT:"user_A",SMI_IDENTITY_QUALIFICATION_B_SUBJECT:"user_B",SMI_IDENTITY_QUALIFICATION_RUN:"p3a-b-0123456789abcdef",SMI_IDENTITY_QUALIFICATION_EXPIRES_AT:String(start+5000),...patch};
 const config=createHostedConfig(env,{publicCatalogs,now:()=>clock,keyResolver,qualificationLog:x=>receipts.push(x),fetchImpl:async(_url,request)=>{
  const p=decodeJwt(request.body.get("token"));if(hold)await hold;return Response.json({...p,active:consentActive,token_type:"access_token"});
 }});
 const sign=(role,subject)=>new SignJWT({iss:issuer,aud:env.RENDER_EXTERNAL_URL+"/"+role,sub:subject,client_id:role==="mcp"?MCP_CLIENT:clientId,sid:"consent-fixture",jti:"token-fixture",scope:"openid",iat:Math.floor(start/1000),exp:Math.floor(start/1000)+300}).setProtectedHeader({alg:"RS256",kid:"fixture"}).sign(pair.privateKey);
 const request=async(role,subject)=>config.handle(new Request(env.RENDER_EXTERNAL_URL+"/"+role,{method:role==="mcp"?"POST":"GET",headers:{authorization:"Bearer "+await sign(role,subject),...(role==="mcp"?{accept:"application/json, text/event-stream","content-type":"application/json","mcp-protocol-version":"2025-11-25"}:{origin:"chrome-extension://"+extensionId})},...(role==="mcp"?{body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/list",params:{}})}:{})}));
 return {config,request,receipts,advance:n=>{clock+=n},inactive:()=>{consentActive=false},hold:promise=>{hold=promise}};
}
const names=async res=>(await res.json()).result.tools.map(x=>x.name);
test("bounded B window accepts only B, only diagnostic tools, then restores A without restart",async()=>{
 const f=fixture();assert.equal(f.config.mode,"qualification-b-diagnostic");
 for(const role of ["mcp","companion"])assert.equal((await f.request(role,"user_A")).status,401);
 const b=await f.request("mcp","user_B");assert.equal(b.status,200);assert.deepEqual(await names(b),["smi_diagnostic"]);
 const c=await f.request("companion","user_B");assert.equal(c.status,200);assert.deepEqual(await c.json(),{status:"ok",authenticated:true,deviceEnrolled:false,browserBridge:"not-connected"});
 assert.deepEqual(f.receipts.map(x=>[x.channel,x.result]),[["mcp","match"],["companion","match"]]);
 f.advance(5000);assert.equal(f.config.mode,"public-catalogs");
 for(const role of ["mcp","companion"])assert.equal((await f.request(role,"user_B")).status,401);
 const a=await f.request("mcp","user_A");assert.equal(a.status,200);assert.deepEqual(await names(a),["smi_diagnostic",...NEXUS_NAMES,...ATLAS_NAMES]);
 assert.equal((await f.request("companion","user_A")).status,200);assert.equal(f.receipts.length,2);
 f.advance(-5000);assert.equal(f.config.mode,"public-catalogs");assert.equal((await f.request("mcp","user_B")).status,401);
});
test("incomplete, invalid, expired, nonstaging or overlong B configuration preserves primary",async()=>{
 for(const patch of [{SMI_IDENTITY_QUALIFICATION_RUN:undefined},{SMI_IDENTITY_QUALIFICATION_B_SUBJECT:undefined},{SMI_IDENTITY_QUALIFICATION_B_SUBJECT:"user_A"},{SMI_IDENTITY_QUALIFICATION_B_SUBJECT:"invalid"},{SMI_IDENTITY_QUALIFICATION_EXPIRES_AT:"0"},{SMI_IDENTITY_QUALIFICATION_EXPIRES_AT:String(Date.now()+3600000)},{RENDER_EXTERNAL_URL:"https://other.onrender.com"}]){
  const f=fixture(patch);assert.equal(f.config.mode,"public-catalogs");assert.equal((await f.request("mcp","user_B")).status,401);assert.equal((await f.request("mcp","user_A")).status,200);
 }
});
test("revoked consent remains denied even inside B window",async()=>{
 const f=fixture();f.inactive();for(const role of ["mcp","companion"])assert.equal((await f.request(role,"user_B")).status,401);assert.equal(f.receipts.length,0);
});
test("in-flight verification crossing deadline never returns success",async()=>{
 const f=fixture();let release;f.hold(new Promise(resolve=>{release=resolve}));const pending=f.request("companion","user_B");
 // A wait for the real verification path, not a simulated response handler.
 await new Promise(resolve=>setTimeout(resolve,50));f.advance(5000);release();
 const res=await pending;assert.equal(res.status,503);assert.equal(f.config.mode,"public-catalogs");
});
