// Explicit WorkOS Connect staging adapter. Shared signature/claim verifier;
// introspection distinguishes access tokens from other JWTs and checks consent.
// Only trusted local configuration supplies the issuer and credentials.
import {createRemoteJWKSet} from "jose";
import {createAccessTokenVerifier} from "./access-token.mjs";
const opaque=(v,n=512)=>typeof v==="string"&&v.length>0&&v.length<=n&&!/[\x00-\x20\x7f]/.test(v);
const denied=()=>Object.assign(Error("Access denied"),{code:"denied"});
const exactAudience=(value,audience)=>value===audience||(Array.isArray(value)&&value.length===1&&value[0]===audience);
const MAX_RESPONSE=16384;
async function boundedJson(response){
 if(!response.ok||!response.body||!response.headers.get("content-type")?.toLowerCase().includes("application/json"))throw denied();
 const reader=response.body.getReader(),chunks=[];let total=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_RESPONSE){void reader.cancel().catch(()=>{});throw denied()}chunks.push(value)}
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks,total)));
 }finally{reader.releaseLock()}
}
export function createWorkosVerifier({issuer,audience,clientIds,subjects,introspectionClientId,introspectionClientSecret,fetchImpl=fetch,keyResolver,now=Date.now,maxLifetimeSeconds=900,report=()=>{}}={}){
 const u=new URL(issuer);
 if(u.protocol!=="https:"||issuer!==u.origin||u.username||u.password||!opaque(introspectionClientId)||!opaque(introspectionClientSecret,4096)||typeof fetchImpl!=="function")throw Error("Invalid WorkOS staging configuration");
 // Never follow a token-supplied key or introspection endpoint.
 const jwks=keyResolver??createRemoteJWKSet(new URL("/oauth2/jwks",u),{timeoutDuration:3000,cooldownDuration:30000});
 const endpoint=new URL("/oauth2/introspection",u);
 return createAccessTokenVerifier({issuer,audience,clientIds,subjects,scope:"openid",profile:"workos-connect",keyResolver:jwks,now,maxLifetimeSeconds,report,
  async isActive(identity,token){
   const note=stage=>{try{report(stage)}catch{}};
   try{
   const response=await fetchImpl(endpoint,{method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(3000),
    headers:{"content-type":"application/x-www-form-urlencoded","accept":"application/json"},
    body:new URLSearchParams({client_id:introspectionClientId,client_secret:introspectionClientSecret,token,token_type_hint:"access_token"})});
   if(!response.ok){note("introspection_http");return false;}
   const result=await boundedJson(response);
   if(result?.active!==true){note("introspection_inactive");return false;}
   if(result.token_type!=="access_token"){note("introspection_type");return false;}
   if(result.iss!==issuer||!exactAudience(result.aud,audience)){note("introspection_resource");return false;}
   if(result.sub!==identity.subject||result.org_id!==identity.organization){note("introspection_account");return false;}
   if(result.client_id!==identity.clientId||result.jti!==identity.tokenId||result.sid!==identity.consentId){note("introspection_binding");return false;}
   if(result.exp*1000!==identity.expiresAt||!Number.isSafeInteger(result.exp)||result.iat!==identity.issuedAt||result.cnf!==undefined){note("introspection_policy");return false;}
   return true;
   }catch{note("introspection_unavailable");return false;}
  }
 });
}
