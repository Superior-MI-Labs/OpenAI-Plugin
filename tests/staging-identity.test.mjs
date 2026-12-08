import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPair,SignJWT,exportJWK,createLocalJWKSet,decodeJwt} from "jose";
import {createStagingIdentityVerifiers,MCP_CLIENT} from "../src/staging-identity.mjs";
const origin="https://gateway.example.test",issuer="https://auth.example.test",companionClientId="client_publicFixture",epoch=1700000000000,iat=epoch/1000;
const pair=await generateKeyPair("RS256",{extractable:true});
const keyResolver=createLocalJWKSet({keys:[{...await exportJWK(pair.publicKey),kid:"fixture",alg:"RS256"}]});
const claims=(role,patch={})=>({iss:issuer,aud:origin+(role==="mcp"?"/mcp":"/companion"),sub:"user-a",client_id:role==="mcp"?MCP_CLIENT:companionClientId,sid:"consent-"+role,jti:"token-"+role,scope:"openid",iat,exp:iat+300,...patch});
const sign=(role,patch={})=>new SignJWT(claims(role,patch)).setProtectedHeader({alg:"RS256",kid:"fixture"}).sign(pair.privateKey);
function fixture(opts={}){
 let time=epoch,checks=0,patch={},active=true;
 const config={origin,issuer,companionClientId,introspectionClientId:"client_verifier",introspectionClientSecret:"fixture-secret",subjects:["user-a","user-b"],keyResolver,now:()=>time,fetchImpl:async(url,request)=>{
  checks++;
  assert.equal(url.href,issuer+"/oauth2/introspection");
  const p=decodeJwt(request.body.get("token"));
  return Response.json({...p,active,token_type:"access_token",...patch});
 },...opts};
 const verifiers=createStagingIdentityVerifiers(config);
 return {...verifiers,checks:()=>checks,advance:ms=>{time+=ms},patch:v=>{patch=v},revoke:()=>{active=false}};
}
test("separate credentials verify the same account without requiring equal consent IDs",async()=>{
 const f=fixture(),m=await f.verifyMcp(await sign("mcp")),c=await f.verifyCompanion(await sign("companion"));
 assert.equal(m.audience,origin+"/mcp");assert.equal(c.audience,origin+"/companion");
 assert.notEqual(m.consentId,c.consentId);assert.equal(f.sameAccount(m,c),true);
 assert.equal(f.sameAccount(c,m),false);assert.equal(f.sameAccount({...m},c),false);
 assert.equal(f.sameAccount(m,{...c}),false);assert.equal(f.checks(),2);
 f.advance(300000);assert.equal(f.sameAccount(m,c),false);
});
test("cross-role tokens and substitutions deny before introspection",async()=>{
 const f=fixture();
 await assert.rejects(f.verifyMcp(await sign("companion")),{code:"denied"});
 await assert.rejects(f.verifyCompanion(await sign("mcp")),{code:"denied"});
 for(const patch of [{aud:origin+"/mcp"},{client_id:MCP_CLIENT},{sub:"other"},{scope:"profile"},{org_id:null},{org_id:""}]){
  await assert.rejects(f.verifyCompanion(await sign("companion",patch)),{code:"denied"});
 }
 assert.equal(f.checks(),0);
});
test("cross-user or cross-organization account comparison is denied",async()=>{
 const f=fixture(),m=await f.verifyMcp(await sign("mcp",{org_id:"org-a"}));
 const same=await f.verifyCompanion(await sign("companion",{org_id:"org-a"}));
 assert.equal(m.organization,"org-a");assert.equal(f.sameAccount(m,same),true);
 for(const patch of [{sub:"user-b",org_id:"org-a"},{org_id:"org-b"},{}]){
  const c=await f.verifyCompanion(await sign("companion",patch));assert.equal(f.sameAccount(m,c),false);
 }
});
test("organization introspection mismatch denies either role, including omitted and added scope",async()=>{
 const f=fixture();
 for(const role of ["mcp","companion"]){
  const verify=role==="mcp"?f.verifyMcp:f.verifyCompanion;
  for(const v of ["org-other",undefined,null]){
   f.patch({org_id:v});await assert.rejects(verify(await sign(role,{org_id:"org-a"})),{code:"denied"});
  }
  f.patch({org_id:"org-added"});await assert.rejects(verify(await sign(role)),{code:"denied"});
 }
});
test("authoritative revocation requires new verification; never cache an account comparison as a grant",async()=>{
 const f=fixture(),token=await sign("companion");
 await f.verifyCompanion(token);f.revoke();
 await assert.rejects(f.verifyCompanion(token),{code:"denied"});
 assert.equal(f.checks(),2);
});
test("MCP-only configuration stays independent of optional extension; invalid role config rejected",async()=>{
 const f=fixture({companionClientId:undefined});
 const m=await f.verifyMcp(await sign("mcp"));assert.equal(f.verifyCompanion,null);assert.equal(f.sameAccount(m,m),false);
 for(const opts of [{companionClientId:MCP_CLIENT},{companionClientId:"client_verifier"},{companionClientId:""},{origin:origin+"/mcp"}])assert.throws(()=>fixture(opts));
});

test("qualification observes only independently verified subjects and never changes authorization",async()=>{
 const seen=[];const f=fixture({observeMcp:s=>seen.push(["mcp",s]),observeCompanion:s=>{seen.push(["companion",s]);throw Error("sink unavailable")}});
 await assert.rejects(f.verifyMcp(await sign("companion")),{code:"denied"});
 await assert.rejects(f.verifyCompanion(await sign("companion",{sub:"unknown"})),{code:"denied"});
 assert.deepEqual(seen,[]);
 const m=await f.verifyMcp(await sign("mcp")),c=await f.verifyCompanion(await sign("companion"));
 assert.equal(f.sameAccount(m,c),true);assert.deepEqual(seen,[["mcp","user-a"],["companion","user-a"]]);
 f.revoke();await assert.rejects(f.verifyMcp(await sign("mcp")),{code:"denied"});assert.equal(seen.length,2);
});
