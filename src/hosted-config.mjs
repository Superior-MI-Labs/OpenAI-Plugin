import {createQualificationObserver} from "@superior-mi/platform/identity/qualification";
// Hosted staging only. Bootstrap is intentionally closed: it establishes the
// real HTTPS origin without exposing even diagnostic MCP tools.
import {createProtectedHttp} from "./protected-http.mjs";
import {createStagingIdentityVerifiers} from "./staging-identity.mjs";
import {createCompanionDiagnostic} from "./companion-diagnostic.mjs";
function createBaseConfig(env,{publicCatalogs=null,diagnosticLog=()=>{},qualificationLog=()=>{},now=Date.now,keyResolver,fetchImpl}={}){
 const origin=env.RENDER_EXTERNAL_URL;
 const u=new URL(origin);
 if(u.protocol!=="https:"||u.origin!==origin||!u.hostname.endsWith(".onrender.com")||u.port)throw Error("Invalid Render external origin");
 const resource=origin+"/mcp";
 if(env.SMI_MCP_RESOURCE!==undefined&&env.SMI_MCP_RESOURCE!==resource)throw Error("Resource mismatch");
 const port=Number(env.PORT);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error("Invalid hosted port");
 const enabled=env.SMI_HOSTED_AUTH==="enabled";
 if(env.SMI_HOSTED_AUTH!==undefined&&!enabled&&env.SMI_HOSTED_AUTH!=="disabled")throw Error("Invalid hosted auth mode");
 const publicEnabled=env.SMI_HOSTED_PUBLIC_CATALOGS==="enabled";
 if(env.SMI_HOSTED_PUBLIC_CATALOGS!==undefined&&!publicEnabled&&env.SMI_HOSTED_PUBLIC_CATALOGS!=="disabled")throw Error("Invalid hosted public mode");
 if(publicEnabled&&(!enabled||!publicCatalogs?.atlas||!publicCatalogs?.nexus)||!publicEnabled&&publicCatalogs!==null)throw Error("Hosted public catalogs require explicit authenticated configuration");
 const companionEnabled=env.SMI_HOSTED_COMPANION_DIAGNOSTIC==="enabled";
 if(env.SMI_HOSTED_COMPANION_DIAGNOSTIC!==undefined&&!companionEnabled&&env.SMI_HOSTED_COMPANION_DIAGNOSTIC!=="disabled")throw Error("Invalid companion mode");
 if(companionEnabled&&(!enabled||!env.SMI_COMPANION_CLIENT_ID||!env.SMI_COMPANION_EXTENSION_ID))throw Error("Companion diagnostic requires explicit authenticated configuration");
 if(!enabled)return Object.freeze({resource,port,mode:"bootstrap",handle:async()=>Response.json({error:"staging_not_configured"},{status:503,headers:{"cache-control":"no-store"}})});
 const {SMI_WORKOS_ISSUER:issuer,SMI_WORKOS_CLIENT_ID:introspectionClientId,SMI_WORKOS_CLIENT_SECRET:introspectionClientSecret,SMI_WORKOS_SUBJECT:subject}=env;
 // Companion-only bounded operator telemetry: finite codes, never token or claim values.
 let windowStart=0,count=0;
 const reportCompanion=stage=>{const at=Date.now();if(at-windowStart>=60000){windowStart=at;count=0;}if(count++<60)diagnosticLog(stage);};
 const qualification={staging:origin==="https://openai-plugin.onrender.com",run:env.SMI_IDENTITY_QUALIFICATION_RUN,expiresAt:env.SMI_IDENTITY_QUALIFICATION_EXPIRES_AT,expectedSubject:subject,emit:qualificationLog,now};
 const {verifyMcp:verify,verifyCompanion}=createStagingIdentityVerifiers({origin,issuer,introspectionClientId,introspectionClientSecret,subjects:[subject],now,keyResolver,fetchImpl,observeMcp:createQualificationObserver({...qualification,channel:"mcp"}),observeCompanion:createQualificationObserver({...qualification,channel:"companion"}),...(companionEnabled?{companionClientId:env.SMI_COMPANION_CLIENT_ID,reportCompanion}:{})});
 const mcp=createProtectedHttp({resource,issuer,scope:"openid",verify,nexus:publicCatalogs?.nexus??null,atlas:publicCatalogs?.atlas??null,allowHostedAtlas:publicEnabled});
 const companion=companionEnabled?createCompanionDiagnostic({origin,issuer,clientId:env.SMI_COMPANION_CLIENT_ID,extensionId:env.SMI_COMPANION_EXTENSION_ID,verify:verifyCompanion,now,report:reportCompanion}):null;
 const handle=request=>companion&&["/companion","/.well-known/oauth-protected-resource/companion"].includes(new URL(request.url).pathname)?companion(request):mcp(request);
 return Object.freeze({resource,port,mode:publicEnabled?"public-catalogs":"diagnostic-only",companionEnabled,handle});
}

// Operator-controlled, bounded staging qualification only. Never replaces the
// primary configured subject; exactly one existing HTTP handler is selected.
// No second resource, additional audience, dual allowlist, or private tools.
export function createHostedConfig(env,options={}){
 const now=options.now??Date.now;
 const run=env.SMI_IDENTITY_QUALIFICATION_RUN;
 const bRun=typeof run==="string"&&/^p3a-b-[a-f0-9]{16}$/.test(run);
 const primary=createBaseConfig(bRun?{...env,SMI_IDENTITY_QUALIFICATION_RUN:undefined,SMI_IDENTITY_QUALIFICATION_EXPIRES_AT:undefined}:env,options);
 const alternate=env.SMI_IDENTITY_QUALIFICATION_B_SUBJECT;
 const subjectOk=s=>typeof s==="string"&&/^user_[A-Za-z0-9]{1,128}$/.test(s);
 const start=now(),rawEnd=env.SMI_IDENTITY_QUALIFICATION_EXPIRES_AT,end=Number(rawEnd);
 // Malformed, expired or incomplete alternate configuration is inert.
 if(!bRun||env.RENDER_EXTERNAL_URL!=="https://openai-plugin.onrender.com"||env.SMI_HOSTED_AUTH!=="enabled"||
    !primary.companionEnabled||!subjectOk(alternate)||!subjectOk(env.SMI_WORKOS_SUBJECT)||alternate===env.SMI_WORKOS_SUBJECT||
    typeof rawEnd!=="string"||!/^\d{13}$/.test(rawEnd)||!Number.isSafeInteger(start)||end<=start||end-start>1800000)return primary;
 const secondary=createBaseConfig({...env,SMI_WORKOS_SUBJECT:alternate,SMI_HOSTED_PUBLIC_CATALOGS:"disabled"},{...options,publicCatalogs:null});
 let ended=false;
 function active(){
  if(ended)return false;
  const at=now();
  if(!Number.isSafeInteger(at)||at<start||at>=end){ended=true;return false}
  return true;
 }
 return Object.freeze({...primary,get mode(){return active()?"qualification-b-diagnostic":primary.mode},async handle(request){
  const testing=active(),response=await (testing?secondary:primary).handle(request);
  // Do not return a result authorized in the other phase of this window.
  // Only read-only diagnostics/public catalog tools exist here.
  if(testing!==active()){
   void response.body?.cancel().catch(()=>{});
   return Response.json({error:"qualification_window_changed"},{status:503,headers:{"cache-control":"no-store"}});
  }
  return response;
 }});
}
