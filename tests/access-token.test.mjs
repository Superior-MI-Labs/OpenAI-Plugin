import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPair,SignJWT,exportJWK,createLocalJWKSet} from "jose";
import {createAccessTokenVerifier} from "../src/access-token.mjs";
const issuer="https://identity.example.test/",audience="https://gateway.example.test/mcp",scope="smi:echo";
const pair=await generateKeyPair("RS256",{extractable:true});
const wrong=await generateKeyPair("RS256");
const jwk={...await exportJWK(pair.publicKey),kid:"fixture",alg:"RS256",use:"sig"};
const resolve=createLocalJWKSet({keys:[jwk]});
const epoch=1700000000000,sec=epoch/1000;
const claims={iss:issuer,aud:audience,sub:"user-1",client_id:"chat-client",jti:"token-1",scope,iat:sec,exp:sec+300};
const config={issuer,audience,clientIds:["chat-client"],scope,keyResolver:resolve,isActive:async()=>true,now:()=>epoch};
const sign=(patch={},header={},key=pair.privateKey)=>new SignJWT({...claims,...patch}).setProtectedHeader({alg:"RS256",typ:"at+jwt",kid:"fixture",...header}).sign(key);
const deny=(verify,token)=>assert.rejects(verify(token),{code:"denied"});
test("valid signed access token yields only immutable verified identity",async()=>{
 const token=await sign({email:"not-returned@example.test"});
 const identity=await createAccessTokenVerifier(config)(token);
 assert.deepEqual(identity,{issuer,subject:"user-1",clientId:"chat-client",tokenId:"token-1",scope,expiresAt:(sec+300)*1000});
 assert.ok(Object.isFrozen(identity));
});
test("reject forged signatures and unknown key id",async()=>{
 const verify=createAccessTokenVerifier(config);
 await deny(verify,await sign({}, {},wrong.privateKey));
 await deny(verify,await sign({}, {kid:"other"}));
});
test("reject token-supplied key sources before trusted resolver",async()=>{
 let count=0;const verify=createAccessTokenVerifier({...config,keyResolver:(...a)=>{count++;return resolve(...a)}});
 for(const header of [{jku:"https://bad.example.test/keys"},{jwk},{x5u:"https://bad.example.test/cert"},{x5c:["bad"]}])await deny(verify,await sign({},header));
 assert.equal(count,0);
});
test("deny wrong issuer, audience, additional audience, client and scope",async()=>{
 const verify=createAccessTokenVerifier(config);
 for(const patch of [{iss:"https://other.example.test/"},{aud:"https://other.example.test/mcp"},{aud:[audience,"https://other.example.test/"]},{client_id:"companion-client"},{scope:"smi:echo-other"},{scope:""},{sub:""},{jti:null}])await deny(verify,await sign(patch));
});
test("deny expired, future issued, premature and excessive lifetime tokens",async()=>{
 const verify=createAccessTokenVerifier(config);
 for(const patch of [{exp:sec},{iat:sec+1},{nbf:sec+1},{exp:sec+901},{exp:sec+0.5}])await deny(verify,await sign(patch));
});
test("reject ID token and sender-constrained token rather than downgrade",async()=>{
 const verify=createAccessTokenVerifier(config);
 await deny(verify,await sign({}, {typ:"JWT"}));
 await deny(verify,await sign({cnf:{jkt:"proof-key"}}));
});
test("require live authoritative session check; failure or expiry during lookup denies",async()=>{
 const token=await sign();
 for(const isActive of [async()=>false,async()=>undefined,async()=>{throw Error("backend unavailable")}])await deny(createAccessTokenVerifier({...config,isActive}),token);
 let clock=epoch;
 await deny(createAccessTokenVerifier({...config,now:()=>clock,isActive:async()=>{clock=(sec+300)*1000;return true}}),token);
});
test("role-separated companion policy cannot reuse MCP token",async()=>{
 const companionAudience="https://gateway.example.test/companion",companionScope="smi:connect";
 const verify=createAccessTokenVerifier({...config,audience:companionAudience,scope:companionScope,clientIds:["companion-client"]});
 await deny(verify,await sign());
 const result=await verify(await sign({aud:companionAudience,scope:companionScope,client_id:"companion-client"}));
 assert.equal(result.scope,companionScope);
 // This still does not establish possession of an installation key.
});
test("invalid inputs/configuration fail closed without contacting resolver",async()=>{
 let calls=0;const verify=createAccessTokenVerifier({...config,keyResolver(){calls++;throw Error("unexpected")}});
 for(const value of [null,{},"bad","a".repeat(16385)])await deny(verify,value);
 assert.equal(calls,0);
 for(const patch of [{issuer:"http://identity.example.test/"},{audience:"https://x.test/#bad"},{clientIds:[]},{isActive:null},{maxLifetimeSeconds:3601}])assert.throws(()=>createAccessTokenVerifier({...config,...patch}),{code:"invalid-config"});
});
