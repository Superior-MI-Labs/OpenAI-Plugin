// RFC 9068 JWT access-token verification for a future OAuth resource server.
// Trusted operator policy and key resolver only. No token-supplied key URLs,
// identity mapping, installation proof, HTTP routes or local authorization.
import {jwtVerify} from "jose";
const LIMIT=16384;
const opaque=(v,n=512)=>typeof v==="string"&&v.length>0&&v.length<=n&&!/[\x00-\x20\x7f]/.test(v);
const https=v=>{try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password&&!u.search&&!u.hash}catch{return false}};
const denied=()=>Object.assign(Error("Access denied"),{code:"denied"});
const configError=()=>Object.assign(Error("Invalid token verifier configuration"),{code:"invalid-config"});
// Deliberately narrow pilot profile: RS256, one exact audience, RFC 9068
// at+jwt, explicit client allowlist, required scope and bounded token lifetime.
export function createAccessTokenVerifier({issuer,audience,clientIds,scope,keyResolver,isActive,now=Date.now,maxLifetimeSeconds=900,profile="rfc9068",subjects,report=()=>{}}={}){
 if(!https(issuer)||!https(audience)||!Array.isArray(clientIds)||!clientIds.length||clientIds.length>16||clientIds.some(x=>!opaque(x))||!opaque(scope,128)||typeof keyResolver!=="function"||typeof isActive!=="function"||typeof now!=="function"||!Number.isInteger(maxLifetimeSeconds)||maxLifetimeSeconds<1||maxLifetimeSeconds>3600)throw configError();
 const workos=profile==="workos-connect";
 if(!["rfc9068","workos-connect"].includes(profile)||workos&&(!Array.isArray(subjects)||!subjects.length||subjects.length>16||subjects.some(x=>!opaque(x))))throw configError();
 const allowed=new Set(clientIds),users=new Set(subjects??[]);
 const note=stage=>{try{report(stage)}catch{}};
 return async function verify(token){
  let stage="token_format";
  try{
   if(typeof token!=="string"||token.length>LIMIT||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))throw denied();
   stage="jwt_validation";
   const timestamp=now(),seconds=Math.floor(timestamp/1000);
   const {payload:p,protectedHeader:h}=await jwtVerify(token,async(header,jws)=>{
    if(!opaque(header.kid,128)||header.jku!==undefined||header.jwk!==undefined||header.x5u!==undefined||header.x5c!==undefined)throw denied();
    return keyResolver(header,jws);
   },{
    algorithms:["RS256"],issuer,audience,...(workos?{}:{typ:"at+jwt"}),
    requiredClaims:["iss","aud","sub","exp","iat","jti","client_id","scope",...(workos?["sid"]:[])],
    currentDate:new Date(timestamp),clockTolerance:0
   });
   stage="token_policy";
   if(h.alg!=="RS256"||!opaque(p.sub)||!opaque(p.jti))throw denied();
   stage="client_policy";
   if(!allowed.has(p.client_id))throw denied();
   stage="audience_policy";
   if(!(p.aud===audience||(Array.isArray(p.aud)&&p.aud.length===1&&p.aud[0]===audience)))throw denied();
   stage="lifetime_policy";
   if(!Number.isSafeInteger(p.iat)||!Number.isSafeInteger(p.exp)||p.iat>seconds||p.exp<=p.iat||p.exp-p.iat>maxLifetimeSeconds)throw denied();
   stage="scope_policy";
   if(typeof p.scope!=="string"||p.scope.length>4096||!p.scope.split(" ").includes(scope))throw denied();
   // This is a bearer-token profile, not a DPoP verifier. Never downgrade a
   // sender-constrained token to bearer. Companion possession proof is separate.
   if(p.cnf!==undefined){stage="sender_constraint";throw denied();}
   stage="account_policy";
   if(workos&&!users.has(p.sub)){stage="subject_not_allowed";throw denied();}
   if(workos&&(![undefined,"JWT","at+jwt"].includes(h.typ)||!opaque(p.sid)||!users.has(p.sub)||p.sub===p.client_id||p.sub_profile==="ai_agent"||p.act!==undefined||(p.org_id!==undefined&&!opaque(p.org_id))))throw denied();
   stage="consent_check";
   const identity=Object.freeze({issuer,subject:p.sub,clientId:p.client_id,tokenId:p.jti,scope,expiresAt:p.exp*1000,...(workos?{audience,consentId:p.sid,issuedAt:p.iat,...(p.org_id===undefined?{}:{organization:p.org_id})}: {})});
   // The trusted callback must check authoritative session/revocation state.
   // No success on exception, missing response, or token expiry during lookup.
   if(await isActive(identity,token)!==true||now()>=identity.expiresAt)throw denied();
   return identity;
  }catch(e){
   if(stage==="jwt_validation"){
    const claims=["iss","aud","sub","exp","iat","jti","client_id","scope","sid","nbf"];
    if(e?.code==="ERR_JWT_CLAIM_VALIDATION_FAILED"&&claims.includes(e.claim))stage="jwt_claim_"+e.claim;
    else if(e?.code==="ERR_JWT_EXPIRED")stage="jwt_expired";
    else if(e?.code==="ERR_JWKS_TIMEOUT")stage="jwks_timeout";
    else if(e?.code==="ERR_JWKS_NO_MATCHING_KEY")stage="jwks_no_key";
    else if(e?.code==="ERR_JWS_SIGNATURE_VERIFICATION_FAILED")stage="jwt_signature";
   }
   note(stage);throw denied()
  }
 };
}
