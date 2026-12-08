// Trusted server configuration only, not a route, account store or device grant.
import {createWorkosVerifier} from "./workos-verifier.mjs";
export const MCP_CLIENT="https://chatgpt.com/oauth/client.json";
export function createStagingIdentityVerifiers({origin,issuer,introspectionClientId,introspectionClientSecret,subjects,companionClientId,keyResolver,fetchImpl,now=Date.now,reportCompanion,observeMcp=()=>{},observeCompanion=()=>{}}={}){
 const u=new URL(origin);
 if(u.protocol!=="https:"||u.origin!==origin||u.username||u.password||typeof now!=="function")throw Error("Invalid identity origin");
 if(companionClientId!==undefined&&(typeof companionClientId!=="string"||!/^client_[A-Za-z0-9]{1,128}$/.test(companionClientId)||companionClientId===introspectionClientId))throw Error("Invalid separate public companion client");
 const shared={issuer,introspectionClientId,introspectionClientSecret,subjects,keyResolver,fetchImpl,now};
 const mcpAudience=origin+"/mcp",companionAudience=origin+"/companion";
 // Weak provenance markers do not retain tokens or authorize later calls.
 const mcpResults=new WeakSet(),companionResults=new WeakSet();
 function mark(verify,results,observe){return async token=>{const identity=await verify(token);results.add(identity);try{observe(identity.subject)}catch{}return identity;}}
 const verifyMcp=mark(createWorkosVerifier({...shared,audience:mcpAudience,clientIds:[MCP_CLIENT]}),mcpResults,observeMcp);
 const verifyCompanion=companionClientId===undefined?null:mark(createWorkosVerifier({...shared,audience:companionAudience,clientIds:[companionClientId],report:reportCompanion}),companionResults,observeCompanion);
 // Inputs must be outputs of the two independent verifiers above, checked
 // again for expiry. Matching account identity is not membership or pairing
 // authorization. A separate installation proof/grant is still mandatory.
 function sameAccount(mcp,companion){
  return !!verifyCompanion&&mcpResults.has(mcp)&&companionResults.has(companion)&&
   mcp.issuer===issuer&&companion.issuer===issuer&&
   mcp.audience===mcpAudience&&companion.audience===companionAudience&&
   mcp.clientId===MCP_CLIENT&&companion.clientId===companionClientId&&
   mcp.subject===companion.subject&&
   mcp.organization===companion.organization&&
   mcp.scope==="openid"&&companion.scope==="openid"&&
   Number.isSafeInteger(mcp.expiresAt)&&Number.isSafeInteger(companion.expiresAt)&&
   mcp.expiresAt>now()&&companion.expiresAt>now();
 }
 return Object.freeze({verifyMcp,verifyCompanion,sameAccount});
}
