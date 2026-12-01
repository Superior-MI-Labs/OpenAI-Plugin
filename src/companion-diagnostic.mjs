// Staging authentication diagnostic only. No installation identity, pairing,
// local grants, browser execution, token storage or MCP protocol on this route.
const reply=(status,body,headers={})=>Response.json(body,{status,headers:{"cache-control":"no-store",...headers}});
export function createCompanionDiagnostic({origin,issuer,clientId,extensionId,verify,now=Date.now,report=()=>{}}={}){
 const host=new URL(origin),idp=new URL(issuer);
 if(host.protocol!=="https:"||host.origin!==origin||idp.protocol!=="https:"||idp.origin!==issuer||
 typeof clientId!=="string"||!/^client_[A-Za-z0-9]{1,128}$/.test(clientId)||
 typeof extensionId!=="string"||! /^[a-p]{32}$/.test(extensionId)||typeof verify!=="function"||typeof now!=="function")throw Error("Invalid companion configuration");
 const resource=origin+"/companion",metadata=origin+"/.well-known/oauth-protected-resource/companion";
 const extensionOrigin="chrome-extension://"+extensionId,redirect="https://"+extensionId+".chromiumapp.org/oauth/companion";
 const challenge=invalid=>reply(401,{error:invalid?"invalid_token":"authentication_required"},{"www-authenticate":'Bearer resource_metadata="'+metadata+'"'+(invalid?', error="invalid_token"':"")});
 let active=0;
 const note=stage=>{try{report(stage)}catch{}};
 return async function handle(request){
  const u=new URL(request.url),requestOrigin=request.headers.get("origin");
  if(u.origin!==origin||u.search||u.hash||![resource,metadata].includes(u.href))return reply(404,{error:"not_found"});
  // A browser origin is a restriction, never authentication or device proof.
  if(requestOrigin!==null&&requestOrigin!==extensionOrigin){note("origin_denied");return reply(403,{error:"origin_denied"}); }
  if(request.method!=="GET")return reply(405,{error:"method_not_allowed"},{allow:"GET"});
  if(u.href===metadata)return reply(200,{resource,authorization_servers:[issuer],scopes_supported:["openid"],bearer_methods_supported:["header"],smi_companion:{version:1,client_id:clientId,redirect_uri:redirect}});
  const authorization=request.headers.get("authorization");
  if(!authorization)return challenge(false);
  const match=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(authorization);
  if(!match||authorization.length>16400)return challenge(true);
  if(active>=8)return reply(503,{error:"busy"});
  active++;note("verification_started");
  try{
   const actor=await verify(match[1]);
   if(request.signal.aborted||!actor||actor.issuer!==issuer||actor.audience!==resource||actor.clientId!==clientId||actor.scope!=="openid"||!Number.isSafeInteger(actor.expiresAt)||actor.expiresAt<=now())return challenge(true);
   note("verification_passed");
   return reply(200,{status:"ok",authenticated:true,deviceEnrolled:false,browserBridge:"not-connected"});
  }catch{note("verification_denied");return challenge(true)}finally{active--}
 };
}
